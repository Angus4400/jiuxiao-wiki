# 《九霄劍錄》全站圖片稽核與 ID 資產對齊報告（MISSING_IMAGES_REPORT）

- **稽核基準日期**：2027-01-02
- **公開格式政策（AR-11／AR-12）**：公開站僅發布已核准之原生解析度 WebP 與衍生縮圖；所有 PNG/JPG 原檔與未核准候選圖均留存私人庫，公開站直接 GET 舊候選路徑返回 404。
- **完整公開 ID-to-Asset 清單**：`src/data/id-asset-manifest.json`（含全部 246 筆公開條目與 22 冊書衣正封之 SHA-256；不含任何私人 Drive ID）
- **掃描目錄數**：4 個｜**發現公開核准 WebP 總數**：358 張

## 狀態總覽

| 狀態 | 筆數 | 說明 |
| :--- | ---: | :--- |
| `CANON`（正式正史主圖） | 230 | 已驗證核准 WebP；含 AR-02 娜迪亞、AR-03 陳國棟／馬格納斯、AR-06 四地點、AR-07 故事卡 |
| `LOCATION_REFERENCE`（核定場景參考） | 4 | AR-04／05 沿用 16:9 已核准場景圖作地點橫幅參考，單檔共用不複製 |
| `CANDIDATE`（候選留存私人庫／無公開圖） | 12 | 條目文字保留於正史，未核准候選圖已移出 `public/` 與公開 Git |
| `NEEDS_REVIEW`（需人工複核） | 0 | 存在多重同名候選，待作者指定正式主圖 |
| `MISSING`（未畫／真正缺圖） | 0 | 尚無已核准之正式環境圖，嚴禁以其他劇情圖冒充 |
| **公開條目合計** | **246** | 另內部 `LEGACY` 封存 1 筆（`CHAR_100`，已自公開站與搜尋移除）；書衣正封 **22** 冊 |

> **一行重跑與驗證指令**（日後放入核准新圖檔後執行）：
> ```bash
> npm run sync:all && npm run audit:all
> ```

## 一、未畫／真正缺圖清單（MISSING）

目前所有公開正史地點均已完成配圖或核定場景參考，無真正缺圖地點條目。

## 二、條目正史但圖片待核准（CANDIDATE — 候選原圖已移出公開庫）

| 條目 ID | 名稱 | 分類 | 條目狀態 | 圖片狀態 | 公開圖檔 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CHAR_060` | 敖絕海 | 正傳重點人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_066` | 林惜花 | 正傳古史傳承人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_075` | 景承璟 | 前傳重點人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_076` | Adrian | 前傳跨國／異域線重點人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_077` | 阿滿 | 正傳新生代／至親線 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_078` | 趙大勇 | 正傳北境軍士要角 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_101` | 陸靜儀 | 前傳重點人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_102` | 阿晏 | 前傳重點人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CHAR_103` | 荀度 | 前傳重點人物 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CONSTRUCT_001` | 冷油影衛 | 機關造物與暗衛 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CONSTRUCT_002` | 無骨與雙骨暗傀 | 機關造物與暗衛 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |
| `CONSTRUCT_003` | 暗鐵死士 | 機關造物與暗衛 | `CANON` | `CANDIDATE` | 已移出公開庫（顯示 Monogram 佔位） |

## 三、核定場景參考圖（LOCATION_REFERENCE，4 筆）

| 條目 ID | 地點名稱 | 共用資產 ID | 目前 WebP 檔名 | SHA-256 | 劇透層級 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `LOC_035` | 潮下舊港 | `sequel_v1__下城舊港與雲幕塔群` | `下城舊港與雲幕塔群_concept.webp` | `e77b6a1e462d…` | `sequel` |
| `LOC_036` | 雲幕塔群 | `sequel_v1__雲幕塔群百零八樓董事會` | `雲幕塔群百零八樓董事會_concept.webp` | `5fcd9162a2b5…` | `sequel` |
| `LOC_037` | DEEP-07 球形主控殿 | `sequel_v1__深海主控巨殿` | `深海主控巨殿_concept.webp` | `5796401b3835…` | `endgame` |
| `LOC_040` | 白帝巡界雪線 | `sequel_v2__白帝巡界雪線` | `白帝巡界雪線_concept.webp` | `659fe41d0a1b…` | `sequel` |

## 四、書衣版本核對狀態（AR-07／AR-10）

- `MAIN_09` 正傳卷九《人間問天》：以作者確認 R24 完整展圖無損裁切四面並轉高質 WebP。
- `PRE_09` 前傳卷九《帝君之死》：正封與封底已對齊 `R03_P16` 典藏 PDF（像素誤差 MAD=0.000）；缺書脊與全展書衣母檔，書架燈箱誠實標示「待補正式裝幀」。
- `PRE_10` 前傳卷十《無名之雨》：正封與封底已對齊 `R03_P28` 典藏 PDF（像素誤差 MAD=0.000）。

## 五、本次裁決關鍵正式映射（CANON）

| 條目 ID | 名稱 | 公開 WebP 檔名 | SHA-256 | 狀態 | 備註 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CHAR_055` | 白髮蕭寒舟 | `CHAR_055_白髮蕭寒舟_portrait.webp` | `da8ce7a4cbea…` (`da8ce7a4cbeaaf8e38f4aa739e4e4f14eb00f264f65bf1198a6d838aa9b98e2f`) | `CANON` | AR-07：保留 MASTER 立繪 + 00_CANON_PUBLISHED 核准 CANON 故事卡 |
| `CHAR_057` | 蕭小舟 | `CHAR_057_蕭小舟_portrait.webp` | `74735a7ec802…` (`74735a7ec802a737fd4488e95eaa5c5769f6877fcd090e0ca9c233b553e13d93`) | `CANON` | AR-07：保留 MASTER 立繪 + 00_CANON_PUBLISHED 核准 CANON 故事卡 |
| `CHAR_095` | 維克多・斯特林 | `WHFS_UND_CHAR_U01_ViktorSterling_portrait.webp` | `53b9a4c1008f…` (`53b9a4c1008f1f69a2769dad58884bf416cd3082fcb5cba9ef113f752bdb97fc`) | `CANON` | — |
| `CHAR_096` | 艾琳娜・卡森 | `WHFS_UND_CHAR_U06_ElenaCarson_portrait.webp` | `53822d10757a…` (`53822d10757a4e90d747167636dcad7745963f53950d0db22e95aa45395e861e`) | `CANON` | 正式主立繪已鎖定（嚴禁以劇情反轉變體覆蓋） |
| `CHAR_097` | 普里雅・梅農 | `WHFS_UND_CHAR_U02_PriyaMenon_portrait.webp` | `cbfc539806bc…` (`cbfc539806bcc1e5a453a4604f18ac9628071543c624ad117e5ee3a544b9a445`) | `CANON` | — |
| `CHAR_098` | 高崎健司 | `WHFS_UND_CHAR_U03_KenjiTakasaki_portrait.webp` | `6576edd16ff1…` (`6576edd16ff114af45008bfdc60b41d845b5f75b78b44d14527082a2c0742615`) | `CANON` | — |
| `CHAR_099` | 克萊爾・斯特林 | `WHFS_UND_CHAR_U04_ClaireSterling_portrait.webp` | `9975785bd13f…` (`9975785bd13f87f6b1a49f5dbd10691a2f302cf383e6756865d719375bd36f89`) | `CANON` | — |
| `CHAR_104` | 陳國棟 | `WHFS_UN_CHAR_ChenGuodong_portrait.webp` | `937bc5fb5f4a…` (`937bc5fb5f4a353dd923a639c79186a9422b6836476a5d1f43132aeef453d0bf`) | `CANON` | AR-03 驗收通過升格（純血肉、右機械義腿、廉價薄荷鐵盒、舊港碼頭） |
| `CHAR_105` | 馬泰奧・羅西 | `WHFS_UND_CHAR_M03_MatteoRossi_portrait.webp` | `36a10edd40db…` (`36a10edd40db79050b0d8bc0f2b490326d613185379fbc3b98f21f1ed4c484b8`) | `CANON` | — |
| `CHAR_106` | 漢娜・奧卡福 | `WHFS_UND_CHAR_L04_HannahOkafor_portrait.webp` | `8943534e146c…` (`8943534e146cd420dfd06a49c24f399d6ccd71a7fc69ef02379f2c9ad121eaa1`) | `CANON` | — |
| `CHAR_107` | 卡洛斯・門多薩 | `WHFS_UND_CHAR_L02_CarlosMendoza_portrait.webp` | `a3fdbb4eed5f…` (`a3fdbb4eed5f005a97fc08aa30e2d5802b82cc0783e067e76090f3a71c7621fd`) | `CANON` | — |
| `CHAR_108` | 馬格納斯 | `WHFS_UN_COUNCIL_03_Magnus_portrait.webp` | `3ac37e9b9841…` (`3ac37e9b9841563278f37c5a7eddf02f0c030712d46d5a284221e5c101927033`) | `CANON` | AR-03 驗收通過升格（純自然人形，無嵌體裝甲，戰甲外置） |
| `CHAR_109` | 娜迪亞 | `WHFS_UND_CHAR_L05_Nadia_portrait.webp` | `3298b844221d…` (`3298b844221d4131409400084d19374927e79af5fb2ca17185a87f45c4119e69`) | `CANON` | AR-02 獨立正史條目（五年前外海失蹤未歸，狀態未定；不與阿晴或海事聯絡員合併） |
| `LOC_038` | 新自由城海上自治群島 | `LOC_038_新自由城海上自治群島_concept.webp` | `2485adb2f291…` (`2485adb2f291f652860de9c14ad17c81e719c30a701d5a2aa630aa292bdd5696`) | `CANON` | AR-06：已核對鎖定卷二第02章並通過視覺驗收，正式 WebP 上線 |
| `LOC_039` | 深海舊水塢 | `LOC_039_深海舊水塢_concept.webp` | `4496e12d7c8d…` (`4496e12d7c8d101c20b1b927e770a59fb4966525589db52494fd568271c23340`) | `CANON` | AR-06：已核對鎖定卷二第10章並通過視覺驗收，正式 WebP 上線 |
| `LOC_041` | 九號氣象燈房 | `LOC_041_九號氣象燈房_concept.webp` | `f5c1d033fd9f…` (`f5c1d033fd9ff11c7118e44fd150b07dd1b2ca67da4f7abb337a2170f102aef7`) | `CANON` | AR-06：已核對鎖定卷二第18章並通過視覺驗收，正式 WebP 上線 |
| `LOC_042` | 極北冰下十柱巨殿 | `LOC_042_極北冰下十柱巨殿_concept.webp` | `3ea0cdd29d0a…` (`3ea0cdd29d0aef454cc26f3e62128860e5c5c6d9c3201ef86280881880b243ed`) | `CANON` | AR-06：已核對鎖定卷二第19–20章並通過視覺驗收，正式 WebP 上線 |

- 內部退役封存：`CHAR_100`（AR-01）已依作者裁決保留於本機私有封存，不再列於公開站、公開圖譜、搜尋及本表缺圖清單。

## 六、全站核心分類圖片覆蓋率

- **正傳六俠**：6 ／ 6
- **九大神獸**：9 ／ 9
- **九大 ASI**：9 ／ 9
- **九大機關生命**：9 ／ 9
- **重點人物（含候選與 LEGACY 封存）**：93 ／ 102（現行缺圖 9 筆）
- **核心場景與地理**：42 ／ 42（待複核 0 筆、場景參考 4 筆、真正缺圖 0 筆）
- **核心勢力與門派**：24 ／ 24
- **神兵與核心器物**：21 ／ 21
- **書衣封面**：22 張（CANON）
