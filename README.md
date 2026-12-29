# 《九霄劍錄》萬世百科全書

《九霄劍錄》官方互動式公開百科全書（Nine Heavens Sword Chronicles Wiki），採用 **Next.js App Router + TypeScript + Tailwind CSS v4** 靜態匯出架構，專為 **iPhone 閱讀體驗** 與桌機三欄百科檢索設計。

## 公開正史內容範圍（共 99 篇條目／156 張官方圖檔）

- **正傳六俠**（`CHAR_001` – `CHAR_006`，6 篇）
- **重點人物**（`CHAR_007` – `CHAR_036`，30 篇：正傳重點人物、前傳重點人物與六小生靈）
- **九大神獸**（`BEAST_001` – `BEAST_009`，9 篇）
- **九大 ASI**（`ASI_001` – `ASI_009`，9 篇）
- **九大機關生命**（`MECH_001` – `MECH_009`，9 篇，未有官圖前顯示書法印章佔位卡）
- **核心場景與地理**（`LOC_001` – `LOC_006`，6 篇）
- **核心勢力與門派**（`SECT_001` – `SECT_012`，12 篇，其中 7 篇具官方徽記與圖鑑卡，其餘 5 篇顯示書法印章佔位卡）
- **神兵與核心器物／武學與絕學**（`ITEM_001` – `ITEM_010`，10 篇，含 `ITEM_009` 官方神兵原圖與故事圖鑑卡）
- **三千年編年史**（`ERA_001` – `ERA_008`，8 篇，含 `ERA_002` 官方時代概念圖）
- **官方圖庫**（`public/assets/canon/`，共 156 張）：
  - `01_CHAR_人物`：72 張（`_portrait` + `_storycard`）
  - `02_BEAST_神獸`：18 張
  - `03_ASI_機關`：18 張
  - `04_LOC_場景與地圖`：12 張
  - `05_SECT_勢力徽記`：14 張
  - `06_ITEM_兵器器物`：3 張（`_portrait` / `_storycard` / `_concept`）
  - `07_COVER_書衣封面`：19 張（正傳 9 卷 + 前傳 10 卷）

## 隱私與防劇透架構

- **公開倉庫不包含原始設定稿 `content/` 或任何作者私密備註／未定案草稿**。
- 僅提交經過建置管線（`scripts/build-wiki-index.ts`）嚴格剝離 `<!-- visibility: private -->` 與 `## 作者私密備註...` 後的公開正史索引（`src/data/wiki-index.json`、`src/data/graph-data.json`）。
- CI 建置時若未偵測到本地 `content/` 目錄，會自動沿用已淨化的公開 JSON 索引進行靜態匯出。
- 網站頂部內建三段式 **劇透分級開關**（無劇透入門／前傳已閱／全卷開放），設定儲存於使用者瀏覽器 `localStorage`。

## 主要功能

- **萬世藏經閣首頁**：`Fuse.js` 即時模糊搜尋、四大支柱與擴充類別卡（重點人物／核心場景與地理／核心勢力與門派／神兵與核心器物／武學與絕學／三千年編年史）、時期與標籤篩選，卡片縮圖優先顯示 `*_portrait.png` 或 `*_concept.png`。
- **全系列書衣封面牆**：分組呈現「正傳 9 卷」與「前傳 10 卷」全部 19 張書衣，支援手機橫向滑動／網格切換與原生燈箱放大預覽。
- **條目詳情頁**：手機版頂部摺疊 Infobox／桌機版三欄版面、Infobox 支援 **「定妝原圖（場景原圖／勢力徽記／神兵原圖／武學圖譜／時代概念圖）／故事圖鑑卡」** 切換與原圖放大檢視、`[[ID]]` 自動連結與簡介懸停預覽卡、局部關聯星圖及文末「反向連結」。
- **互動關聯圖譜（`/graph/`）**：`react-force-graph-2d` 力導向星圖、全分類開關（含勢力與門派、神兵與核心器物、武學與絕學、三千年編年史）、節點定位、一跳鄰居高亮與滑出摘要抽屜。
- **雙主題閱讀**：支援「玄墨星圖」深色模式與「宣紙古籍」淺色模式切換。

## 本地開發與更新

```bash
npm install
npm run dev      # 啟動本地開發伺服器
npm run build    # 建置靜態網站（輸出至 out/）
```

> 本地端若有新修訂的正史 `.md` 條目與已核定官圖，放入唯讀 `content/` 與 `public/assets/canon/` 後執行 `npm run build:index` 即可重新生成淨化後的公開 JSON 索引。

## 部署

- **GitHub Pages**：由 `.github/workflows/deploy-pages.yml` 自動發佈 `out/` 靜態網站，啟用 `NEXT_PUBLIC_BASE_PATH="/jiuxiao-wiki"`。
- **Vercel / Cloudflare Pages**：直接匯入本倉庫，框架選擇 Next.js 或靜態輸出目錄 `out`（`NEXT_PUBLIC_BASE_PATH` 留空即可）。
