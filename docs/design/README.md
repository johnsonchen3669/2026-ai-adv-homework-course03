# 花漾生活 設計稿

本資料夾是花漾生活前台與後台改版的設計來源。流程是：先寫 Design Skill，再依 Skill 在 Pencil 畫稿，最後照稿切版，並把切版結果截圖放在 `impl/` 與設計稿並排比對。

## 使用的工具

| 項目 | 說明 |
|---|---|
| Design Skill | [`.claude/skills/bloom-design/SKILL.md`](../../.claude/skills/bloom-design/SKILL.md)：品牌定位、色彩與字體 token、版面、元件規格、響應式與動態規則、驗收清單。以 frontend-design 的原則為基礎，數值為本專案自訂。 |
| 設計工具 | [Pencil](https://pen.dev)，經 Pencil MCP 由 Claude Code 操作。原檔：[`bloom.pen`](bloom.pen)（`.pen` 為加密格式，請用 Pencil 開啟）。 |
| 圖片 | 首頁主視覺與品牌故事照片由 Pencil 內建 AI 生圖產生（`generated-1.png`、`generated.png`），轉成 JPEG 放在 `public/images/hero.jpg`、`story.jpg`。商品照片沿用 Unsplash，改用 1200px 寬。 |
| 切版 | Express + EJS + Tailwind CSS v4。`public/css/input.css` 的 `@theme` 與 `.pen` 變數同名。 |

## `bloom.pen` 結構

- **Design System 頁**：色票、字級、可重用元件（Button、StatusBadge、Input、QuantityStepper、ProductCard、CheckoutProgress、OrderSummary、桌機與手機 Header／Footer）。
- **Screens 頁**：上排為 1440 桌機稿，下排為 390 手機稿，每頁皆由 Design System 元件組成。

## 頁面與路由對照

| # | 頁面 | 路由 | 設計稿 | 切版截圖（1440 / 768 / 390） |
|---|---|---|---|---|
| 00 | Design System | — | [00-design-system.png](00-design-system.png) | — |
| 01 | 首頁 | `/` | [desktop](01-home-desktop.png) · [mobile](01-home-mobile.png) | [desktop](impl/01-home-desktop.png) · [tablet](impl/01-home-tablet.png) · [mobile](impl/01-home-mobile.png) |
| 02 | 商品頁 | `/products/:id` | [desktop](02-product-desktop.png) · [mobile](02-product-mobile.png) | [desktop](impl/02-product-desktop.png) · [tablet](impl/02-product-tablet.png) · [mobile](impl/02-product-mobile.png) |
| 03 | 購物車 | `/cart` | [desktop](03-cart-desktop.png) · [mobile](03-cart-mobile.png) | [desktop](impl/03-cart-desktop.png) · [tablet](impl/03-cart-tablet.png) · [mobile](impl/03-cart-mobile.png) |
| 03 | 結帳 | `/checkout` | [desktop](03-checkout-desktop.png) · [mobile](03-checkout-mobile.png) | [desktop](impl/03-checkout-desktop.png) · [tablet](impl/03-checkout-tablet.png) · [mobile](impl/03-checkout-mobile.png) |
| 04 | 訂單確認（待付款） | `/orders/:id` | [desktop](04-order-confirm-desktop.png) · [mobile](04-order-confirm-mobile.png) | [desktop](impl/04-order-confirm-desktop.png) · [tablet](impl/04-order-confirm-tablet.png) · [mobile](impl/04-order-confirm-mobile.png) |
| 05 | 付款完成 | `/orders/:id?payment=pending`（已付款） | [desktop](05-payment-success-desktop.png) · [mobile](05-payment-success-mobile.png) | [desktop](impl/05-payment-success-desktop.png) · [tablet](impl/05-payment-success-tablet.png) · [mobile](impl/05-payment-success-mobile.png) |
| 05 | 付款未完成 | `/orders/:id?payment=pending`（未付款） | [desktop](05-payment-failed-desktop.png) · [mobile](05-payment-failed-mobile.png) | [desktop](impl/05-payment-failed-desktop.png) · [tablet](impl/05-payment-failed-tablet.png) · [mobile](impl/05-payment-failed-mobile.png) |
| 06 | 登入／註冊 | `/login` | [desktop](06-login-desktop.png) · [mobile](06-login-mobile.png) | [desktop](impl/06-login-desktop.png) · [tablet](impl/06-login-tablet.png) · [mobile](impl/06-login-mobile.png) |
| 07 | 我的訂單 | `/orders` | [desktop](07-my-orders-desktop.png) · [mobile](07-my-orders-mobile.png) | [desktop](impl/07-my-orders-desktop.png) · [tablet](impl/07-my-orders-tablet.png) · [mobile](impl/07-my-orders-mobile.png) |
| 08 | 找不到頁面 | 任何不存在的路徑 | [desktop](08-not-found-desktop.png) · [mobile](08-not-found-mobile.png) | [desktop](impl/08-not-found-desktop.png) · [tablet](impl/08-not-found-tablet.png) · [mobile](impl/08-not-found-mobile.png) |
| 09 | 後台商品管理 | `/admin/products` | [desktop](09-admin-products-desktop.png) · [mobile](09-admin-products-mobile.png) | [desktop](impl/09-admin-products-desktop.png) · [tablet](impl/09-admin-products-tablet.png) · [mobile](impl/09-admin-products-mobile.png) |
| 10 | 後台訂單管理 | `/admin/orders` | [desktop](10-admin-orders-desktop.png) · [mobile](10-admin-orders-mobile.png) | [desktop](impl/10-admin-orders-desktop.png) · [tablet](impl/10-admin-orders-tablet.png) · [mobile](impl/10-admin-orders-mobile.png) |

設計稿畫 1440 與 390 兩種寬度；768 平板的版面依 Skill 的響應式規則推導，只有切版截圖。

## 綠界付款流程

```
購物車 → 結帳（建立訂單）→ 訂單確認頁 /orders/:id
  → 「前往綠界付款」→ /ecpay/payment/:id → 綠界付款頁
  → 付款完成後在綠界按「返回商店」→ /orders/:id?payment=pending
  → 頁面自動查詢一次（POST /api/orders/:id/check-payment → 綠界 QueryTradeInfo）
  → 付款完成：顯示成功頁；未付款：顯示「付款未完成」，可重新付款或再次查詢
```

測試時在綠界頁面選**信用卡**，使用官方測試卡號 `4311-9522-2222-2222`，安全碼任意三碼，有效期限填當月以後，3D 驗證碼固定 `1234`（[綠界測試介接資訊](https://developers.ecpay.com.tw/2856/)）。選「綠界 Pay」錢包需要 App 完成，在測試環境不會變成已付款。

## 已知限制

- **訪客購物車登入後不會合併**：後端以登入帳號或訪客 session 擇一識別購物車。展示流程時請先登入再加入購物車。
- **運費只在前端顯示**：購物車未滿 NT$ 500 顯示運費 NT$ 150，但後端建立訂單與綠界請款金額不含運費。目前商品最低價 NT$ 580，實際上不會發生落差。
- **設計稿中的部分示意資料**（評論、訂單編號、後台收件人）為假資料，切版時以 API 實際資料呈現。
