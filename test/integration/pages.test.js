const { app, request } = require('./setup');

const HEADER_HOOKS = ['id="cart-badge"', 'id="orders-link"', 'id="auth-nav"'];

function expectPage(res, hooks) {
  expect(res.status).toBe(200);
  expect(res.type).toBe('text/html');
  for (const hook of [...HEADER_HOOKS, ...hooks]) {
    expect(res.text).toContain(hook);
  }
}

describe('Front pages', () => {
  it('should render home with product grid and story anchors', async () => {
    const res = await request(app).get('/');
    expectPage(res, ['id="app"', 'id="products"', 'id="story"']);
  });

  it('should render product detail with its id and related products', async () => {
    const list = await request(app).get('/api/products');
    const productId = list.body.data.products[0].id;

    const res = await request(app).get('/products/' + productId);
    expectPage(res, ['data-product-id="' + productId + '"', 'id="related"']);
  });

  it('should render cart with checkout progress and a native remove dialog', async () => {
    const res = await request(app).get('/cart');
    expectPage(res, ['id="app"', 'aria-label="結帳進度"', '<dialog']);
  });

  it('should render checkout with progress and an autofill-ready recipient form', async () => {
    const res = await request(app).get('/checkout');
    expectPage(res, ['id="app"', 'aria-label="結帳進度"', 'id="checkout-form"', 'autocomplete="email"']);
  });

  it('should render login with tabs and password autofill hints', async () => {
    const res = await request(app).get('/login');
    expectPage(res, ['id="app"', 'role="tablist"', 'autocomplete="current-password"', 'autocomplete="new-password"']);
  });

  it('should render my orders page', async () => {
    const res = await request(app).get('/orders');
    expectPage(res, ['id="app"', '我的訂單']);
  });

  it('should render the not-found page with a 404 status and a way home', async () => {
    const res = await request(app).get('/no-such-page');
    expect(res.status).toBe(404);
    expect(res.text).toContain('這一頁找不到了');
    expect(res.text).toContain('href="/"');
  });

  it('should render admin products with the current nav item and native dialogs', async () => {
    const res = await request(app).get('/admin/products');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/href="\/admin\/products"[^>]*aria-current="page"/);
    expect(res.text).toContain('<dialog');
  });

  it('should render admin orders with the current nav item and a status filter', async () => {
    const res = await request(app).get('/admin/orders');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/href="\/admin\/orders"[^>]*aria-current="page"/);
    expect(res.text).toContain('aria-label="依狀態篩選"');
  });

  it('should render order page with payment return state and a live result region', async () => {
    const res = await request(app).get('/orders/some-order-id?payment=pending');
    expectPage(res, [
      'data-order-id="some-order-id"',
      'data-payment-result="pending"',
      'id="payment-result"',
      'aria-live="polite"',
    ]);
  });
});
