// 綠界網路 ATM（台灣土地銀行）付款 E2E。
// 前置：網站已在 http://localhost:3001 啟動。
const path = require('path');
const { test, expect } = require('@playwright/test');

const ADMIN = { email: 'admin@hexschool.com', password: '12345678' };
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');

async function api(request, method, url, token, data) {
  const res = await request.fetch(url, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    data,
  });
  return res.json();
}

async function saveScreenshot(page, name) {
  const file = path.join(SCREENSHOT_DIR, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  test.info().annotations.push({ type: 'screenshot', description: file });
}

test('登入 → 宅配結帳 → 綠界網路 ATM（台灣土地銀行）付款 → 返回商店顯示已付款', async ({ page, request }) => {
  // 準備：清空測試帳號購物車，挑一項有庫存、未達免運的商品
  const login = await api(request, 'POST', '/api/auth/login', null, ADMIN);
  const token = login.data.token;
  const cart = await api(request, 'GET', '/api/cart', token);
  for (const item of cart.data.items) {
    await api(request, 'DELETE', `/api/cart/${item.id}`, token);
  }
  const products = await api(request, 'GET', '/api/products?limit=50');
  const product = products.data.products.find((p) => p.stock > 0 && p.price < 1500);
  expect(product, '需要一項有庫存且單價未滿 1,500 的商品').toBeTruthy();

  // 1. 登入花卉電商
  await page.goto('/login');
  await page.locator('#login-email').fill(ADMIN.email);
  await page.locator('#login-password').fill(ADMIN.password);
  await page.locator('#panel-login button[type=submit]').click();
  await expect(page).toHaveURL(/\/$/);

  // 2. 選擇商品並加入購物車
  await page.goto(`/products/${product.id}`);
  await page.getByRole('button', { name: '加入購物車' }).click();
  await expect(page.locator('#cart-badge')).toHaveText('1');

  // 3. 進入結帳頁面
  await page.goto('/cart');
  await page.getByRole('button', { name: '前往結帳' }).click();
  await expect(page).toHaveURL(/\/checkout$/);

  // 4. 填寫配送方式與結帳資料：宅配，運費 120
  await page.getByRole('radio', { name: /宅配/ }).check();
  await page.locator('#recipient-name').fill('E2E 測試');
  await page.locator('#recipient-email').fill(ADMIN.email);
  await page.locator('#recipient-address').fill('台北市大安區溫州街 18 巷 3 號');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 120');
  const expectedTotal = product.price + 120;
  await expect(page.getByTestId('grand-total')).toHaveText(`NT$ ${expectedTotal.toLocaleString('en-US')}`);

  // 5. 建立訂單
  await page.getByRole('button', { name: '建立訂單' }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  const orderId = page.url().split('/orders/')[1];
  await expect(page.getByTestId('order-shipping-fee')).toHaveText('NT$ 120');

  // 6. 前往綠界測試環境
  await page.getByRole('link', { name: '前往綠界付款' }).first().click();
  await expect(page).toHaveURL(/payment-stage\.ecpay\.com\.tw/, { timeout: 30_000 });

  // 7. 選擇「網路 ATM」→ 8. 選擇「台灣土地銀行」→ 9. 點擊「前往付款」
  await page.waitForLoadState('networkidle');
  await page.locator('#liWebATM').click();
  await expect(page.locator('#selWebATMBank')).toBeVisible();
  await page.locator('#selWebATMBank').selectOption({ label: '台灣土地銀行' });
  await page.locator('#WebATMPaySubmit').click();

  // 10. 關閉提示視窗
  await page.locator('button.simplert__close:visible', { hasText: '關閉' }).click();

  // 11. 在土地銀行測試頁面點擊 Save
  await expect(page).toHaveURL(/LandWebAtm/i, { timeout: 30_000 });
  await page.locator('input[value="Save"]').click();

  // 12. 等待綠界顯示付款成功
  await expect(page.getByText('付款成功', { exact: true })).toBeVisible({ timeout: 30_000 });
  await saveScreenshot(page, 'ecpay-paid');

  // 13. 點擊「返回商店」
  await page.getByRole('link', { name: '返回商店' }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${orderId}`), { timeout: 30_000 });

  // 14. 驗證訂單顯示「已付款」（返回後頁面會自動向綠界查詢付款結果）
  await expect(page.getByRole('heading', { level: 1, name: '付款完成' })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.badge', { hasText: '已付款' }).first()).toBeVisible();

  // 15. 驗證訂單狀態為 paid
  const order = await api(request, 'GET', `/api/orders/${orderId}`, token);
  expect(order.data.status).toBe('paid');
  expect(order.data.total_amount).toBe(expectedTotal);

  // 16. 付款並返回站點後的成功截圖
  await saveScreenshot(page, 'payment-success');
});
