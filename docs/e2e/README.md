# 綠界金流 E2E 測試

用一個 Claude Code Skill 驅動 Playwright MCP，在真的瀏覽器裡跑完花漾生活的綠界付款流程，最後到綠界測試後台確認訂單。

- **測試影片**：[https://youtu.be/zc_K-Es9GMs](https://youtu.be/zc_K-Es9GMs)

## 組成

| 項目 | 位置 | 說明 |
|---|---|---|
| Skill | [`.claude/skills/e2e-payment-test/SKILL.md`](../../.claude/skills/e2e-payment-test/SKILL.md) | 測試步驟、每步的完成條件、失敗處理、報告格式 |
| 參考資料 | [`.claude/skills/e2e-payment-test/reference.md`](../../.claude/skills/e2e-payment-test/reference.md) | 各頁面預期文字、驗證錯誤訊息、API 檢查片段、綠界測試卡與後台帳號 |
| 瀏覽器自動化 | [`.mcp.json`](../../.mcp.json) | Playwright MCP `0.0.85`，使用本機 Chrome、每次獨立的瀏覽器設定 |
| 測試報告 | `reports/<RUN>/` | 每次執行的 `report.md` 與關鍵截圖；在本機產生，已列入 `.gitignore`，不進版控 |

## 怎麼執行

1. 第一次使用時，在專案根目錄啟動 Claude Code，允許載入 `.mcp.json` 裡的 `playwright` MCP。
2. 在 Claude Code 輸入 `/e2e-payment-test`。
3. Skill 會先檢查 `http://localhost:3001`；沒有在執行就用 `npm run css:build` 與 `npm run dev:server` 啟動，測試結束後再停掉。接著開一個 Chrome 視窗依序執行。
4. 綠界後台登入頁有圖形驗證碼，Claude 會停下來提示，請在瀏覽器手動輸入並按「登入」，再回覆 Claude 繼續。

## 測試情境

| # | 情境 | 操作 | 畫面驗證 | 資料驗證 |
|---|---|---|---|---|
| 0 | 準備 | 註冊新帳號 `e2e-<RUN>@example.com` | 頁首顯示「登出 E2E 測試」 | — |
| 1 | 欄位驗證錯誤 | 商品頁加入購物車 → 結帳，姓名留空、Email 填錯、地址留空 | 三個欄位都顯示錯誤訊息，停在結帳頁 | 訂單數 0 |
| 2 | 付款未完成 | 建立訂單 → 確認頁 → 前往綠界 → 不付款返回網站 | 「付款未完成」，可重新付款 | 訂單 `pending` |
| 3 | 信用卡付款成功 | 另一商品從商品頁到結帳 → 綠界信用卡付款（3D 碼 1234）→ 返回商店 | 「付款完成」、徽章「已付款」 | 訂單 `paid` |
| 4 | 綠界後台 | 登入 `vendor-stage` 後台，查詢情境 3 的廠商訂單編號 | 查到這筆訂單且為已付款 | — |

## 錄影腳本

**畫面配置**（以 1920×1080 螢幕為例）：左側約 640 寬放 Claude Code 終端機（開一個全新的 session），右側留給 Playwright 開出來的 Chrome 視窗（Skill 會把它設成 1280×1000，開出來後拖到右側）。用 macOS 螢幕錄影（Cmd+Shift+5）錄整個螢幕。

| 時間點 | 畫面 | 旁白 |
|---|---|---|
| 開場 | 終端機 | 「這是花漾生活的綠界金流 E2E 測試。我在 Claude Code 輸入 `/e2e-payment-test` 觸發測試 Skill。」 |
| Skill 開始 | 終端機出現 Skill 內容、Chrome 視窗開啟 | 「Skill 會用 Playwright MCP 開一個 Chrome，先註冊一個新的測試帳號。」 |
| 情境 1 | 結帳頁紅字錯誤 | 「第一個情境：收件資料填錯時，三個欄位都會顯示錯誤，而且不會建立訂單。」 |
| 情境 2 | 綠界付款頁 → 付款未完成 | 「第二個情境：進到綠界但沒有付款就回來，網站查詢後顯示付款未完成，可以重新付款。」 |
| 情境 3 | 填卡號、3D 驗證、付款完成 | 「第三個情境：用綠界測試信用卡付款，3D 驗證碼是 1234，回到網站自動確認付款完成。」 |
| 情境 4 | 綠界後台查詢結果 | 「最後到綠界測試後台查詢這筆訂單，可以看到訂單已建立而且已付款。」 |
| 結尾 | 終端機的結果表 | 「四個情境都通過，報告和截圖存在本機的 docs/e2e/reports。」 |

**YouTube 上傳**：權限選「不公開」（知道連結的人都能觀看）。

- 標題：`花漾生活｜綠界金流 E2E 測試（Claude Code Skill × Playwright MCP）`
- 說明：

  ```
  以 Claude Code 自訂 Skill「/e2e-payment-test」驅動 Playwright MCP，自動化測試花漾生活電商的綠界 ECPay 金流：
  1. 結帳欄位驗證錯誤
  2. 進入綠界後未付款返回（付款未完成）
  3. 綠界測試信用卡付款成功（含 3D 驗證）
  4. 綠界測試後台查詢訂單
  每個情境同時驗證畫面與 API 資料。
  ```
