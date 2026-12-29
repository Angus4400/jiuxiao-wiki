# 《九霄劍錄》萬世百科全書

《九霄劍錄》官方互動式公開百科全書（Nine Heavens Sword Chronicles Wiki），採用 **Next.js App Router + TypeScript + Tailwind CSS v4** 靜態匯出架構，專為 **iPhone 閱讀體驗** 與桌機三欄百科檢索設計。

## 公開正史內容範圍

- **正傳六俠**（`CHAR_001` – `CHAR_006`）
- **重點人物**（`CHAR_007` – `CHAR_018`，含正傳重點人物與前傳重點人物各 6 位）
- **九大神獸**（`BEAST_001` – `BEAST_009`）
- **九大 ASI**（`ASI_001` – `ASI_009`）
- **九大機關生命**（`MECH_001` – `MECH_009`）
- **官方圖庫**（`public/assets/canon/`）：收錄定妝原圖 `*_portrait.png` 與故事圖鑑卡 `*_storycard.png` 共 72 張（未有官圖者顯示書法印章佔位卡）

## 隱私與防劇透架構

- **公開倉庫不包含原始設定稿 `content/` 或任何作者私密備註／未定案草稿**。
- 僅提交經過建置管線（`scripts/build-wiki-index.ts`）嚴格剝離 `<!-- visibility: private -->` 與 `## 作者私密備註...` 後的公開正史索引（`src/data/wiki-index.json`、`src/data/graph-data.json`）。
- CI 建置時若未偵測到本地 `content/` 目錄，會自動沿用已淨化的公開 JSON 索引進行靜態匯出。
- 網站頂部內建三段式 **劇透分級開關**（無劇透入門／前傳已閱／全卷開放），設定儲存於使用者瀏覽器 `localStorage`。

## 主要功能

- **萬世藏經閣首頁**：`Fuse.js` 即時模糊搜尋、四大支柱與重點人物分類卡、時期與標籤篩選，卡片縮圖優先顯示 `*_portrait.png`。
- **條目詳情頁**：手機版頂部摺疊 Infobox／桌機版三欄版面、Infobox 支援 **「定妝原圖／故事圖鑑卡」** 切換與原圖放大檢視、`[[ID]]` 自動連結與簡介懸停預覽卡、局部關聯星圖及文末「反向連結」。
- **互動關聯圖譜（`/graph/`）**：`react-force-graph-2d` 力導向星圖、分類開關、節點定位、一跳鄰居高亮與滑出摘要抽屜。
- **雙主題閱讀**：支援「玄墨星圖」深色模式與「宣紙古籍」淺色模式切換。

## 本地開發與更新

```bash
npm install
npm run dev      # 啟動本地開發伺服器
npm run build    # 建置靜態網站（輸出至 out/）
```

> 本地端若有新修訂的正史 `.md` 條目與已核定官圖，放入唯讀 `content/` 與 `public/assets/canon/` 後執行 `npm run build:index` 即可重新生成淨化後的公開 JSON 索引。

## 部署

- **GitHub Pages**：由 `.github/workflows/deploy-pages.yml`（或 `gh-pages` 分支）自動發佈 `out/` 靜態網站，啟用 `NEXT_PUBLIC_BASE_PATH="/jiuxiao-wiki"`。
- **Vercel / Cloudflare Pages**：直接匯入本倉庫，框架選擇 Next.js 或靜態輸出目錄 `out`（`NEXT_PUBLIC_BASE_PATH` 留空即可）。
