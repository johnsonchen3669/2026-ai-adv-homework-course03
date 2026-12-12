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
