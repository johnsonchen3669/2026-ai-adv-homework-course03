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
});
