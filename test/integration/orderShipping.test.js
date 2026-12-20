const { app, request, getAdminToken, registerUser } = require('./setup');
const db = require('../../src/database');

async function createProduct(adminToken, price, stock = 20) {
  const res = await request(app)
    .post('/api/admin/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: `下單運費測試-${price}-${Date.now()}-${Math.random()}`, description: '測試', price, stock });
  return res.body.data.id;
}

async function addToCart(token, productId, quantity) {
  return request(app)
    .post('/api/cart')
    .set('Authorization', `Bearer ${token}`)
    .send({ productId, quantity });
}

const recipient = {
  recipientName: '運費測試',
  recipientEmail: 'shipping@example.com',
  recipientAddress: '澎湖縣馬公市測試路 1 號',
};

describe('建立訂單：配送方式與運費', () => {
  let adminToken;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  it('完整下單流程：寫入訂單、品項、運費與總額，扣庫存並清空購物車', async () => {
    const { token, user } = await registerUser();
    const productId = await createProduct(adminToken, 400, 10);

    const productRes = await request(app).get(`/api/products/${productId}`);
    expect(productRes.status).toBe(200);
    expect(productRes.body.data.price).toBe(400);

    await addToCart(token, productId, 2);

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...recipient, shippingMethod: 'home', isRemote: true, isUrgent: false });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ error: null, message: expect.any(String) });
    expect(res.body.data).toMatchObject({
      subtotal: 800,
      shipping_method: 'home',
      shipping_fee: 320,
      is_remote: true,
      is_urgent: false,
      total_amount: 1120,
      status: 'pending',
    });
    expect(res.body.data.shipping).toMatchObject({ base_fee_charged: 120, remote_fee: 200, urgent_fee: 0, shipping_fee: 320, total: 1120 });

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(res.body.data.id);
    expect(order).toMatchObject({
      user_id: user.id,
      subtotal: 800,
      shipping_method: 'home',
      shipping_fee: 320,
      is_remote: 1,
      is_urgent: 0,
      total_amount: 1120,
      recipient_address: recipient.recipientAddress,
    });

    const items = db.prepare('SELECT product_id, product_price, quantity FROM order_items WHERE order_id = ?').all(order.id);
    expect(items).toEqual([{ product_id: productId, product_price: 400, quantity: 2 }]);

    const { stock } = db.prepare('SELECT stock FROM products WHERE id = ?').get(productId);
    expect(stock).toBe(8);

    const cartRes = await request(app).get('/api/cart').set('Authorization', `Bearer ${token}`);
    expect(cartRes.body.data.items).toHaveLength(0);
  });

  it('未傳配送方式時預設宅配；訂單詳情與列表回傳運費欄位', async () => {
    const { token } = await registerUser();
    const productId = await createProduct(adminToken, 1600);
    await addToCart(token, productId, 1);

    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(recipient);
    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toMatchObject({ shipping_method: 'home', shipping_fee: 0, total_amount: 1600 });

    const orderId = createRes.body.data.id;
    const detail = await request(app).get(`/api/orders/${orderId}`).set('Authorization', `Bearer ${token}`);
    expect(detail.body.data).toMatchObject({
      subtotal: 1600,
      shipping_method: 'home',
      shipping_fee: 0,
      is_remote: false,
      is_urgent: false,
      total_amount: 1600,
    });

    const list = await request(app).get('/api/orders').set('Authorization', `Bearer ${token}`);
    expect(list.body.data.orders[0]).toMatchObject({ id: orderId, subtotal: 1600, shipping_method: 'home', shipping_fee: 0, total_amount: 1600 });

    const admin = await request(app).get(`/api/admin/orders/${orderId}`).set('Authorization', `Bearer ${adminToken}`);
    expect(admin.body.data).toMatchObject({ subtotal: 1600, shipping_method: 'home', shipping_fee: 0, is_remote: false, is_urgent: false });

    const adminList = await request(app).get('/api/admin/orders').set('Authorization', `Bearer ${adminToken}`);
    const row = adminList.body.data.orders.find((o) => o.id === orderId);
    expect(row).toMatchObject({ shipping_method: 'home', shipping_fee: 0 });
  });

  it('運費試算結果與實際建立的訂單金額一致', async () => {
    const { token } = await registerUser();
    const productId = await createProduct(adminToken, 300);
    await addToCart(token, productId, 3);
    const options = { shippingMethod: 'store', isRemote: false, isUrgent: true };

    const quote = await request(app).post('/api/shipping/quote').set('Authorization', `Bearer ${token}`).send(options);
    const order = await request(app).post('/api/orders').set('Authorization', `Bearer ${token}`).send({ ...recipient, ...options });

    expect(quote.body.data).toMatchObject({ subtotal: 900, shipping_fee: 310, total: 1210 });
    expect(order.body.data.shipping_fee).toBe(quote.body.data.shipping_fee);
    expect(order.body.data.total_amount).toBe(quote.body.data.total);
  });

  it.each(['isRemote', 'isUrgent'])('%s 傳字串 "false" 回 400，且不建立訂單、保留購物車', async (field) => {
    const { token, user } = await registerUser();
    const productId = await createProduct(adminToken, 300);
    await addToCart(token, productId, 1);

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...recipient, [field]: 'false' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ data: null, error: 'VALIDATION_ERROR', message: `${field} 必須為 boolean` });
    expect(db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id = ?').get(user.id).n).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS n FROM cart_items WHERE user_id = ?').get(user.id).n).toBe(1);
  });

  it('配送方式不合法回 400，且不建立訂單、不扣庫存、保留購物車', async () => {
    const { token, user } = await registerUser();
    const productId = await createProduct(adminToken, 300, 5);
    await addToCart(token, productId, 1);

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...recipient, shippingMethod: 'drone' });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ data: null, error: 'VALIDATION_ERROR' });
    expect(db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id = ?').get(user.id).n).toBe(0);
    expect(db.prepare('SELECT stock FROM products WHERE id = ?').get(productId).stock).toBe(5);
    const cart = await request(app).get('/api/cart').set('Authorization', `Bearer ${token}`);
    expect(cart.body.data.items).toHaveLength(1);
  });
});
