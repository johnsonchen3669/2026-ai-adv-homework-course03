# 更新日誌

所有重大變更皆記錄於此文件。格式參考 [Keep a Changelog](https://keepachangelog.com/)。

## [Unreleased]

### Added
- 配送運費：新增 `src/utils/shipping.js`（宅配 120、超商取貨 60、滿 1,500 免基本運費、偏遠地區 +200、當日急件 +250）與 unit test
- 新增 `POST /api/shipping/quote` 運費試算 API 與 `GET /api/shipping/rates` 運費費率 API（公開）
- 訂單新增 `subtotal`、`shipping_method`、`shipping_fee`、`is_remote`、`is_urgent` 欄位；`total_amount` 改為商品小計＋運費
- 結帳頁新增配送方式、偏遠地區與當日急件選項及即時運費明細；訂單頁與後台顯示配送方式與運費
- 新增 `GLOSSARY.md` 領域用語表
- 測試分層：`test/unit`、`test/integration`、`test/e2e`，新增 `test:unit`、`test:integration` 指令；integration 以 `DB_PATH=:memory:` 使用記憶體 SQLite，不影響 `database.sqlite`
- 新增環境變數 `DB_PATH`（選填）指定 SQLite 路徑
- 新增建立訂單失敗的原子性整合測試
- 新增 `npm run postman`：由 openapi.json 產生 Postman Collection（`{{baseUrl}}`、`token`、`sessionId`、登入自動存 JWT）
- 新增 GitHub Actions workflow（`.github/workflows/test.yml`）：push／PR 時執行 unit 與 integration 測試
- 新增 Playwright E2E（`npm run test:e2e`）：綠界網路 ATM（台灣土地銀行）付款到返回商店顯示已付款
- 綠界金流瀏覽器 E2E 測試 Skill（`/e2e-payment-test`）：以 Playwright MCP 測試欄位驗證錯誤、付款未完成、信用卡付款成功與綠界後台查詢，說明見 `docs/e2e/README.md`
- bloom-design 設計系統 Skill（`.claude/skills/bloom-design/SKILL.md`）：色彩與字體 token、元件規格、響應式與動態規則、驗收清單
- Pencil 設計稿（`docs/design/bloom.pen`）：設計系統、前台 8 頁與後台 2 頁的桌機與手機版，以及 1440 / 768 / 390 切版截圖
- 前台與後台頁面依設計稿全面改版：新配色與字體、線條 SVG 圖示、結帳進度條、原生 `<dialog>` 確認框、手機版選單與底部固定操作列
- 訂單頁兼作確認頁與付款結果頁：顯示確認、查詢中、付款完成、付款未完成、暫時無法確認等狀態
- `test/integration/pages.test.js`（原 `tests/pages.test.js`）：頁面渲染與 DOM 鉤子測試
- 綠界 ECPay AIO 金流串接：結帳後導向綠界付款頁面完成真實付款流程
- 新增 `src/utils/ecpay.js` 工具模組：CheckMacValue 簽章產生/驗證、ECPay 專用 URL 編碼、QueryTradeInfo API 查詢
- 新增 `GET /ecpay/payment/:orderId` 頁面路由：產生自動送出的 ECPay 付款表單
- 新增 `POST /api/orders/:id/check-payment` API：透過 QueryTradeInfo API 主動查詢付款狀態（取代本地端無法接收的 Server Notify）
- 訂單新增 `merchant_trade_no` 欄位：對應綠界 MerchantTradeNo，由 order_no 去除連字號產生

### Fixed
- `isRemote`／`isUrgent` 不是 boolean 時回 400，避免字串 `"false"` 被當成 true 而多收附加費

### Changed
- E2E Skill 改用 `npm run css:build`、`npm run dev:server` 啟動伺服器，測試編號精確到秒，結束時停掉 Skill 自己啟動的伺服器
- 設計稿截圖改為調色盤 PNG，`docs/design/` 由約 33 MB 降至約 10 MB；AI 生成照片改為正確的 `.jpg` 副檔名（`ai-hero-vase.jpg`、`ai-story-florist.jpg`），並同步更新 `bloom.pen` 的引用
- 運費試算回應與訂單回應的 `shipping` 明細改用 snake_case 欄位
- 購物車與結帳頁的費率、免運門檻改由 API 取得，不再寫死於前端程式
- 移除前端寫死的「滿 500 免運、未滿收 150」規則，購物車、首頁、商品頁、頁尾文案改為新運費規則
- 綠界付款商品名稱在有運費時附加「運費」項目
- 結帳頁面（checkout.js）：建立訂單後導向訂單確認頁 `/orders/:id`，由使用者確認後再前往綠界付款
- 種子商品圖片改用 1200px 寬（`?w=1200&q=80`），既有資料庫自動遷移
- `package.json` 加入 `allowScripts`，讓 npm 12 能編譯 better-sqlite3 等原生套件
- 登入頁只接受站內路徑作為登入後導向目標
- 訂單詳情頁面（order-detail.ejs / order-detail.js）：原「付款成功/失敗」模擬按鈕改為「查詢付款狀態」與「前往付款」按鈕；從綠界導回時自動觸發付款狀態查詢

## [1.0.0] - 2026-04-12

### 新增
- 使用者註冊、登入、個人資料 API
- 商品列表與詳情 API（公開）
- 購物車 CRUD API（雙模式認證：JWT / X-Session-Id）
- 訂單建立、查詢、模擬付款 API
- 後台商品管理 API（CRUD）
- 後台訂單查詢 API（含狀態篩選）
- EJS 前台頁面（首頁、商品詳情、購物車、結帳、訂單）
- EJS 後台頁面（商品管理、訂單管理）
- SQLite 資料庫自動初始化與種子資料
- Vitest 測試套件（6 個測試檔案，循序執行）
- Swagger/OpenAPI 文件生成
- Tailwind CSS 樣式系統
- 專案文件結構建立
