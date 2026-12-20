# 配送運費、完整測試流程與 CI 規格

> 狀態：已完成（2026-12-19）
> 範圍：第三課作業挑戰一（配送運費模組）、挑戰二（Integration / E2E / Postman）、挑戰三（GitHub Actions）
> 用語依 [GLOSSARY.md](../../../GLOSSARY.md)

## Problem Statement

花漾生活目前結帳只收**商品小計**，沒有**運費**的概念：會員無法選擇**配送方式**，也無法標示**偏遠地區**或要求**當日急件**，訂單金額因此與實際配送成本脫節。

開發端則有三個問題：

- 現有測試直接寫入專案的正式 `database.sqlite`，每跑一次就弄髒開發資料，也無法保證每次從乾淨狀態開始。
- 沒有能一鍵重跑的瀏覽器端到端測試；第二課的綠界測試要靠 Claude Code 與 Playwright MCP 互動執行。
- 沒有 Postman Collection 可提交，程式碼推上 GitHub 後也沒有自動化測試把關。

## Solution

**會員端**：結帳時可選擇**宅配**或**超商取貨**，可勾選**偏遠地區**與**當日急件**；頁面即時顯示**商品小計**、**基本運費**、各項**附加費**、**運費**與**訂單總額**。**商品小計**滿 1,500 元自動**滿額免運**（只免**基本運費**）。建立的訂單、訂單詳情、綠界付款金額都以含**運費**的**訂單總額**為準。

**開發端**：

- 運費規則集中在一個可獨立測試的 Shipping 模組，有完整的 unit test。
- 測試分成 unit / integration / e2e 三層，各有一個 npm 指令；integration 使用記憶體 SQLite，不碰正式 DB。
- E2E 用 Playwright 對已啟動的網站跑完「登入 → 結帳 → 綠界網路 ATM 付款 → 返回商店 → 已付款」並留下截圖。
- 一個指令產生符合規範的 Postman Collection。
- GitHub Actions 在 push / PR 時自動跑 unit 與 integration。

### 運費規則

| 配送條件 | 費用 |
|---|---|
| **宅配**基本運費 | 120 元 |
| **超商取貨** | 60 元 |
| **商品小計**滿 1,500 元（含） | 免**基本運費**（兩種**配送方式**皆適用） |
| **偏遠地區** | 加收 200 元 |
| **當日急件** | 加收 250 元 |

- **附加費**可同時成立並累加，兩種**配送方式**都可加。
- **滿額免運**不免**附加費**。
- **運費** = 免運後的**基本運費** + 所有**附加費**；**訂單總額** = **商品小計** + **運費**。

## User Stories

### 會員：結帳與運費

1. 身為會員，我想在結帳頁選擇**宅配**或**超商取貨**，以便用適合我的方式收貨。
2. 身為會員，我想在選擇**宅配**時填寫收件地址，以便商品送到指定地點。
3. 身為會員，我想在選擇**超商取貨**時填寫取貨門市名稱（取代地址欄位），以便到該門市領取。
4. 身為會員，我想切換**配送方式**時，必填欄位的標籤與錯誤訊息跟著改變，以便清楚知道要填什麼。
5. 身為會員，我想勾選**偏遠地區**，以便住在離島時仍能下單並清楚知道會加收費用。
6. 身為會員，我想勾選**當日急件**，以便需要當天送達時（例如臨時要送花）能加購此服務。
7. 身為會員，我想在結帳頁看到**商品小計**、**基本運費**、各項**附加費**、**運費**與**訂單總額**的明細，以便在送出前確認要付多少錢。
8. 身為會員，我想在切換**配送方式**或勾選／取消附加條件時，金額明細立即更新，以便比較不同選項的費用。
9. 身為會員，我想在**商品小計**達 1,500 元時看到「已享滿額免運」的提示，以便知道省下了**基本運費**。
10. 身為會員，我想在**商品小計**未達 1,500 元時看到還差多少可免運，以便決定是否加購。
11. 身為會員，我想在享有**滿額免運**時仍清楚看到**附加費**照收，以便不會誤以為整筆**運費**都免除。
12. 身為會員，我想預設的**配送方式**是**宅配**且不勾任何附加條件，以便最常見的情況不用額外操作。
13. 身為會員，我想送出訂單後，系統收取的金額與結帳頁顯示的**訂單總額**完全一致，以便信任這個網站。
14. 身為會員，我想在訂單確認頁看到**配送方式**、收件地址或取貨門市、**附加費**與**運費**明細，以便付款前再次確認。
15. 身為會員，我想在綠界付款頁看到的金額就是含**運費**的**訂單總額**，以便付款金額正確。
16. 身為會員，我想在「我的訂單」列表與訂單詳情看到含**運費**的**訂單總額**，以便日後查帳。
17. 身為會員，我想在訂單詳情看到這筆訂單的**配送方式**與是否為**偏遠地區**、**當日急件**，以便追蹤配送狀況。
18. 身為會員，我想在送出不合法的**配送方式**時收到明確錯誤，而不是被以錯誤金額建立訂單，以便資料正確。
19. 身為會員，我想在建立訂單失敗（例如庫存不足）時，購物車內容保留、沒有產生半成品訂單，以便修正後重新下單。
20. 身為會員，我想在建立訂單失敗時商品庫存不被扣除，以便其他人或我自己仍能購買。

### 管理員

21. 身為管理員，我想在後台訂單列表看到每筆訂單的**配送方式**，以便安排出貨。
22. 身為管理員，我想在後台訂單詳情看到**商品小計**、**運費**明細與**訂單總額**，以便核對帳款。
23. 身為管理員，我想舊訂單（上線前建立的）仍能正常顯示，其**運費**視為 0、**商品小計**等於**訂單總額**，以便歷史資料不出錯。

### API 使用者（前端、Postman）

24. 身為前端開發者，我想呼叫一支運費試算 API，傳入**配送方式**、是否**偏遠地區**、是否**當日急件**，取得以目前購物車計算的完整金額明細，以便結帳頁不用自己實作運費規則。
25. 身為前端開發者，我想運費試算 API 與建立訂單使用同一套規則，以便試算結果與實際訂單金額永遠一致。
26. 身為 API 使用者，我想建立訂單時傳入**配送方式**與附加條件，回應中包含**商品小計**、**運費**明細與**訂單總額**，以便確認結果。
27. 身為 API 使用者，我想未傳**配送方式**時預設為**宅配**，以便舊的呼叫方式仍可運作。
28. 身為 API 使用者，我想在 `openapi.json` 中看到新增與異動的欄位、試算 API 的完整說明，以便正確串接。
29. 身為 API 使用者，我想匯入 Postman Collection 後，所有請求都以 `{{baseUrl}}` 為網址，預設指向 `http://localhost:3001`，以便換環境時只改一個變數。
30. 身為 API 使用者，我想在 Postman 登入或註冊成功後 JWT 自動存進 `token` 變數，以便後續請求不用手動複製。
31. 身為 API 使用者，我想需要登入的 API 自動帶 `Bearer {{token}}`、公開 API 不帶，以便不用逐支設定。
32. 身為 API 使用者，我想 Collection 內有 `sessionId` 變數，並讓購物車 API 帶上 `X-Session-Id`，以便測試訪客購物車。

### 開發者：測試

33. 身為開發者，我想運費規則集中在單一模組，以便修改規則時只改一處。
34. 身為開發者，我想用 `npm run test:unit` 單獨跑純邏輯測試，數秒內得到結果，以便開發時快速回饋。
35. 身為開發者，我想 unit test 涵蓋作業要求的 8 個運費情境與錯誤輸入，以便規則改動時立刻知道是否破壞既有行為。
36. 身為開發者，我想用 `npm run test:integration` 跑所有 API 測試，且它們使用記憶體 SQLite，以便不弄髒正式資料庫。
37. 身為開發者，我想每次跑 integration test 都從一個只有種子資料的乾淨 DB 開始，以便測試結果可重現。
38. 身為開發者，我想 integration test 走完「建立會員 → 取得商品 → 加入購物車 → 帶配送資訊下單」的完整流程，並驗證狀態碼、回應格式、訂單與品項寫入、**運費**、**訂單總額**、庫存扣除、購物車清空，以便確信下單流程端到端正確。
39. 身為開發者，我想有測試證明 transaction 中途失敗時不會留下訂單或訂單品項、也不會扣庫存，以便確認原子性真的生效，而不只是事前檢查擋下來。
40. 身為開發者，我想原有的 API 測試在搬移後全部照常通過，以便確定重構沒有造成回歸。
41. 身為開發者，我想用 `npm run test:e2e` 對已啟動的 `http://localhost:3001` 跑完整的綠界網路 ATM 付款流程，以便不用手動操作就能驗證整個付款鏈路。
42. 身為開發者，我想 E2E 開始前自動清空測試帳號的購物車，以便上一次的殘留不影響本次金額。
43. 身為開發者，我想 E2E 在付款並返回網站後自動存下成功截圖，以便繳交作業與留存證據。
44. 身為開發者，我想 E2E 同時驗證畫面上顯示「已付款」與 API 回傳的訂單狀態為 `paid`，以便確定畫面與資料一致。
45. 身為開發者，我想用 `npm run postman` 一次完成「產生最新 openapi → 轉成 Postman Collection → 補上變數與認證設定」，以便提交的 Collection 永遠是最新的。
46. 身為開發者，我想測試報告、截圖、Postman 產物都不進版控，以便 repo 保持乾淨。
47. 身為開發者，我想 `npm run test` 依序跑 unit 與 integration，以便有一個指令跑完所有不需要外部服務的測試。

### 開發者：CI

48. 身為開發者，我想每次 push 或對 `main` 發 PR 時 GitHub Actions 自動跑 unit 與 integration，以便壞掉的程式碼不會悄悄合併。
49. 身為開發者，我想 Workflow 中 unit 與 integration 是兩個分開的步驟，以便一眼看出是哪一層失敗。
50. 身為開發者，我想 CI 不需要啟動伺服器、不跑 E2E，以便執行快速且不依賴綠界測試環境。
51. 身為開發者，我想 CI 不需要任何機密設定就能通過，以便不在 GitHub 存放 API Key。

## Implementation Decisions

### Shipping 模組

- 新增一個獨立、無副作用的 Shipping 模組，放在既有的 utils 層，與 ECPay 工具並列。它不依賴 DB、HTTP 或環境變數。
- 對外只有一個計算函式，輸入與輸出如下：

  ```
  輸入：{ subtotal: 整數 >= 0, method: 'home' | 'store', isRemote: boolean, isUrgent: boolean }
  輸出：{
    subtotal,
    method,
    baseFee,              // 免運前的基本運費（120 / 60）
    freeShippingApplied,  // subtotal >= 1500
    baseFeeCharged,       // 免運後實收的基本運費
    remoteFee,            // 0 或 200
    urgentFee,            // 0 或 250
    shippingFee,          // baseFeeCharged + remoteFee + urgentFee
    total                 // subtotal + shippingFee
  }
  ```

- 費率與免運門檻以常數集中定義並一併匯出（供前端提示「還差多少免運」與文件使用），不散落在路由或前端。
- 錯誤輸入（未知的 `method`、`subtotal` 為負數或非整數）一律丟出錯誤；呼叫端（路由）負責先驗證請求並轉成 400。
- **配送方式**對外代碼固定為 `home`（**宅配**）與 `store`（**超商取貨**）。

### 資料庫

- 資料庫路徑改由環境變數 `DB_PATH` 決定，未設定時維持原本的專案根目錄 `database.sqlite`；設為 `:memory:` 時使用記憶體 SQLite。這是本次唯一新增的環境變數，需補進 `.env.example`。
- 記憶體 DB 不啟用 WAL（SQLite 不支援），其餘初始化與種子資料流程相同。
- `orders` 以既有的 try/ALTER migration 風格新增欄位：
  - `subtotal` INTEGER
  - `shipping_method` TEXT，預設 `home`
  - `shipping_fee` INTEGER，預設 0
  - `is_remote` INTEGER（0/1），預設 0
  - `is_urgent` INTEGER（0/1），預設 0
- 舊訂單回填 `subtotal = total_amount`。
- `total_amount` 的語意改為**訂單總額**（**商品小計** + **運費**）；ECPay 付款金額沿用 `total_amount`，因此自動包含**運費**。
- **超商取貨**沿用 `recipient_address` 欄位儲存取貨門市名稱，不新增門市欄位。

### API

- **建立訂單**（`POST /api/orders`）：請求新增選填欄位 `shippingMethod`（預設 `home`）、`isRemote`、`isUrgent`（預設 false）。`shippingMethod` 不是 `home` / `store` 時回 400 `VALIDATION_ERROR`。路由在 transaction 外以購物車算出**商品小計**並呼叫 Shipping 模組，將結果一併寫入訂單。回應新增 `subtotal`、`shipping_method`、`shipping_fee`、`is_remote`、`is_urgent`，以及 `shipping` 明細物件（Shipping 模組的輸出）。
- **運費試算**（新增 `POST /api/shipping/quote`）：需 JWT，與建立訂單相同。請求帶 `shippingMethod`、`isRemote`、`isUrgent`；以登入會員目前的購物車計算**商品小計**後回傳 Shipping 模組輸出。購物車為空時，**商品小計**為 0，照常回傳。回應格式遵守 `{ data, error, message }`。
- **訂單列表、訂單詳情、後台訂單 API**：回傳新增的欄位。舊訂單由 migration 的預設值與回填保證欄位存在。
- **ECPay 商品名稱**：**運費**大於 0 時附加一個「運費」項目，讓綠界頁面上的品項說明與金額對得起來。
- 以上變更都要寫進 JSDoc `@openapi` 註解，並重新產生 `openapi.json`（commit 進版控）。

### 前端

- **結帳頁**：
  - **配送方式**單選（預設**宅配**）。選**超商取貨**時，地址欄位標籤與驗證訊息改為「取貨門市名稱」。
  - **偏遠地區**、**當日急件**兩個勾選框。
  - 金額明細區塊：每次條件變動就呼叫運費試算 API 並顯示結果，包含**滿額免運**提示與「還差 N 元免運」。
- **訂單確認頁與訂單詳情頁**：顯示**配送方式**、收件地址或取貨門市、**附加費**與**運費**明細、**訂單總額**。
- **後台訂單列表**：新增「配送方式」欄；後台訂單詳情顯示金額明細。
- 前端不重複實作任何運費規則，所有金額都來自 API。

### 測試結構與指令

- 測試根目錄由 `tests/` 改名為 `test/`，再分成三層：
  - unit：純邏輯（Shipping、ECPay CheckMacValue 等）
  - integration：所有 supertest API 測試，包含原有的 7 個與新增的下單流程
  - e2e：Playwright
- 原有測試其實是 integration test，照實歸類，並在 TESTING.md 說明這樣分的理由。
- unit 與 integration 各有一份 vitest 設定。integration 的設定注入 `DB_PATH=:memory:` 與 `NODE_ENV=test`，維持原本的循序執行與檔案順序。
- `package.json` 指令：

  | 指令 | 內容 |
  |---|---|
  | `test:unit` | 只跑 unit |
  | `test:integration` | 只跑 integration |
  | `test` | 依序跑 unit 與 integration |
  | `test:e2e` | Playwright，不啟動伺服器 |
  | `postman` | openapi → Postman Collection → 後處理 |

### E2E

- 使用 `@playwright/test`。設定中不使用 `webServer`，`baseURL` 為 `http://localhost:3001`，預設 headless，使用本機 Chrome（channel），不另外下載瀏覽器。
- 測試帳號：`admin@hexschool.com` / `12345678`。開始前透過 API 清空該帳號的購物車。
- 流程：登入 → 選商品加入購物車 → 結帳 → 填寫**配送方式**與結帳資料 → 建立訂單 → 前往綠界測試環境 → 網路 ATM → 台灣土地銀行 → 前往付款 → 關閉提示視窗 → 土地銀行測試頁按 Save → 等綠界顯示付款成功 → 返回商店 → 觸發既有的付款狀態查詢（QueryTradeInfo）→ 斷言畫面顯示「已付款」、API 訂單狀態為 `paid` → 截圖。
- 成功截圖存到 e2e 目錄下的 screenshots 子資料夾；它與 `test-results/`、`playwright-report/` 都加入 `.gitignore`。
- 第二課的 `/e2e-payment-test` Skill 與 Playwright MCP 設定保留不動。

### Postman

- 使用 `openapi-to-postmanv2` 轉換，再由後處理腳本調整：
  - 所有請求網址改為 `{{baseUrl}}`；collection 變數有 `baseUrl`（預設 `http://localhost:3001`）、`token`、`sessionId`。
  - collection 層級的認證為 Bearer `{{token}}`；OpenAPI 中沒有 `security` 的公開 API 設為 `noauth`。
  - 登入與註冊請求附 test script，成功時把 `data.token` 存進 collection 變數 `token`。
  - 購物車相關請求帶 `X-Session-Id: {{sessionId}}`。
- 輸出到專案根目錄的 postman 資料夾並加入 `.gitignore`；腳本最後會以 JSON 解析驗證輸出有效。

### CI

- 新增 GitHub Actions workflow `test.yml`：在 push 與對 `main` 的 PR 時觸發，`ubuntu-latest`、Node 22，執行 `npm ci`，接著是兩個獨立步驟 `npm run test:unit`、`npm run test:integration`。
- 不啟動服務、不跑 E2E、不需要 secrets：測試用的 `JWT_SECRET` 由 integration 設定或 workflow 的 env 提供假值。
- CI 使用 npm（作業指定 `npm run`）；本機開發仍以 `vp` 管理 Node 與依賴。

### 交付順序

依三個挑戰分三個分支、三個 PR 依序合進 `main`：

1. 運費功能與 unit test
2. 測試重構、integration、e2e、postman
3. CI

運費功能先完成，integration 與 e2e 才有**配送方式**可驗證。

## Testing Decisions

### 好的測試的標準

- 只透過公開介面驗證外部可觀察的行為：Shipping 模組看「輸入 → 輸出」，API 看「HTTP 請求 → 回應與 DB 最終狀態」，E2E 看「使用者操作 → 畫面與訂單狀態」。
- 不 mock 自己的模組，不斷言內部呼叫順序或私有函式。
- 每個測試自行建立所需資料（新註冊會員、自己的購物車），不依賴其他測試留下的狀態。integration 每次執行都從乾淨的記憶體 DB 開始。

### 接縫

一共三個接縫，只有 Shipping 模組是新增的：

1. **Shipping 模組的計算函式**（unit）：涵蓋作業要求的 8 個情境與錯誤輸入。預期值：

   | 情境 | 小計 | 方式 | 偏遠 | 急件 | 運費 | 總額 |
   |---|---|---|---|---|---|---|
   | **宅配**基本運費 | 1,000 | home | | | 120 | 1,120 |
   | **超商取貨** | 1,000 | store | | | 60 | 1,060 |
   | 小計 1,499 | 1,499 | home | | | 120 | 1,619 |
   | 小計 1,500 免運 | 1,500 | home | | | 0 | 1,500 |
   | **偏遠地區** | 1,000 | home | ✓ | | 320 | 1,320 |
   | **當日急件** | 1,000 | home | | ✓ | 370 | 1,370 |
   | 多項**附加費** | 1,000 | home | ✓ | ✓ | 570 | 1,570 |
   | **滿額免運**＋**附加費** | 1,500 | home | ✓ | ✓ | 450 | 1,950 |

   另外測試：未知的 `method`、負數 `subtotal`、非整數 `subtotal` 都會丟出錯誤。

2. **HTTP API**（integration）：supertest 直接打 Express `app`，配合記憶體 SQLite；需要驗證資料表時，透過既有的 `db` 模組查詢 `orders`、`order_items`、`products`、`cart_items`。
   - **成功路徑**：註冊會員 → 取商品 → 加入購物車 → 帶**配送方式**下單。驗證 201 與 `{ data, error, message }` 格式；訂單與品項都正確寫入；**運費**與**訂單總額**與規則一致；庫存扣除正確；購物車清空。
   - **運費試算 API**：結果與隨後建立的訂單金額一致；不合法的**配送方式**回 400。
   - **失敗路徑 (a) 庫存不足**：回 400，不產生訂單，庫存不變，購物車保留。
   - **失敗路徑 (b) transaction 中途失敗**：測試在記憶體 DB 建立 SQLite trigger，讓第二個品項寫入 `order_items` 時 `RAISE(ABORT)`。驗證請求失敗，`orders` 與 `order_items` 沒有新資料，兩項商品庫存都不變，購物車保留。測試結束後移除 trigger。這個情境用來證明原子性，而不只是事前檢查擋下來，而且不需要修改正式程式碼。
   - 原有的 7 個 API 測試搬移後照常通過。

3. **瀏覽器**（e2e）：Playwright 打已啟動的 `localhost:3001`，依上述 E2E 流程進行，同時斷言畫面與 API 的訂單狀態。

### 前例

- 原有的 supertest API 測試與共用的 helper（取得 admin token、註冊使用者）是 integration 的範本，搬移時保留。
- 第二課的 `/e2e-payment-test` Skill 及其 reference，記錄了各頁面的預期文字與綠界頁面操作細節，可作為撰寫 Playwright 選擇器的參考。

## Out of Scope

- 依地址自動判斷**偏遠地區**（由會員自行勾選）。
- 超商門市選擇器或串接綠界物流 API（門市以文字輸入）。
- **當日急件**的截止時間、配送時段等時效規則。
- 運費規則的後台管理介面（費率寫在 Shipping 模組常數中）。
- 在 CI 中執行 E2E、啟動伺服器，或使用任何 secrets。
- 修改第二課既有的 `/e2e-payment-test` Skill。
- 將 Postman Collection 或測試報告 commit 進版控。

## Further Notes

- **繳交資訊**：新增的環境變數只有 `DB_PATH`（選填，測試時設為 `:memory:`）。不提交任何 API Key 或密碼；`.env.example` 中的綠界參數是綠界公開的測試值。
- **E2E 的副作用**：E2E 會在本機正式 DB 產生 admin 的訂單並扣庫存，這符合作業「使用已啟動的專案」的要求。長期執行可能耗盡種子商品庫存，必要時可刪除 DB 重新 seed。
- **付款狀態**：專案在本機無法接收綠界 Server Notify，付款結果靠返回網站後的 QueryTradeInfo 查詢更新。E2E 需等到這個查詢完成，才斷言「已付款」。
- **截圖**：GitHub Actions 成功截圖與 E2E 付款成功截圖都要手動附在作業繳交處，不進 repo。
- **文件**：完成後依 CLAUDE.md 慣例，將本計畫移到 `docs/plans/archive/`，並同步更新 README、ARCHITECTURE、FEATURES、TESTING、CHANGELOG 與 CLAUDE.md 的常用指令。
