---
name: bloom-design
description: 花漾生活（Flower Life）的設計系統與設計→切版流程。凡要為本專案產出設計稿（Pencil MCP / .pen）、新增或改寫前台 EJS 頁面、調整 Tailwind @theme token、或審視 UI 是否合乎品牌時使用。
---

# Bloom Design — 花漾生活設計系統

本 Skill 是花漾生活所有視覺工作的單一真相來源：先依此在 Pencil 畫稿，再依稿切版。設計稿與程式碼共用同一組 token 名稱。

## 品牌定位

- **一句話**：像一本台灣花藝季刊——慢、留白、植物性，不是促銷型電商。
- **受眾**：25–45 歲、為家人伴侶或自己選花的都會人；重視質感勝於折扣。
- **頁面的主要任務**：讓人看見花、相信品質、順暢付款。視覺不能搶走結帳的清晰度。
- **唯一的大膽之處**：首頁 hero 的**直排中文標題**（`writing-mode: vertical-rl`，Noto Serif TC）壓在寬幅花藝照片旁。其餘一切安靜、克制。

## Token

### 色彩（`public/css/input.css` 的 `@theme` 與 .pen 變數同名）

| Token | Hex | 用途 |
|---|---|---|
| `paper` | `#F3F1E8` | 頁面底色（帶一點苔綠灰的紙色，不是暖奶油） |
| `paper-deep` | `#E7E4D6` | 區塊襯底、圖片佔位、hover 底 |
| `surface` | `#FCFBF7` | 卡片、表單、摘要面板 |
| `ink` | `#22261E` | 主要文字（綠調近黑） |
| `ink-soft` | `#4F5448` | 次要文字、內文 |
| `ink-muted` | `#858A7C` | 註解、placeholder、停用 |
| `line` | `#D6D3C4` | 分隔線、輸入框邊框 |
| `moss` | `#465A3B` | 品牌主色：主要按鈕、連結、焦點環、進度條 |
| `moss-deep` | `#34452B` | 主要按鈕 hover/active |
| `moss-tint` | `#E2E7D8` | 成功提示底、已付款徽章底 |
| `terracotta` | `#A9573A` | 點綴色，**只用於**：價格、待付款狀態、購物車數量徽章 |
| `terracotta-tint` | `#F2E3DA` | 待付款徽章底、免運提示底 |
| `danger` | `#A23B3B` | 錯誤文字、付款失敗、刪除 |
| `danger-tint` | `#F5E1DF` | 錯誤提示底 |

規則：一個畫面中 terracotta 面積不得大於 moss；不用漸層；不用純黑 `#000` 或純白 `#FFF` 當底。

### 字體

| 角色 | 字體 | 用法 |
|---|---|---|
| 中文標題 `font-serif` | Noto Serif TC 500/700 | h1–h3、直排 hero、品牌名 |
| 內文 `font-sans` | Noto Sans TC 400/500 | 內文、表單、按鈕 |
| 英文展示/數字 `font-display` | Cormorant Garamond 500/600（含 italic） | 價格數字、英文副標（如 *Seasonal Bouquets*）、訂單大數字 |

字級（rem，比例約 1.25）：`12 / 14 / 16 / 20 / 25 / 31 / 39 / 49`。內文 16px、行高 1.75；serif 標題行高 1.35；中文標題字距 `0.04em`。英文副標一律 italic、sentence case，**不用全大寫 eyebrow**。

### 版面

- 容器 `max-w-[1200px]`，左右 gutter：390 為 16px、768 為 32px、1440 為 自動置中。
- 12 欄格線，gap 24px（手機 16px）。
- 斷點：設計稿畫 **390 / 768 / 1440**；Tailwind 用預設 `md`(768) / `lg`(1024) / `xl`(1280)。
- 垂直節奏：區塊間距 96px（手機 64px），區塊內標題與內容 32px。
- 內容**靠左對齊**；只有空狀態與付款結果頁主訊息可置中。
- 圓角分層：按鈕 `999px`、卡片/面板 `12px`、圖片 `4px`、輸入框 `8px`。陰影只給浮層（toast、dialog），卡片用 `line` 邊框或 `surface` 底區分。

## 元件

| 元件 | 規格 |
|---|---|
| **Button / primary** | `bg-moss text-surface`，高 48px（手機 52px 全寬），px-7，`rounded-full`，hover `bg-moss-deep`，focus `ring-2 ring-moss ring-offset-2 ring-offset-paper`，disabled `opacity-50` |
| **Button / secondary** | 透明底、`border border-ink/20 text-ink`，hover `bg-paper-deep` |
| **Button / text** | `text-moss underline-offset-4 hover:underline`，不加箭頭符號 |
| **ProductCard** | 圖 4:5 直幅、`rounded` 4px；下方品名（serif 18px）＋價格（display 22px terracotta）；整卡可點，加入購物車為次要按鈕或圖上的圓形 icon 按鈕；售完時圖片降飽和並標「已售完」 |
| **Input** | 高 48px、`bg-surface border-line rounded-lg`，label 在上（14px ink-soft），錯誤時 `border-danger` 並在下方顯示 12px danger 訊息 |
| **QuantityStepper** | 三格：`−` / 數字 / `+`，高 40px，邊框 `line`，按鈕可聚焦並有 `aria-label` |
| **CheckoutProgress** | 四步：購物車 → 結帳 → 確認 → 付款。這是真實的序列，可用 1–4 編號；目前步驟 moss 實心圓，已完成步驟 moss 勾，未來步驟 `line` 空心圓；手機收成「步驟 2 / 4 · 結帳」單行 |
| **OrderSummary** | `surface` 面板：品項列（縮圖 56px、品名×數量、小計）、小計、運費、總計（display 31px）；桌機 sticky |
| **StatusBadge** | 待付款 `terracotta-tint/terracotta`、已付款 `moss-tint/moss`、付款失敗 `danger-tint/danger`；`rounded-full px-3 py-1 text-xs` |
| **Icon** | 線條 SVG（1.5px stroke），不使用 emoji 或 HTML 實體符號當圖示 |

## 響應式規則

- 首頁 hero：≥ lg 為左直排標題＋文案壓在寬幅圖的留白上；< lg（含 768 平板）改為圖在上、橫排標題與文案在下——平板寬度時照片留白不足以壓字。
- 頁尾：≥ lg 三欄並排；< lg 品牌資訊在上、配送與付款兩欄在下。
- 商品格線：1440 四欄、768 三欄、390 兩欄。
- 結帳、確認頁：≥ lg 左表單/明細 7 欄＋右 OrderSummary 5 欄；以下改單欄，摘要移到表單上方可折疊。
- 手機主要 CTA 可固定於底部（`sticky bottom-0`）。
- 任何寬度都不得出現橫向捲軸；圖片一律 `max-w-full`。觸控目標 ≥ 44px。

## 動態規則

原則：**動態只用來回應使用者的操作**，告訴人剛才發生了什麼；不做自己播放的裝飾動畫。靜態設計稿不表現動態，以本節為準。

| 時機 | 效果 | 規格 |
|---|---|---|
| 按鈕、連結、輸入框 hover / focus | 顏色、邊框、焦點環過渡；可點元素游標一律為手指 | `transition-colors duration-150 ease-out`、`cursor: pointer` |
| 按鈕按下 | 底色轉深一階、縮放 0.98 | 100ms |
| 頁內錨點連結（導覽列「所有花藝」「品牌故事」） | 平滑捲動到區塊，區塊頂端留出 header 高度 | `scroll-behavior: smooth`、`scroll-margin-top` |
| 手機選單開啟 | 淡入並由上往下移 8px；點選單內連結後自動收起 | 150ms |
| ProductCard hover | 品名加底線、圖片亮度微升 | `duration-200`；不放大、不浮起、不加陰影 |
| 加入購物車成功 | 購物車數字徽章放大到 1.15 再回原樣；toast 淡入並上移 8px | 徽章 200ms；toast 200ms 進、3 秒後 150ms 淡出 |
| Dialog 開關 | 遮罩淡入，面板淡入並上移 8px | 150ms `ease-out` |
| 查詢付款狀態中 | 按鈕文字改「查詢中…」並顯示 16px 線條轉圈 | 轉圈 `animate-spin`，查完即停 |
| 付款結果顯示 | 結果面板淡入 | 200ms，只播一次 |

- 時長一律 ≤ 200ms（轉圈除外），緩動 `ease-out`；只動 `opacity`、`transform`、顏色，不動版面尺寸。
- `prefers-reduced-motion: reduce` 時停用所有位移、縮放、淡入與轉圈（轉圈改為靜態「查詢中…」文字）；顏色、邊框的 150ms 過渡保留，它們不是空間上的動態，不會引起暈眩。
- 禁止：捲動觸發的進場動畫、視差、首頁自動播放動畫、輪播、彈跳或閃爍、大面積載入動畫（資料載入中用同款 16–24px 線條轉圈即可）。

## 反模式（禁止）

- 紫色或任何漸層背景、玻璃擬態
- emoji / HTML 實體當 icon（🌸 🛒 🗑 ★ → 等）
- 每一段都置中；每個區塊都包成同款圓角陰影卡片
- 預設藍色連結、瀏覽器預設 focus 外框被移除卻無替代
- 全大寫 eyebrow、按鈕文字後加「→」、標題中單獨把一個詞換色
- 假數據式的「大數字＋小標」統計列

## 文案

- 動詞開頭、說清楚會發生什麼：「加入購物車」「前往綠界付款」「重新付款」。
- 同一動作全流程同名：按鈕「前往綠界付款」，導回後顯示「付款完成」/「付款未完成」。
- 錯誤訊息說明原因與下一步，不道歉。

## 設計→切版流程

1. **讀 token**：本檔為準。Pencil 中建立同名變數（顏色、字體、圓角、間距）。
2. **Design system 頁**：在 `docs/design/bloom.pen` 先畫色票、字級、上列元件（含狀態），匯出 `00-design-system.png`。
3. **頁面稿**：桌機 1440 → 使用者審閱 → 手機 390 → 使用者審閱。頁面一律組合 design system 中的元件，不另造樣式。
4. **匯出**：每頁每尺寸一張 PNG 至 `docs/design/`，命名 `NN-page-{desktop,mobile}.png`。
5. **切版**：`@theme` 只放上表 token；EJS 頁面只用 token class（`bg-moss`、`text-ink-soft`…），不寫 inline style、不寫任意 hex。保留 `public/js/pages/*.js` 依賴的 `#app`、`data-*`、`#cart-badge` 等 id 與 Vue 綁定。
6. **比對**：以 1440 / 768 / 390 截圖存 `docs/design/impl/`，檔名與設計稿相同，並排檢查。

## 驗收清單

- [ ] 只用上表 token，`grep -E '#[0-9a-fA-F]{6}' views` 無結果（Logo SVG 除外）
- [ ] 390 / 768 / 1440 皆無橫向捲軸
- [ ] 鍵盤可走完 加入購物車 → 結帳 → 前往綠界付款，焦點環可見
- [ ] 無 emoji icon；所有圖片有 `alt`
- [ ] 動態只出現在「動態規則」表列的時機；開啟系統「減少動態效果」後無任何動畫
- [ ] 色彩對比：內文 ≥ 4.5:1（`ink-soft` on `paper` 已確認）
- [ ] 綠界流程：建單 → 確認頁 → 綠界（SimulatePaid）→ 導回自動查詢 → 成功頁
- [ ] `npm test` 全綠
