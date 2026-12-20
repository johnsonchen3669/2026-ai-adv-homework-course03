const { app, request, getAdminToken, registerUser } = require('./setup');

async function createProduct(adminToken, price) {
  const res = await request(app)
    .post('/api/admin/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: `運費測試商品-${price}-${Date.now()}`, description: '測試', price, stock: 50 });
  return res.body.data.id;
}

describe('Shipping quote API', () => {
  let adminToken;
  let product500;

  beforeAll(async () => {
    adminToken = await getAdminToken();
    product500 = await createProduct(adminToken, 500);
  });

  it('以購物車商品小計試算宅配運費', async () => {
    const { token } = await registerUser();
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product500, quantity: 2 });

    const res = await request(app)
      .post('/api/shipping/quote')
      .set('Authorization', `Bearer ${token}`)
      .send({ shippingMethod: 'home', isRemote: false, isUrgent: false });

    expect(res.status).toBe(200);
    expect(res.body.error).toBeNull();
    expect(res.body.data).toMatchObject({
      subtotal: 1000,
      method: 'home',
      baseFeeCharged: 120,
      shippingFee: 120,
      total: 1120,
    });
  });

  it('超商取貨、偏遠地區與當日急件同時成立，滿額免運仍收附加費', async () => {
    const { token } = await registerUser();
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product500, quantity: 3 });

    const res = await request(app)
      .post('/api/shipping/quote')
      .set('Authorization', `Bearer ${token}`)
      .send({ shippingMethod: 'store', isRemote: true, isUrgent: true });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      subtotal: 1500,
      method: 'store',
      freeShippingApplied: true,
      baseFeeCharged: 0,
      remoteFee: 200,
      urgentFee: 250,
      shippingFee: 450,
      total: 1950,
    });
  });

  it('購物車為空時商品小計為 0，照常回傳宅配運費', async () => {
    const { token } = await registerUser();
    const res = await request(app)
      .post('/api/shipping/quote')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ subtotal: 0, method: 'home', shippingFee: 120, total: 120 });
  });

  it.each([['drone'], [['home']]])('配送方式不合法（%j）回 400', async (shippingMethod) => {
    const { token } = await registerUser();
    const res = await request(app)
      .post('/api/shipping/quote')
      .set('Authorization', `Bearer ${token}`)
      .send({ shippingMethod });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ data: null, error: 'VALIDATION_ERROR' });
  });

  it.each([
    ['isRemote', 'false'],
    ['isRemote', 1],
    ['isUrgent', 'true'],
    ['isUrgent', null],
  ])('%s 不是 boolean（%j）回 400，不會被當成 true 加收附加費', async (field, value) => {
    const { token } = await registerUser();
    const res = await request(app)
      .post('/api/shipping/quote')
      .set('Authorization', `Bearer ${token}`)
      .send({ shippingMethod: 'home', [field]: value });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ data: null, error: 'VALIDATION_ERROR', message: `${field} 必須為 boolean` });
  });

  it('未登入回 401', async () => {
    const res = await request(app).post('/api/shipping/quote').send({ shippingMethod: 'home' });
    expect(res.status).toBe(401);
    expect(res.body.data).toBeNull();
  });
});
