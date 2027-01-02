import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src', 'data');
const PUBLIC_DIR = path.join(ROOT, 'public');

async function readJson(rel) {
  return JSON.parse(await fs.readFile(path.join(ROOT, rel), 'utf8'));
}

async function existsNonEmpty(absPath) {
  try {
    const st = await fs.stat(absPath);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

async function main() {
  const index = await readJson('src/data/wiki-index.json');
  const graph = await readJson('src/data/graph-data.json');
  const scenes = await readJson('src/data/scenes_manifest.json');
  const books = await readJson('src/data/book-preview-manifest.json');
  const roster = await readJson('src/data/chapter-roster.json');
  const allowlist = await readJson('src/data/shared-asset-allowlist.json');
  const derivatives = await readJson('src/data/image-derivatives-manifest.json');

  const errors = [];
  const warnings = [];

  // 1. Unique Entry IDs
  const entryIds = new Set();
  const entryById = new Map();
  for (const e of index.entries ?? []) {
    if (entryIds.has(e.id)) errors.push(`重複條目 ID: ${e.id}`);
    entryIds.add(e.id);
    entryById.set(e.id.toUpperCase(), e);
  }

  // 2. Unique Volume IDs & exactly 22 volumes
  const volIds = new Set();
  for (const ed of books.editions ?? []) {
    if (volIds.has(ed.volumeId)) errors.push(`重複卷冊 ID (books): ${ed.volumeId}`);
    volIds.add(ed.volumeId);
  }
  if ((books.editions ?? []).length !== 22) {
    errors.push(`預期 22 冊書衣，實際 ${(books.editions ?? []).length}`);
  }
  const rosterVolIds = new Set();
  const chapterIds = new Set();
  for (const v of roster.volumes ?? []) {
    if (rosterVolIds.has(v.volumeId)) errors.push(`重複卷冊 ID (roster): ${v.volumeId}`);
    rosterVolIds.add(v.volumeId);
    for (const c of v.chapters ?? []) {
      if (chapterIds.has(c.chapterId)) errors.push(`重複章節 ID: ${c.chapterId}`);
      chapterIds.add(c.chapterId);
    }
  }
  if (roster.totalVolumes !== 22) {
    errors.push(`chapter-roster 卷數不符預期 22，實際 ${roster.totalVolumes}`);
  }

  // 3. Unique Scene IDs & valid linkedIds
  const sceneIds = new Set();
  for (const s of scenes.scenes ?? []) {
    if (sceneIds.has(s.id)) errors.push(`重複場景 ID: ${s.id}`);
    sceneIds.add(s.id);
    if (s.linkedId && !entryById.has(s.linkedId.toUpperCase())) {
      errors.push(`場景 ${s.id} 引用不存在的條目 ID: ${s.linkedId}`);
    }
    if (s.status === 'available' && s.imagePath) {
      const abs = path.join(PUBLIC_DIR, s.imagePath.replace(/^\/+/, ''));
      if (!(await existsNonEmpty(abs))) {
        errors.push(`場景圖檔遺失: ${s.id} -> ${s.imagePath}`);
      }
    }
  }

  // 4. Graph FK validity
  const nodeIds = new Set((graph.nodes ?? []).map((n) => n.id));
  for (const l of graph.links ?? []) {
    const s = String(l.source);
    const t = String(l.target);
    if (!nodeIds.has(s)) errors.push(`圖譜連線起點不存在: ${s}`);
    if (!nodeIds.has(t)) errors.push(`圖譜連線終點不存在: ${t}`);
  }

  // 5. Shared imagePath allowlist check
  const allowedByPath = new Map();
  for (const item of allowlist.sharedPaths ?? []) {
    allowedByPath.set(item.imagePath, new Set((item.entries ?? []).map((x) => x.toUpperCase())));
  }
  const entriesByImg = new Map();
  for (const e of index.entries ?? []) {
    if (!e.imagePath) continue;
    const list = entriesByImg.get(e.imagePath) ?? [];
    list.push(e.id.toUpperCase());
    entriesByImg.set(e.imagePath, list);
  }
  for (const [imgPath, ids] of entriesByImg.entries()) {
    if (ids.length <= 1) continue;
    const allowedSet = allowedByPath.get(imgPath);
    if (!allowedSet) {
      errors.push(`未授權之跨條目共用圖檔: ${imgPath} -> [${ids.join(', ')}]`);
      continue;
    }
    for (const id of ids) {
      if (!allowedSet.has(id)) {
        errors.push(`共用圖檔 ${imgPath} 包含未列於白名單的條目: ${id}`);
      }
    }
  }

  // 6. AR-01..AR-12 Author ruling assertions
  // AR-01: CHAR_100 must NOT exist in public wiki-index, graph-data, search-index, or sitemap
  if (entryById.has('CHAR_100')) {
    errors.push('AR-01 違規：CHAR_100（梁警探）不可出現於公開 wiki-index.json');
  }
  if (nodeIds.has('CHAR_100')) {
    errors.push('AR-01 違規：CHAR_100 不可出現於公開 graph-data.json');
  }
  try {
    const searchIdx = await readJson('public/data/search-index.json');
    const searchHits = (Array.isArray(searchIdx) ? searchIdx : searchIdx.items ?? []).filter(
      (x) => x.id === 'CHAR_100' || /梁警探/.test(`${x.title ?? ''}${x.name ?? ''}${x.summary ?? ''}`),
    );
    if (searchHits.length > 0) {
      errors.push(`AR-01 違規：public/data/search-index.json 仍含 CHAR_100 或梁警探（${searchHits.length} 筆）`);
    }
  } catch {
    warnings.push('無法讀取 public/data/search-index.json，略過搜尋索引 AR-01 檢查');
  }
  try {
    const sitemap = await fs.readFile(path.join(PUBLIC_DIR, 'sitemap.xml'), 'utf8');
    if (sitemap.includes('/entry/CHAR_100/')) {
      errors.push('AR-01 違規：public/sitemap.xml 仍含 /entry/CHAR_100/');
    }
  } catch {
    warnings.push('無法讀取 public/sitemap.xml，略過 sitemap AR-01 檢查');
  }

  // AR-02: CHAR_109 (Nadia) independent canon entry, indeterminate status wording
  const char109 = entryById.get('CHAR_109');
  if (!char109 || char109.entryCanonStatus !== 'CANON' || char109.assetStatus !== 'CANON' || !char109.imagePath?.endsWith('.webp')) {
    errors.push(`AR-02 違規：CHAR_109 必須為 CANON + WebP 主圖，實際 ${char109?.entryCanonStatus}/${char109?.assetStatus}/${char109?.imagePath}`);
  } else if (/已故|身亡|陣亡|生還|仍存活|現任氣象站值班員/.test(char109.plainText ?? '')) {
    errors.push('AR-02 違規：CHAR_109 正文含未授權生死定論或錯誤現任職稱');
  }

  // AR-03: CHAR_104 & CHAR_108 promoted CANON with WebP portraits
  for (const id of ['CHAR_104', 'CHAR_108']) {
    const e = entryById.get(id);
    if (!e || e.entryCanonStatus !== 'CANON' || e.assetStatus !== 'CANON' || !e.imagePath?.endsWith('.webp')) {
      errors.push(`AR-03 違規：${id} 必須為 entryCanonStatus=CANON 且 assetStatus=CANON WebP，實際 ${e?.entryCanonStatus}/${e?.assetStatus}/${e?.imagePath}`);
    }
  }

  // AR-04/05: LOC_035/036/037/040 LOCATION_REFERENCE pointing to shared scene WebP
  for (const id of ['LOC_035', 'LOC_036', 'LOC_037', 'LOC_040']) {
    const e = entryById.get(id);
    if (!e || e.assetStatus !== 'LOCATION_REFERENCE' || !e.imagePath?.startsWith('/assets/scenes/') || !e.imagePath.endsWith('.webp')) {
      errors.push(`AR-04/05 違規：${id} 必須為 LOCATION_REFERENCE 並共用 /assets/scenes/*.webp，實際 ${e?.assetStatus}/${e?.imagePath}`);
    }
    if (!e?.imageSpoilerTier || e.imageSpoilerTier === 'safe') {
      errors.push(`AR-04/05 違規：${id} 必須設定非 safe 之 imageSpoilerTier`);
    }
  }

  // AR-06: LOC_038/039/041/042 CANON WebP with imageSpoilerTier
  for (const id of ['LOC_038', 'LOC_039', 'LOC_041', 'LOC_042']) {
    const e = entryById.get(id);
    if (!e || e.assetStatus !== 'CANON' || !e.imagePath?.endsWith('.webp')) {
      errors.push(`AR-06 違規：${id} 必須為 CANON WebP，實際 ${e?.assetStatus}/${e?.imagePath}`);
    }
    if (!e?.imageSpoilerTier || (e.imageSpoilerTier !== 'sequel' && e.imageSpoilerTier !== 'endgame')) {
      errors.push(`AR-06 違規：${id} imageSpoilerTier 必須為 sequel 或 endgame，實際 ${e?.imageSpoilerTier}`);
    }
  }

  // AR-07: CHAR_055 & CHAR_057 dual MASTER portrait + CANON storycard WebP
  for (const id of ['CHAR_055', 'CHAR_057']) {
    const e = entryById.get(id);
    if (!e?.imagePath?.endsWith('.webp') || !e?.storycardPath?.endsWith('.webp') || e.imagePath === e.storycardPath) {
      errors.push(`AR-07 違規：${id} 必須同時具備獨立之 portrait 與 storycard WebP，實際 ${e?.imagePath} / ${e?.storycardPath}`);
    }
  }

  // AR-12: All 12 unapproved CANDIDATE entries must expose NO public image, storycard, or gallery
  const mustBePrivateCandidate = [
    'CHAR_060', 'CHAR_066', 'CHAR_075', 'CHAR_076', 'CHAR_077', 'CHAR_078',
    'CHAR_101', 'CHAR_102', 'CHAR_103',
    'CONSTRUCT_001', 'CONSTRUCT_002', 'CONSTRUCT_003',
  ];
  for (const id of mustBePrivateCandidate) {
    const e = entryById.get(id);
    if (
      !e ||
      e.assetStatus !== 'CANDIDATE' ||
      e.imagePath !== null ||
      e.storycardPath !== null ||
      (e.gallery?.length ?? 0) > 0
    ) {
      errors.push(
        `AR-12 違規：${id} 必須為 CANDIDATE 且無公開圖（imagePath=null, storycardPath=null, gallery=[]），實際 ${e?.assetStatus}/${e?.imagePath}/${e?.storycardPath}/gallery=${e?.gallery?.length ?? 0}`,
      );
    } else if (/候選原圖已上線|候選故事卡已上線|雙圖已上線|\.png\b/i.test(e.plainText ?? '')) {
      errors.push(`AR-12 文案違規：${id} 正文仍殘留「已上線」候選狀態或 .png 候選檔名`);
    }
  }

  // Zero unparsed wikilinks anywhere in wiki-index
  for (const e of index.entries ?? []) {
    if (/\[\[/.test(e.plainText ?? '')) {
      errors.push(`未解析 wikilink 殘留：${e.id}（${e.name}）`);
    }
  }

  // AR-11: Verify zero non-WebP image files under public/assets/
  const walkImages = async (dir) => {
    const out = [];
    const ents = await fs.readdir(dir, { withFileTypes: true });
    for (const ent of ents) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...(await walkImages(full)));
      else if (ent.isFile()) out.push(full);
    }
    return out;
  };
  const assetFiles = await walkImages(path.join(PUBLIC_DIR, 'assets'));
  const nonWebpAssets = assetFiles.filter((f) => /\.(png|jpe?g|gif|bmp|tiff?|avif)$/i.test(f));
  if (nonWebpAssets.length > 0) {
    errors.push(`AR-11 違規：public/assets/ 殘留 ${nonWebpAssets.length} 個非 WebP 檔案，例：${path.relative(ROOT, nonWebpAssets[0])}`);
  }

  // 7. Derivative non-upscale & existence check
  let checkedVariants = 0;
  for (const [origPath, rec] of Object.entries(derivatives.items ?? {})) {
    const nativeW = rec.width ?? 0;
    for (const v of rec.variants ?? []) {
      checkedVariants++;
      if (nativeW > 0 && v.width > nativeW) {
        errors.push(`衍生圖違規放大: ${origPath} (${nativeW}px) -> ${v.path} (${v.width}px)`);
      }
      const absV = path.join(PUBLIC_DIR, v.path.replace(/^\/+/, ''));
      if (!(await existsNonEmpty(absV))) {
        errors.push(`衍生圖檔不存在: ${v.path}`);
      }
    }
  }

  // 8. AR-07/AR-10 Book cover assertions + basic canon text checks
  const edById = new Map((books.editions ?? []).map((e) => [e.volumeId, e]));
  for (const ed of books.editions ?? []) {
    if (/當蒼天沉默/.test(ed.title) || /九宵/.test(ed.title)) {
      errors.push(`書衣標題觸發禁字: ${ed.volumeId} ${ed.title}`);
    }
    if (!ed.coverFront?.available || !ed.coverFront?.imagePath?.endsWith('.webp')) {
      errors.push(`書衣前封缺失或非 WebP: ${ed.volumeId}`);
    }
  }
  const main09 = edById.get('MAIN_09');
  if (!main09?.coverFront?.available || !main09?.coverSpine?.available || !main09?.coverBack?.available || !main09?.coverFullWrap?.available) {
    errors.push('AR-10 違規：MAIN_09 必須具備完整四面 WebP');
  }
  const pre09 = edById.get('PRE_09');
  if (!pre09?.coverFront?.available || !pre09?.coverBack?.available || pre09?.coverSpine?.available || pre09?.coverFullWrap?.available) {
    errors.push('AR-10 違規：PRE_09 應為 front+back 可用、spine+fullWrap 誠實標示缺失');
  }
  const pre10 = edById.get('PRE_10');
  if (!pre10?.coverFront?.available || !pre10?.coverBack?.available || !pre10?.coverSpine?.available || !pre10?.coverFullWrap?.available) {
    errors.push('AR-07 違規：PRE_10 應具備四面 WebP');
  }

  const sora = entryById.get('CHAR_094');
  if (sora && /他|她/.test(sora.plainText ?? '')) {
    errors.push(`紅線違規：CHAR_094（Sora）正文出現性別代詞「他／她」`);
  }

  console.log('=== DATA INTEGRITY & CANON REDLINE AUDIT ===');
  console.log(
    `條目：${entryIds.size}｜卷冊：${volIds.size}｜章節：${chapterIds.size}｜場景：${sceneIds.size}｜衍生圖檢查：${checkedVariants} 張｜非 WebP 殘留：${nonWebpAssets.length}`,
  );
  if (warnings.length > 0) {
    console.warn(`警告 (${warnings.length}):`, warnings.join(' | '));
  }
  if (errors.length === 0) {
    console.log('結果：PASS（0 項完整性錯誤、0 項紅線違規）');
    return;
  }
  console.error(`結果：FAIL（${errors.length} 項錯誤）`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

main().catch((err) => {
  console.error('audit-data-integrity failed:', err);
  process.exit(1);
});
