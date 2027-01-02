# 《九霄劍錄》全站圖片稽核與 ID 資產對齊報告（MISSING_IMAGES_REPORT）

- **稽核時間**：2027-01-02 08:38:32 UTC
- **完整 ID-to-Asset 清單**：`src/data/id-asset-manifest.json`（含全部 246 筆條目與 22 張書衣之 SHA-256）
- **掃描目錄數**：4 個｜**發現圖檔總數**：404 張
- **本次權威映射更新**：0 筆｜**自動補圖**：0 筆｜**新增書衣封面**：0 張

## 狀態總覽

| 狀態 | 筆數 | 說明 |
| :--- | ---: | :--- |
| `CANON`（正式正史主圖） | 225 | 已驗證並保留原檔名與內容，嚴格保護不覆寫 |
| `CANDIDATE`（候選預覽） | 14 | 含本次新增 2 筆（`CHAR_104`、`CHAR_108`）及既有 12 筆；未經作者批准不升格正式主圖 |
| `LEGACY`（退役／非現行正史） | 1 | 已從現行缺圖清單排除，舊圖隔離於 `legacy/`，嚴禁錯配 |
| `NEEDS_REVIEW`（需人工複核） | 2 | 存在多重同名候選，待作者指定正式主圖 |
| `MISSING`（真正缺圖） | 4 | 尚無符合正文之正式環境圖，嚴禁以其他劇情圖冒充 |
| **全站條目合計** | **246** | 另含正式書衣封面 **22** 張（原有 22 張） |

> **一行重跑指令**（日後放入新圖檔後執行，不自動覆寫任何既有正式圖）：
> ```bash
> npm run sync:all
> ```

## 一、本次人物原圖映射（CANON — 8 筆正式補齊）

| 條目 ID | 角色正名 | 原始檔名 | SHA-256 | 狀態 | 備註 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CHAR_095` | 維克多・斯特林 | `WHFS_UND_CHAR_U01_ViktorSterling_portrait.png` | `d1ad9ab59f75…` (`d1ad9ab59f75116386fdf213de7ecef815cb93458bbc08972a0bfe5c69ad01c8`) | `CANON` | — |
| `CHAR_096` | 艾琳娜・卡森 | `WHFS_UND_CHAR_U06_ElenaCarson_portrait.png` | `27035f74b6e2…` (`27035f74b6e2d6b95bc592053b142277af1afe2b411b0dd08a78ba76d172d756`) | `CANON` | 嚴禁以 U06B 劇情反轉變體取代主立繪 |
| `CHAR_097` | 普里雅・梅農 | `WHFS_UND_CHAR_U02_PriyaMenon_portrait.png` | `c9c349b31568…` (`c9c349b315687af2681563237813452d9f3bac81c506f8f11dcfcb32217fcc54`) | `CANON` | — |
| `CHAR_098` | 高崎健司 | `WHFS_UND_CHAR_U03_KenjiTakasaki_portrait.png` | `6b03dd6fe4ed…` (`6b03dd6fe4ed6c554cda74e2902c88bd05eff9ae51c1d182741f6bd57d8c7dc2`) | `CANON` | — |
| `CHAR_099` | 克萊爾・斯特林 | `WHFS_UND_CHAR_U04_ClaireSterling_portrait.png` | `fbdbef203ebd…` (`fbdbef203ebda61ce16c4cbf2bf67b86c8a79d2ade8713c0ac5dc2efe82cfa9e`) | `CANON` | — |
| `CHAR_105` | 馬泰奧・羅西 | `WHFS_UND_CHAR_M03_MatteoRossi_portrait.png` | `643120643d66…` (`643120643d66cbcda1e14709d40db6bd6168b751db209ecd799d601247e0c4e2`) | `CANON` | — |
| `CHAR_106` | 漢娜・奧卡福 | `WHFS_UND_CHAR_L04_HannahOkafor_portrait.png` | `480738113d47…` (`480738113d47070193b7e278c15c1a498dd2600863e7ee4fec3a4ba4ce55b0bc`) | `CANON` | — |
| `CHAR_107` | 卡洛斯・門多薩 | `WHFS_UND_CHAR_L02_CarlosMendoza_portrait.png` | `2399636a095e…` (`2399636a095e485b4c1641ef756373ef3c2f555735508708a0e9931cca20976a`) | `CANON` | — |

## 二、候選預覽清單（CANDIDATE — 未經作者批准不升格正式主圖）

### 本次新增候選預覽（2 筆）

| 條目 ID | 角色正名 | 原始檔名 | SHA-256 | 狀態 | 備註 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CHAR_104` | 陳國棟 | `WHFS_UN_CHAR_ChenGuodong_portrait.png` | `4575dc5596fb…` (`4575dc5596fb240f3020da0f9495da6c0f4916a020b0d8373b3d7312c009ec4b`) | `CANDIDATE` | 候選預覽／待作者批准 |
| `CHAR_108` | 馬格納斯 | `WHFS_UN_COUNCIL_03_Magnus_portrait.png` | `42e2fa97e177…` (`42e2fa97e177404a57e0a88185678fc2a37b5ee69e8d4e5414c2f64183f247a0`) | `CANDIDATE` | 候選預覽／待作者批准 |

### 既有候選造型條目（12 筆，維持原狀）

| 條目 ID | 名稱 | 分類 | 檔名 | SHA-256 | 狀態 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CHAR_060` | 敖絕海 | 正傳重點人物 | `敖絕海_R22_原圖候選.png` | `144d89d8019d…` | `CANDIDATE` |
| `CHAR_066` | 林惜花 | 正傳古史傳承人物 | `CHAR_066_林惜花_portrait.png` | `23c261f4bfe3…` | `CANDIDATE` |
| `CHAR_075` | 景承璟 | 前傳重點人物 | `20_景承璟_原生圖.png` | `20731464bb80…` | `CANDIDATE` |
| `CHAR_076` | Adrian | 前傳跨國／異域線重點人物 | `18_Adrian_原生圖.png` | `0221960f264c…` | `CANDIDATE` |
| `CHAR_077` | 阿滿 | 正傳新生代／至親線 | `阿滿_R26_原圖候選.png` | `b59cdd070a65…` | `CANDIDATE` |
| `CHAR_078` | 趙大勇 | 正傳北境軍士要角 | `CHAR_078_趙大勇_portrait.png` | `fdb8fe35190b…` | `CANDIDATE` |
| `CHAR_101` | 陸靜儀 | 前傳重點人物 | `19_陸靜儀_原生圖.png` | `59704baee75f…` | `CANDIDATE` |
| `CHAR_102` | 阿晏 | 前傳重點人物 | `21_阿晏_原生圖.png` | `fba3267945e7…` | `CANDIDATE` |
| `CHAR_103` | 荀度 | 前傳重點人物 | `22_荀度_原生圖.png` | `d39ad080aac3…` | `CANDIDATE` |
| `CONSTRUCT_001` | 冷油影衛 | 機關造物與暗衛 | `M01_冷油影衛_原生圖.png` | `327b4d22728e…` | `CANDIDATE` |
| `CONSTRUCT_002` | 無骨與雙骨暗傀 | 機關造物與暗衛 | `M02_無骨與雙骨暗傀_原生圖.png` | `7f518e5c3621…` | `CANDIDATE` |
| `CONSTRUCT_003` | 暗鐵死士 | 機關造物與暗衛 | `M04_暗鐵死士_原生圖.png` | `17c11f7084e4…` | `CANDIDATE` |

## 三、舊版退役條目（LEGACY／非現行正史 — 已從現行缺圖排除）

| 條目 ID | 名稱 | 舊圖原始檔名 | SHA-256 | 狀態 | 處置說明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CHAR_100` | 梁警探 | `WHFS_UND_CHAR_L01_DetectiveLeung_portrait.png` | `94866a89bc38…` (`94866a89bc386636511bdde769c3e8e1f5dde4327d305342225d6a8d80a6d1e8`) | `LEGACY` | 卷一 v3 已淘汰原有職能及稱謂；保留舊圖與歷史條目，排除於現行缺圖清單之外，嚴禁錯配給其他角色 |

## 四、需人工複核（NEEDS_REVIEW — 未定案待作者指定主圖）

| 條目 ID | 名稱 | 分類 | 原因 | 候選圖檔與 SHA-256 |
| :--- | :--- | :--- | :--- | :--- |
| `LOC_035` | 潮下舊港 | 核心場景與地理 | Tier 2 找到 2 張同名候選圖，為避免誤配暫不自動指定主圖 | `下城舊港與雲幕塔群_concept.png` (`8286e1e6ec5a…`)<br>`盲波破曉的下城舊港_concept.png` (`64e0aa2b6677…`) |
| `LOC_037` | DEEP-07 球形主控殿 | 核心場景與地理 | Tier 2 找到 2 張同名候選圖，為避免誤配暫不自動指定主圖 | `DEEP07水下接駁巨廳_concept.png` (`1617a1f0a594…`)<br>`深海主控巨殿_concept.png` (`3336d8832ba0…`) |

## 五、真正缺圖清單（MISSING — 嚴禁以其他劇情圖冒充）

| 條目 ID | 地點名稱 | 卷次章節 | 狀態 | 說明 |
| :--- | :--- | :--- | :--- | :--- |
| `LOC_038` | 新自由城海上自治群島 | 卷二第02章 | `MISSING` | 尚未找到符合正文的正式環境圖，保留 MISSING 狀態，嚴禁以其他劇情圖冒充 |
| `LOC_039` | 深海舊水塢 | 卷二第10章 | `MISSING` | 尚未找到符合正文的正式環境圖，保留 MISSING 狀態，嚴禁以其他劇情圖冒充 |
| `LOC_041` | 九號氣象燈房 | 卷二第18章 | `MISSING` | 尚未找到符合正文的正式環境圖，保留 MISSING 狀態，嚴禁以其他劇情圖冒充 |
| `LOC_042` | 極北冰下十柱巨殿 | 卷二第19–20章 | `MISSING` | 尚未找到符合正文的正式環境圖，保留 MISSING 狀態，嚴禁以其他劇情圖冒充 |

## 六、全站核心分類圖片覆蓋率

- **正傳六俠**：6 ／ 6
- **九大神獸**：9 ／ 9
- **九大 ASI**：9 ／ 9
- **九大機關生命**：9 ／ 9
- **重點人物（含候選與 LEGACY 封存）**：102 ／ 102（現行缺圖 0 筆）
- **核心場景與地理**：36 ／ 42（待複核 2 筆、真正缺圖 4 筆）
- **核心勢力與門派**：24 ／ 24
- **神兵與核心器物**：21 ／ 21
- **書衣封面**：22 張（CANON）
