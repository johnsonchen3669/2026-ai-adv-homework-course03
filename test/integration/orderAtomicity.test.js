const { app, request, getAdminToken, registerUser } = require('./setup');
const db = require('../../src/database');

const VALID_RECIPIENT = {
  recipientName: '原子性測試收件人',
  recipientEmail: 'atomicity@example.com',
  recipientAddress: '台北市信義區測試路 100 號',
};

function getOrderTableCounts() {
  const orders = db.prepare('SELECT COUNT(*) as count FROM orders').get().count;
  const orderItems = db.prepare('SELECT COUNT(*) as count FROM order_items').get().count;
  return { orders, orderItems };
}

function getProductStock(productId) {
  return db.prepare('SELECT stock FROM products WHERE id = ?').get(productId).stock;
}

function getUserCartRows(userId) {
  return db
    .prepare('SELECT product_id, quantity FROM cart_items WHERE user_id = ? ORDER BY product_id')
    .all(userId);
}

async function createProduct(adminToken, { name, price, stock }) {
  const res = await request(app)
    .post('/api/admin/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name, price, stock });

  expect(res.status).toBe(201);
  return res.body.data;
}

async function addToCart(userToken, productId, quantity) {
  const res = await request(app)
    .post('/api/cart')
    .set('Authorization', `Bearer ${userToken}`)
    .send({ productId, quantity });

  expect(res.status).toBe(200);
  return res.body.data;
}

describe('Order creation failure atomicity', () => {
  let adminToken;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  it('rejects checkout with 400 STOCK_INSUFFICIENT and leaves orders, stock, and cart unchanged', async () => {
    const { token, user } = await registerUser();
    const productA = await createProduct(adminToken, {
      name: '庫存充足花束 A',
      price: 500,
      stock: 5,
    });
    const productB = await createProduct(adminToken, {
      name: '庫存不足花束 B',
      price: 800,
      stock: 3,
    });

    await addToCart(token, productA.id, 2);
    await addToCart(token, productB.id, 3);

    // Lower productB stock below cart quantity to simulate stock depletion before checkout
    const updateRes = await request(app)
      .put(`/api/admin/products/${productB.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stock: 1 });
    expect(updateRes.status).toBe(200);

    const beforeCounts = getOrderTableCounts();
    const expectedCart = [
      { product_id: productA.id, quantity: 2 },
      { product_id: productB.id, quantity: 3 },
    ].sort((a, b) => a.product_id.localeCompare(b.product_id));

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(VALID_RECIPIENT);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      data: null,
      error: 'STOCK_INSUFFICIENT',
      message: expect.stringContaining(productB.name),
    });

    // No orders or order_items inserted
    expect(getOrderTableCounts()).toEqual(beforeCounts);
    expect(db.prepare('SELECT COUNT(*) as count FROM orders WHERE user_id = ?').get(user.id).count).toBe(0);

    // Neither product's stock changed
    expect(getProductStock(productA.id)).toBe(5);
    expect(getProductStock(productB.id)).toBe(1);

    // Cart preserved in DB and API
    expect(getUserCartRows(user.id)).toEqual(expectedCart);
    const cartRes = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${token}`);
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.data.items).toHaveLength(2);
  });

  it('rolls back order, order_items, stock deductions, and keeps cart when transaction fails mid-way', async () => {
    const triggerName = 'test_abort_second_order_item';
    const { token, user } = await registerUser();
    const product1 = await createProduct(adminToken, {
      name: '交易測試花束 1',
      price: 600,
      stock: 10,
    });
    const product2 = await createProduct(adminToken, {
      name: '交易測試花束 2',
      price: 900,
      stock: 8,
    });

    await addToCart(token, product1.id, 2);
    await addToCart(token, product2.id, 3);

    const beforeCounts = getOrderTableCounts();
    const expectedCart = [
      { product_id: product1.id, quantity: 2 },
      { product_id: product2.id, quantity: 3 },
    ].sort((a, b) => a.product_id.localeCompare(b.product_id));

    // Abort on the 2nd order_items insert within the same order so the 1st item insert and stock update must roll back
    db.exec(`
      CREATE TRIGGER ${triggerName}
      BEFORE INSERT ON order_items
      WHEN (SELECT COUNT(*) FROM order_items WHERE order_id = NEW.order_id) >= 1
      BEGIN
        SELECT RAISE(ABORT, 'Simulated mid-transaction failure on second order item');
      END;
    `);

    try {
      const res = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${token}`)
        .send(VALID_RECIPIENT);

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        data: null,
        error: expect.any(String),
        message: expect.any(String),
      });
      expect(res.body.error.length).toBeGreaterThan(0);
      expect(res.body.message.length).toBeGreaterThan(0);
      expect(res.body.message).not.toContain('Simulated mid-transaction failure');

      // No orders or order_items committed
      expect(getOrderTableCounts()).toEqual(beforeCounts);
      expect(db.prepare('SELECT COUNT(*) as count FROM orders WHERE user_id = ?').get(user.id).count).toBe(0);

      // Both products' stocks remain completely untouched (1st item deduction rolled back)
      expect(getProductStock(product1.id)).toBe(10);
      expect(getProductStock(product2.id)).toBe(8);

      // Cart preserved in DB and API
      expect(getUserCartRows(user.id)).toEqual(expectedCart);
      const cartRes = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${token}`);
      expect(cartRes.status).toBe(200);
      expect(cartRes.body.data.items).toHaveLength(2);
    } finally {
      db.exec(`DROP TRIGGER IF EXISTS ${triggerName}`);
    }

    // Confirm trigger was removed and the preserved cart can still check out cleanly
    const leftoverTrigger = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name = ?")
      .get(triggerName);
    expect(leftoverTrigger).toBeUndefined();

    const retryRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(VALID_RECIPIENT);
    expect(retryRes.status).toBe(201);
    expect(retryRes.body.error).toBeNull();
    expect(retryRes.body.data.items).toHaveLength(2);
    expect(getProductStock(product1.id)).toBe(8);
    expect(getProductStock(product2.id)).toBe(5);
    expect(getUserCartRows(user.id)).toHaveLength(0);
  });
});
