# 《九霄劍錄》萬世百科全書 · When Heaven Falls Silent

《九霄劍錄》（官方英文名 **When Heaven Falls Silent**）官方互動式公開百科全書，採用 **Next.js App Router + TypeScript + Tailwind CSS v4** 靜態匯出架構，支援 GitHub Pages（`/jiuxiao-wiki/`）部署，並以手機優先（320–430px）與桌機（768–1440px）雙向響應式體驗設計。

## 公開正史內容規模（依最新建置清單）

- **公開條目總數**：**246 筆**，分為 **12 大分類**（正傳六俠、重點人物、九大神獸、九大 ASI、九大機關生命、核心場景與地理、九州萬靈與天下異族、核心勢力與門派、神兵與核心器物、武學與絕學、三千年編年史、機關暗衛與造物）。已退役之 `CHAR_100` 留存內部封存，不列入公開正史、搜尋或圖譜。
- **三部曲平級書系（22 冊統一書架・534 章定稿索引）**：
  - **前傳區（`/prequel/`）**：卷零《雨城》至卷十《無名之雨》，共 **11 冊、319 章**（`PRE_09` 正封與封底對齊 `R03_P16` 典藏 PDF，缺官方書脊與全展母檔，燈箱誠實標示「待補正式裝幀」；`PRE_10` 正封與封底對齊 `R03_P28` 典藏 PDF）。
  - **正傳區（`/main/`）**：卷一《江湖初逢》至卷九《人間問天》，共 **9 冊、161 章**（`MAIN_09` 以作者確認 `R24` 原始展圖無損裁切四面）。
  - **後傳區（`/sequel/`）**：卷一《未寄之海》（Undelivered，**28 章**）與卷二《無鎖極北》（Unchained North，**26 章**），共 **2 冊、54 章**。卷三《平行白晝》（Parallel Daylight）僅顯示無劇透「創作中」狀態徽章。
- **場景畫廊（`/scenes/`）**：共 **106 筆紀錄**（**100 張已入庫核准 WebP 實圖**＋**6 筆待繪製**），直式原圖完整置中裝裱，並支援原生最高解析度 WebP 放大燈箱。
- **關係圖譜（`/graph/`）**：**246 節點／601 連線**（按需載入 `public/data/graph-public.json`，支援年代／分類／連線類型篩選及手機清單模式）。
- **統一搜尋索引（`/codex/`）**：**918 筆可檢索項目**（涵蓋條目、22 冊卷名、534 章章名、已核准場景及神兵圖鑑，按需載入 `public/data/search-index.json`）。
- **圖像資產狀態（`id-asset-manifest.json`）**：`CANON`: **230**｜`LOCATION_REFERENCE`: **4**（單檔共用不複製）｜`CANDIDATE`: **12**（僅留存私人庫，公開站無圖檔且顯示 Monogram 佔位）｜`LEGACY`: **0**（公開排除）｜`NEEDS_REVIEW`: **0**｜`MISSING`: **0**。

## 主要架構與功能

- **七項平級頂部導覽**：`首頁`（`/`）｜`前傳區`（`/prequel/`）｜`正傳區`（`/main/`）｜`後傳區`（`/sequel/`）｜`萬世圖鑑`（`/codex/`）｜`場景畫廊`（`/scenes/`）｜`關係圖譜`（`/graph/`），另設 **正史年表**（`/timeline/`）與通用 404 頁面。
- **22 冊四面裝幀書架**：書架統一近 A5 直式前封比例；點入卷冊頁或原生 `<dialog>` 燈箱可切換 **「封面｜書脊｜封底｜全展書衣」**、100% 原始像素縮放與指標拖移瀏覽。
- **全站 WebP 公開媒體管線**：公開站僅收錄經核准之原生解析度 WebP 與 `sharp` 產出之衍生縮圖至 `public/assets/derived/`（`public/assets/` 總體積約 **392 MB**；所有 PNG/JPG 母圖與未核准候選圖留存作者私人庫，**不覆寫原始母圖、不放大低解析原圖**）；卡片優先載入輕量 WebP `srcset`，點開燈箱才載入原生最高可用解析度 WebP。
- **全站統一四級防劇透護盾**：單一 `localStorage['jiuxiao-reader-progress']` 控制 **無劇透入門（預設）／前傳已閱／正傳已閱／全卷開放**，連動條目、狀態欄、章名、場景畫面、搜尋索引與圖譜摘要；鎖定區塊不將劇透內容掛載至 DOM。
- **本機閱覽書籤**：收藏與上次閱讀位置僅儲存於讀者自身裝置瀏覽器，無需帳號，可一鍵清除。
- **零阻塞離線字體與無障礙**：採用香港繁體中文系統襯線／黑體 fallback 堆疊（無外網亦無阻塞或報錯），支援深色「玄墨星圖」與淺色「宣紙古籍」雙主題。

## 隱私防線與公開邊界

- 公開倉庫不包含原始設定稿 `content/`、私有審計報告 `.private-review/`、Google Drive `fileId`、本機絕對路徑或任何憑證。
- `scripts/audit-privacy.mjs`、`scripts/audit-data-integrity.mjs` 與 `scripts/audit-out-links.mjs` 為 fail-closed 檢查閘門；`.github/workflows/deploy-pages.yml` 已設定 `qa` job（建置＋稽核＋Playwright E2E/無障礙/防劇透）全數通過後才會觸發 `deploy`。

## 日常本地同步與驗證（一行指令）

日後新增經核准的正史覆蓋檔或圖片至對應資料夾後，執行：

```bash
npm run sync:all && NEXT_PUBLIC_BASE_PATH="/jiuxiao-wiki" NEXT_PUBLIC_AUTHOR_MODE="false" npm run build && npm run audit:all
```

常用子指令：

- `npm run sync:all`：依序執行索引建置、後傳條目同步、正史覆蓋編譯、全站圖片稽核與 ID 對齊、場景掃描、22 冊書衣裁切、WebP 衍生圖生成，以及章節／搜尋／圖譜／Sitemap 生成。
- `npm run audit:all`：執行 `typecheck`、`audit:data`、`audit:privacy` 及 `audit:out`。
- `npm run test:e2e`：執行 Playwright 跨視窗、防劇透、燈箱與 `@axe-core/playwright` 自動化回歸測試。
- `npm run dev`：啟動本地開發伺服器。

## 部署

- **GitHub Pages**：推送至 `main` 後由 `.github/workflows/deploy-pages.yml` 自動執行 `qa` 閘門並發布 `out/`（啟用 `NEXT_PUBLIC_BASE_PATH="/jiuxiao-wiki"` 與 `NEXT_PUBLIC_AUTHOR_MODE="false"`）。
