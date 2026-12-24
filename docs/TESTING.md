# 測試規範與指南

## 測試框架

| 工具 | 用途 |
|------|------|
| [Vitest](https://vitest.dev/) | Unit 與 Integration 測試執行器（相容 Jest API） |
| [supertest](https://github.com/ladjs/supertest) | HTTP 請求測試（直接對 Express `app` 發請求，不啟動伺服器） |
| [Playwright](https://playwright.dev/) | E2E 瀏覽器測試（對已啟動的 `http://localhost:3001` 操作，含綠界測試環境） |

## 測試分層結構

所有自動化測試統一放在專案根目錄的 `test/` 下，依測試邊界分為三層：

```
test/
├── unit/          # 單元測試：純邏輯模組（無 DB、無 HTTP、無外部服務）
├── integration/   # 整合測試：supertest API / 頁面測試與 SQLite 資料層（使用記憶體 DB）
└── e2e/           # 端到端測試：Playwright 瀏覽器流程（對已啟動的網站，含綠界付款）
```

### 為何原有測試歸類為 integration

原本放在 `tests/` 下的 7 個測試檔（`auth`、`products`、`cart`、`orders`、`adminProducts`、`adminOrders`、`pages`）雖然使用 Vitest 執行，但它們透過 `supertest` 實際走過 Express middleware、路由驗證、認證授權、EJS 樣板渲染與真實 SQLite 資料庫讀寫，驗證的是跨層協作行為而非孤立的純函式。因此搬移至 `test/integration/`，與純邏輯的 `test/unit/` 明確分離。

## 執行指令

```bash
# 依序執行 unit 與 integration 測試
npm run test

# 僅執行 unit 測試（純邏輯，秒級回饋）
npm run test:unit

# 僅執行 integration 測試（記憶體 SQLite，不影響專案根目錄的 database.sqlite）
npm run test:integration

# E2E：需先另開終端機執行 npm run start（http://localhost:3001）
npm run test:e2e
```

執行單一測試檔：

```bash
# 執行單一 unit 測試檔
npx vitest run --config vitest.unit.config.mjs test/unit/ecpay.test.js

# 執行單一 integration 測試檔
npx vitest run --config vitest.integration.config.mjs test/integration/orders.test.js
```

有安裝 Vite+（`vp` 指令）的話，也可以把 `npm run` 換成 `vp run`、`npx` 換成 `vp exec`；不安裝也不影響。

## 測試設定

unit 與 integration 各有一份獨立的 Vitest 設定檔（採用 `.mjs` 原生 ESM）：

### Unit：`vitest.unit.config.mjs`

```javascript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['test/unit/**/*.test.js'],
  },
});
```

### Integration：`vitest.integration.config.mjs`

```javascript
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { BaseSequencer } from 'vitest/node';

const ORDERED_FILES = [
  'test/integration/auth.test.js',
  'test/integration/products.test.js',
  'test/integration/cart.test.js',
  'test/integration/orders.test.js',
  'test/integration/adminProducts.test.js',
  'test/integration/adminOrders.test.js',
  'test/integration/pages.test.js',
];

export default defineConfig({
  test: {
    globals: true,
    include: ['test/integration/**/*.test.js'],
    fileParallelism: false,
    env: {
      DB_PATH: ':memory:',
      NODE_ENV: 'test',
      JWT_SECRET: 'test-jwt-secret',
    },
    sequence: {
      sequencer: OrderedSequencer,
    },
    hookTimeout: 10000,
  },
});
```

關鍵設計說明：

- **`DB_PATH: ':memory:'`**：`src/database.js` 讀取 `DB_PATH`，為 `:memory:` 時使用記憶體 SQLite 且不啟用 WAL 模式。跑完測試後，專案根目錄的 `database.sqlite` 完全不受影響；且每個測試檔都在獨立的乾淨記憶體 DB（僅含種子資料）上執行。
- **`NODE_ENV: 'test'`**：將種子管理員帳號建立時的 bcrypt salt rounds 降至 1，加速初始化。
- **`JWT_SECRET: 'test-jwt-secret'`**：提供測試用密鑰，使 integration 測試在沒有 `.env` 的環境（例如 CI）也能直接通過。
- **`fileParallelism: false` 與 `OrderedSequencer`**：維持循序執行與既有 7 個 API 測試檔的執行順序，新增的 integration 測試檔會排在既有順序之後依檔名排序執行。

## 測試檔案表

### Unit（`test/unit/`）

| 檔案 | 測試範圍 |
|------|----------|
| `test/unit/ecpay.test.js` | 綠界 `CheckMacValue` 計算與驗證（以綠界官方文件範例值驗證）、`ecpayUrlEncode` 編碼規則 |
| `test/unit/shipping.test.js` | 配送運費規則：宅配、超商取貨、小計 1,499／1,500 免運邊界、偏遠地區、當日急件、附加費累加、滿額免運＋附加費、錯誤輸入 |
| `test/unit/postmanPostprocess.test.js` | Postman Collection 後處理：`{{baseUrl}}`、Bearer／noauth 分派、登入存 token script、購物車 `X-Session-Id` |
| `test/unit/ecpayAioForm.test.js` | 綠界付款表單：付款金額為訂單總額、有運費時商品名稱附加「運費」 |

### Integration（`test/integration/`）

| 檔案 | 測試範圍 | 執行順位 |
|------|----------|----------|
| `test/integration/setup.js` | 輔助函式（非測試檔案） | — |
| `test/integration/auth.test.js` | 註冊、登入、重複 email、個人資料 | 1 |
| `test/integration/products.test.js` | 商品列表、分頁、詳情、404 | 2 |
| `test/integration/cart.test.js` | 加入購物車、查看、更新數量、刪除、訪客 vs 登入 | 3 |
| `test/integration/orders.test.js` | 建立訂單、空購物車、認證要求、訂單列表、詳情、404 | 4 |
| `test/integration/adminProducts.test.js` | 後台商品列表、新增、更新、刪除、權限檢查 | 5 |
| `test/integration/adminOrders.test.js` | 後台訂單列表、詳情、狀態篩選 | 6 |
| `test/integration/pages.test.js` | 前台與後台頁面能渲染，且保留頁面腳本依賴的 DOM 鉤子（`#app`、`data-*`、`#cart-badge` 等）、404 狀態碼 | 7 |
| `test/integration/database.test.js` | `DB_PATH` 隔離驗證（`:memory:` 不設 WAL、指定檔案路徑啟用 WAL） | 依序接續 |
| `test/integration/shipping.test.js` | 運費費率 API（公開）；運費試算 API：宅配、超商＋附加費＋滿額免運、空購物車、配送方式或布林參數不合法 400、401 | 依序接續 |
| `test/integration/orderAtomicity.test.js` | 建立訂單失敗的原子性：庫存不足（事前檢查）與 transaction 中途失敗（SQLite trigger `RAISE(ABORT)`）皆不留訂單／品項、不扣庫存、保留購物車 | 依序接續 |
| `test/integration/orderShipping.test.js` | 完整下單流程：會員 → 商品 → 購物車 → 帶配送方式下單；驗證訂單／品項寫入、運費、訂單總額、扣庫存、清空購物車、試算與訂單一致、配送方式或布林參數不合法 | 依序接續 |

### E2E（`test/e2e/`）

| 檔案 | 測試範圍 |
|------|----------|
| `test/e2e/ecpay-webatm.spec.js` | 登入 → 加入購物車 → 結帳選宅配 → 建立訂單 → 綠界網路 ATM（台灣土地銀行）→ 關閉提示 → 銀行測試頁 Save → 付款成功 → 返回商店 → 畫面「已付款」、API 狀態 `paid` → 截圖 |

## E2E 測試（Playwright）

- **前置**：網站已啟動在 `http://localhost:3001`（`npm run start`）。設定檔 `playwright.config.js` 不使用 `webServer`，不會另外啟動測試伺服器；可用環境變數 `E2E_BASE_URL` 指向其他網址。
- **瀏覽器**：預設使用本機 Google Chrome（`channel: 'chrome'`），headless 執行，不需另外 `playwright install`。要看畫面可加 `--headed`：`npm run test:e2e -- --headed`。
- **沒有 Google Chrome 時**：先下載 Playwright 內建的 Chromium，再用環境變數 `E2E_CHANNEL` 切換：

  ```bash
  npx playwright install chromium
  E2E_CHANNEL=chromium npm run test:e2e
  ```
- **帳號**：`admin@hexschool.com` / `12345678`。開始前會透過 API 清空該帳號購物車，避免殘留影響金額。
- **選擇器**：綠界頁面元素（`#liWebATM`、`#selWebATMBank`、`#WebATMPaySubmit`、提示視窗「關閉」、土地銀行模擬頁的 `Save`）來自綠界測試環境；綠界改版時需同步調整。
- **產物**：每次存兩張截圖到 `test/e2e/screenshots/`：綠界顯示付款成功的 `ecpay-paid-<時間>.png`，以及返回商店後的 `payment-success-<時間>.png`；失敗時的截圖與 trace 在 `test-results/`，HTML 報告在 `playwright-report/`（`npx playwright show-report`）。三者皆在 `.gitignore`，不進版控。
- **副作用**：E2E 會建立 admin 的已付款訂單並扣庫存。用平常的 `npm run start` 啟動時，這些資料會寫進開發用的 `database.sqlite`。
- **不動到開發資料**：用 `DB_PATH` 讓伺服器改用另一個資料庫檔案，再跑 E2E：

  ```bash
  # 終端機 1：以獨立的 e2e.sqlite 啟動伺服器（不存在時自動建立並寫入種子資料）
  DB_PATH=./e2e.sqlite npm run start

  # 終端機 2：執行 E2E
  npm run test:e2e
  ```

  `e2e.sqlite` 符合 `.gitignore` 的 `*.sqlite` 規則，不會進版控；種子商品庫存用完時，刪除 `e2e.sqlite` 再重新啟動即可。

## 瀏覽器 E2E 測試 Skill（綠界信用卡付款）

除了上面的 Playwright E2E，另有一套第二課留下的 Claude Code Skill，在看得見的 Chrome 裡測試綠界**信用卡**付款與綠界測試後台。它不是程式化測試，`npm run test:e2e` 不會執行它。

- **執行方式**：在專案根目錄啟動 Claude Code，輸入 `/e2e-payment-test`。第一次使用時要允許載入 `.mcp.json` 的 `playwright` MCP。
- **測試情境**：結帳欄位驗證錯誤、進入綠界後未付款返回、綠界測試信用卡付款成功、到綠界測試後台查詢訂單。每個情境同時驗證畫面與 API 資料。
- **伺服器**：Skill 會先檢查 `http://localhost:3001`，沒有在執行就用 `npm run css:build` 與 `npm run dev:server` 啟動，測試結束後再停掉；使用者自己啟動的伺服器不會被停掉。
- **測試帳號**：每次註冊新帳號 `e2e-<RUN>@example.com`，`RUN` 精確到秒，重跑不會撞號。
- **人工步驟**：綠界測試後台登入有圖形驗證碼，需要手動輸入。
- **產物**：報告與截圖存在 `docs/e2e/reports/<RUN>/`，已列入 `.gitignore`，不進版控。

完整說明與錄影腳本見 [docs/e2e/README.md](e2e/README.md)，測試步驟見 [`.claude/skills/e2e-payment-test/SKILL.md`](../.claude/skills/e2e-payment-test/SKILL.md)。

## 輔助函式說明

**檔案**：`test/integration/setup.js`

### `getAdminToken()`

```javascript
async function getAdminToken()
```

- **用途**：以種子管理員帳號（`admin@hexschool.com` / `12345678`）登入，回傳 JWT token
- **回傳**：`string`（JWT token）
- **使用場景**：所有需要 admin 權限的 integration 測試

### `registerUser(overrides?)`

```javascript
async function registerUser(overrides = {})
```

- **用途**：註冊新測試使用者並回傳認證資訊
- **參數**：
  - `overrides.email`：自訂 email（預設：`test-{timestamp}-{random}@example.com`）
  - `overrides.password`：自訂密碼（預設：`password123`）
  - `overrides.name`：自訂名稱（預設：`測試使用者`）
- **回傳**：`{ token: string, user: { id, email, name, role } }`
- **使用場景**：需要一般使用者 token 的 integration 測試

### 共用匯出

```javascript
module.exports = { app, request, getAdminToken, registerUser };
```

- `app`：Express 應用實例（從 `../../app` 引入）
- `request`：supertest 函式

## 撰寫新測試的步驟

### 新增 Unit Test

在 `test/unit/` 下建立 `<module>.test.js`（使用 CommonJS），直接引入待測純邏輯模組，驗證公開介面的輸入與輸出：

```javascript
const { generateCheckMacValue } = require('../../src/utils/ecpay');

describe('Your Module', () => {
  it('returns expected output for known input', () => {
    expect(generateCheckMacValue(/* ... */)).toBe('EXPECTED_VALUE');
  });
});
```

執行 `npm run test:unit` 會自動收錄 `test/unit/**/*.test.js`。

### 新增 Integration Test

1. 在 `test/integration/` 下建立 `<feature>.test.js`，引入 `./setup`：

```javascript
const { app, request, getAdminToken, registerUser } = require('./setup');

describe('Your Feature', () => {
  let token;
  let adminToken;

  beforeAll(async () => {
    const { token: userToken } = await registerUser();
    token = userToken;
    adminToken = await getAdminToken();
  });

  describe('GET /api/your-endpoint', () => {
    it('should return data successfully', async () => {
      const res = await request(app)
        .get('/api/your-endpoint')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.error).toBeNull();
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/your-endpoint');

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });
  });
});
```

2. `vitest.integration.config.mjs` 會自動收錄 `test/integration/**/*.test.js`。每個測試檔應自行建立所需資料（透過 `registerUser()` 與種子商品），不依賴其他測試檔留下的狀態。

### 常見測試模式

```javascript
// 測試成功案例
it('should create resource', async () => {
  const res = await request(app)
    .post('/api/resource')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'test', value: 123 });

  expect(res.status).toBe(201);
  expect(res.body.data.name).toBe('test');
});

// 測試驗證錯誤
it('should return 400 for missing fields', async () => {
  const res = await request(app)
    .post('/api/resource')
    .set('Authorization', `Bearer ${token}`)
    .send({});

  expect(res.status).toBe(400);
  expect(res.body.error).toBe('VALIDATION_ERROR');
});

// 測試權限
it('should return 403 for non-admin', async () => {
  const res = await request(app)
    .get('/api/admin/resource')
    .set('Authorization', `Bearer ${token}`);

  expect(res.status).toBe(403);
  expect(res.body.error).toBe('FORBIDDEN');
});

// 測試訪客模式（X-Session-Id）
it('should work with session ID', async () => {
  const sessionId = 'test-session-' + Date.now();
  const res = await request(app)
    .get('/api/cart')
    .set('X-Session-Id', sessionId);

  expect(res.status).toBe(200);
});
```

## 常見陷阱

### 1. 記憶體 DB 與檔案隔離

integration 測試透過 `vitest.integration.config.mjs` 注入 `DB_PATH=:memory:`：
- 每個測試檔啟動時都會拿到全新的記憶體 SQLite（含種子管理員與 8 筆種子商品），測試結束自動釋放，不會寫入專案根目錄的 `database.sqlite`。
- `:memory:` 資料庫不支援 WAL 模式，`src/database.js` 僅對檔案型資料庫啟用 `journal_mode = WAL`。
- 若直接以未帶 `--config` 的 `vitest` 指令執行 integration 測試，將無法套用 `DB_PATH=:memory:`，請一律透過 `npm run test:integration` 或指定 `--config vitest.integration.config.mjs`。

### 2. bcrypt 速度

`vitest.integration.config.mjs` 已自動注入 `NODE_ENV=test`，將種子管理員初始化的 bcrypt salt rounds 降至 1。

> **注意**：`src/routes/authRoutes.js` 中的 `register` 端點仍固定使用 `bcrypt.hashSync(password, 10)`，因此單一測試檔中頻繁呼叫 `registerUser()` 會增加執行時間。

### 3. hookTimeout 設定

`hookTimeout: 10000`（10 秒）。若 `beforeAll` 中需要多次 HTTP 請求（如註冊 + 登入 + 加入購物車），應注意避免超時。

### 4. supertest 直接使用 app

integration 測試透過 `request(app)` 直接對 Express 實例發送請求，不會啟動實際 HTTP 伺服器：
- 不需要管理埠號衝突
- 不會觸發 `server.js` 中的 `app.listen()`
- `src/database.js` 在 `require('../../app')` 時即初始化（建表 + 種子資料）

## CI（GitHub Actions）

專案透過 `.github/workflows/test.yml` 在 GitHub Actions 自動執行測試，確保合併前所有單元與整合測試皆通過。

### 觸發條件與執行環境

| 項目 | 設定 |
|------|------|
| Workflow 檔案 | `.github/workflows/test.yml` |
| 觸發事件 | `push` 到 `main`、目標為 `main` 的 `pull_request` |
| 重複執行 | `concurrency` 以 workflow 與 PR 編號（或分支）分組，同組有新的 push 時取消舊的執行 |
| 執行器 | `ubuntu-latest` |
| Node.js 版本 | `22`（搭配 `actions/setup-node@v7` 與 npm cache） |
| 依賴安裝 | `npm ci` |

### 測試步驟

Workflow 將 unit 與 integration 拆為兩個獨立且具名的步驟，便於從執行結果一眼辨識失敗層級：

1. **Run unit tests**：執行 `npm run test:unit`
2. **Run integration tests**：執行 `npm run test:integration`

### 設計原則

- **不啟動伺服器、不跑 E2E**：integration 測試以 `supertest` 直接對 Express `app` 發出請求，不需啟動 HTTP 服務，也不在 CI 執行依賴外部綠界測試環境的 E2E 測試。
- **不需要 GitHub Secrets**：測試使用的 `JWT_SECRET` 由 workflow `env` 與 `vitest.integration.config.mjs` 提供假值（`test-jwt-secret`）；資料庫則由 `vitest.integration.config.mjs` 注入 `DB_PATH=:memory:`，完全不依賴 `.env` 或正式 `database.sqlite`。
- **只依賴 npm**：CI 使用 `npm ci` 與 `npm run`，本機也只需要 Node.js 與 npm；有安裝 Vite+（`vp`）的話可以替代使用，但不是必要工具。

### 本機驗證 CI 流程

修改 workflow 或依賴設定後，可在本機執行以下檢查模擬 CI：

```bash
# 1. 驗證 workflow YAML 語法正確
ruby -ryaml -e 'YAML.load_file(".github/workflows/test.yml"); puts "YAML OK"'

# 2. 模擬乾淨依賴安裝並分別執行兩層測試
npm ci
npm run test:unit
npm run test:integration
```

## Postman Collection

專案提供一鍵產生 Postman Collection 的腳本，供本機 API 測試與除錯使用。

### 產生指令

```bash
npm run postman
```

此指令會依序執行：

1. `npm run openapi`：從路由 JSDoc `@openapi` 註解產生最新的 `openapi.json`
2. `openapi-to-postmanv2`：將 `openapi.json` 依 Tag 分資料夾轉換為 Postman Collection v2.1
3. `scripts/postprocess-postman.js`：進行後處理，並寫入專案根目錄的 `postman/collection.json`（已在 `.gitignore` 中忽略，不進版控），最後重新解析 JSON 驗證產物有效

### 匯入與使用方式

1. 開啟 Postman，選擇 **Import** 匯入 `postman/collection.json`。
2. Collection 內建三個變數，可依環境調整：
   - `baseUrl`：API 伺服器網址，預設 `http://localhost:3001`（所有請求皆使用 `{{baseUrl}}`）
   - `token`：會員 JWT Token（預設空字串）
   - `sessionId`：訪客購物車識別碼（預設空字串）
3. **認證分派**：
   - Collection 層級預設使用 `Bearer {{token}}`
   - OpenAPI 中未宣告 `security` 的公開 API（如商品列表、商品詳情、登入、註冊）自動設為 `noauth`
   - 需要登入的 API 自動繼承 Collection 層級的 Bearer Token
4. **自動保存 JWT**：執行 `POST /api/auth/login` 或 `POST /api/auth/register` 成功（2xx）時，內建的 test script 會自動將回應中的 `data.token` 存入 Collection 變數 `token`，後續需要認證的請求無需手動貼上。
5. **訪客購物車**：購物車相關請求（`/api/cart`、`/api/cart/:itemId`）自動附帶 `X-Session-Id: {{sessionId}}` header，方便測試訪客購物車流程。
