import { createHash } from 'node:crypto';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const SCENES_ROOT = path.join(PUBLIC_DIR, 'assets', 'scenes');
const CANON_LOC_DIR = path.join(PUBLIC_DIR, 'assets', 'canon', '04_LOC_場景與地圖');
const CANON_ITEM_DIR = path.join(PUBLIC_DIR, 'assets', 'canon', '06_ITEM_兵器器物');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const INDEX_PATH = path.join(DATA_DIR, 'wiki-index.json');
const META_PATH = path.join(DATA_DIR, 'scenes_meta.json');
const OUT_PATH = path.join(DATA_DIR, 'scenes_manifest.json');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);

const ERA_CONFIG = {
  prequel: { label: '前傳（卷零–卷十）', theme: 'wuxia', order: 0 },
  main: { label: '正傳（卷一–卷九）', theme: 'wuxia', order: 1 },
  sequel_v1: { label: '後傳卷一・未寄之海', theme: 'scifi', order: 2 },
  sequel_v2: { label: '後傳卷二・無鎖極北', theme: 'scifi', order: 3 },
};

// Authoritative prequel canon location / chronicle IDs (dead IDs LOC_001/LOC_003 removed; ERA_004 added)
const PREQUEL_LINKED_IDS = new Set([
  'LOC_029',
  'LOC_030',
  'LOC_031',
  'LOC_032',
  'LOC_033',
  'LOC_034',
  'ERA_001',
  'ERA_002',
  'ERA_003',
  'ERA_004',
]);

const CN_VOL_MAP = { 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

function parseCnVol(raw) {
  if (/^\d+$/.test(raw)) return Number.parseInt(raw, 10);
  return CN_VOL_MAP[raw] ?? null;
}

function parseSceneFilename(filename) {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const stripped = withoutExt.replace(/_concept$/i, '');

  // Pattern C (canonical chapter scene):
  // (正傳|前傳|後傳)卷([零一二三四五六七八九十\d]+)_(序章|第\d+章)_([^_]+)_(.+)_concept.png
  const patternC = stripped.match(
    /^(正傳|前傳|後傳)卷([零一二三四五六七八九十\d]+)_(序章|第(\d+)章)_([^_]+)_(.+)$/,
  );
  if (patternC) {
    const seriesLabel = patternC[1];
    const vnum = parseCnVol(patternC[2]);
    const chRaw = patternC[3];
    const chNum = chRaw === '序章' ? 0 : Number.parseInt(patternC[4], 10);
    const chTitle = patternC[5].trim();
    const sceneTitle = patternC[6].trim();
    const prefix = seriesLabel === '前傳' ? 'PRE' : seriesLabel === '後傳' ? 'SEQ' : 'MAIN';
    const volumeId = vnum !== null ? `${prefix}_${String(vnum).padStart(2, '0')}` : undefined;
    return {
      linkedId: undefined,
      title: sceneTitle,
      volumeId,
      chapterNumber: chNum,
      chapterTitle: chTitle,
      chapter: chRaw === '序章' ? `序章 ${chTitle}` : `${chRaw} ${chTitle}`,
    };
  }

  // Pattern A: <ID>_<中文正名>_concept.png
  const patternA = stripped.match(
    /^((?:CHAR|BEAST|ASI|MECH|LOC|SECT|ITEM|ERA|LIFE|CONSTRUCT|ART)_\d{3})_(.+)$/i,
  );
  if (patternA) {
    return {
      linkedId: patternA[1].toUpperCase(),
      title: patternA[2].trim(),
    };
  }

  // Pattern B: <中文正名>_concept.png
  return {
    linkedId: undefined,
    title: stripped.trim(),
  };
}

function makeSceneId(era, filename) {
  const base = filename.replace(/\.[^.]+$/, '').replace(/_concept$/i, '');
  const safe = base.replace(/[^\p{L}\p{N}_-]+/gu, '_');
  return `${era}__${safe}`;
}

async function listImagesInDir(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return [];
    throw err;
  }
  const files = [];
  for (const ent of entries) {
    if (!ent.isFile() || ent.name.startsWith('.')) continue;
    const ext = path.extname(ent.name).toLowerCase();
    if (!IMAGE_EXTS.has(ext)) continue;
    const absPath = path.join(dir, ent.name);
    const st = await stat(absPath);
    if (st.size === 0) {
      throw new Error(`空白場景圖檔：${absPath}`);
    }
    files.push({ filename: ent.name, absPath, bytes: st.size });
  }
  return files.sort((a, b) => a.filename.localeCompare(b.filename, 'zh-HK'));
}

async function inspectImageBinary(absPath) {
  const buf = await readFile(absPath);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  let meta;
  try {
    meta = await sharp(buf).metadata();
  } catch (err) {
    throw new Error(`場景圖檔無法解碼：${absPath} (${err instanceof Error ? err.message : String(err)})`);
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width <= 0 || height <= 0) {
    throw new Error(`場景圖檔尺寸無效 (${width}×${height})：${absPath}`);
  }
  const ratio = width / height;
  const aspectOrientation =
    ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';
  return {
    width,
    height,
    bytes: buf.length,
    sha256,
    aspectOrientation,
  };
}

function inferVolumeId(eraKey, volumeLabel) {
  if (eraKey === 'sequel_v1') return 'SEQ_01';
  if (eraKey === 'sequel_v2') return 'SEQ_02';
  if (!volumeLabel) return undefined;
  const m = volumeLabel.match(/(前傳|正傳|後傳)卷([零一二三四五六七八九十\d]+)/);
  if (!m) return undefined;
  const vnum = parseCnVol(m[2]);
  if (vnum === null) return undefined;
  const prefix = m[1] === '前傳' ? 'PRE' : m[1] === '後傳' ? 'SEQ' : 'MAIN';
  return `${prefix}_${String(vnum).padStart(2, '0')}`;
}

function inferChapterNumber(chapterLabel) {
  if (!chapterLabel) return undefined;
  if (/序章/.test(chapterLabel)) return 0;
  const m = chapterLabel.match(/第\s*(\d+)\s*章/);
  if (m) return Number.parseInt(m[1], 10);
  const cnMap = { 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  // Simple Chinese numeral parser up to 199
  const mc = chapterLabel.match(/第\s*([零一二三四五六七八九十百]+)\s*章/);
  if (!mc) return undefined;
  const s = mc[1];
  let total = 0;
  let cur = 0;
  for (const ch of s) {
    if (ch === '百') {
      total += (cur || 1) * 100;
      cur = 0;
    } else if (ch === '十') {
      total += (cur || 1) * 10;
      cur = 0;
    } else if (ch in cnMap) {
      cur = cnMap[ch];
    }
  }
  return total + cur;
}

// Fail-closed spoiler tier inference — never default unknown scenes to 'safe'
function resolveSpoilerTier(explicit, eraKey, chapterNum, role) {
  if (explicit && ['safe', 'prequel', 'main', 'sequel', 'endgame'].includes(explicit)) {
    // Guardrail: never allow sequel story scenes to be mistakenly tagged 'safe'
    if ((eraKey === 'sequel_v1' || eraKey === 'sequel_v2') && explicit === 'safe') {
      if (eraKey === 'sequel_v1' && chapterNum !== undefined && chapterNum >= 22) return 'endgame';
      if (eraKey === 'sequel_v2' && chapterNum !== undefined && chapterNum >= 18) return 'endgame';
      return 'sequel';
    }
    return explicit;
  }
  if (eraKey === 'sequel_v1') {
    return chapterNum !== undefined && chapterNum >= 22 ? 'endgame' : 'sequel';
  }
  if (eraKey === 'sequel_v2') {
    return chapterNum !== undefined && chapterNum >= 18 ? 'endgame' : 'sequel';
  }
  if (eraKey === 'main') {
    if (role === 'location_ref') return 'main';
    return chapterNum !== undefined && chapterNum >= 121 ? 'endgame' : 'main';
  }
  // prequel
  return 'prequel';
}

async function main() {
  const index = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
  const entryMap = new Map(index.entries.map((e) => [e.id.toUpperCase(), e]));

  let meta = { byFilename: {}, byLinkedId: {}, pendingCatalog: [] };
  try {
    meta = JSON.parse(await readFile(META_PATH, 'utf8'));
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      console.warn('[sync_scenes] 找不到 scenes_meta.json，使用預設空設定。');
    } else {
      throw new Error(
        `scenes_meta.json 解析失敗（停止建置以避免靜默遺失劇透標記）：${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const scenes = [];
  const seenFilenames = new Map(); // lowercase filename -> sha256
  const seenLinkedByEra = new Set();
  let unannotatedSpoilerCount = 0;

  // 1. Scan structured subdirectories under public/assets/scenes/<era>/
  for (const eraKey of ['prequel', 'main', 'sequel_v1', 'sequel_v2']) {
    const dir = path.join(SCENES_ROOT, eraKey);
    const files = await listImagesInDir(dir);
    for (const file of files) {
      const bin = await inspectImageBinary(file.absPath);
      const lowerName = file.filename.toLowerCase();
      if (seenFilenames.has(lowerName)) {
        const prevSha = seenFilenames.get(lowerName);
        if (prevSha !== bin.sha256) {
          throw new Error(
            `CONFLICT_DIFF_SHA: 場景目錄發現同名異雜湊圖檔：${file.filename} (${prevSha.slice(0, 12)} vs ${bin.sha256.slice(0, 12)})`,
          );
        }
        continue;
      }

      const parsed = parseSceneFilename(file.filename);
      const fnameMeta = meta.byFilename?.[file.filename] ?? {};
      const idMeta = parsed.linkedId ? (meta.byLinkedId?.[parsed.linkedId] ?? {}) : {};
      const linkedId = (fnameMeta.linkedId ?? parsed.linkedId)?.toUpperCase();
      const linkedEntry = linkedId ? entryMap.get(linkedId) : undefined;
      const webPath = '/' + path.relative(PUBLIC_DIR, file.absPath).split(path.sep).join('/');
      const cfg = ERA_CONFIG[eraKey];

      const volume = fnameMeta.volume ?? idMeta.volume;
      const volumeId = fnameMeta.volumeId ?? idMeta.volumeId ?? parsed.volumeId ?? inferVolumeId(eraKey, volume);
      const chapter = fnameMeta.chapter ?? idMeta.chapter ?? parsed.chapter;
      const chapterNumber =
        fnameMeta.chapterNumber ?? idMeta.chapterNumber ?? parsed.chapterNumber ?? inferChapterNumber(chapter);
      const explicitSpoiler = fnameMeta.spoilerTier ?? idMeta.spoilerTier;
      if (!explicitSpoiler) unannotatedSpoilerCount++;

      const role =
        fnameMeta.role ??
        idMeta.role ??
        (chapterNumber !== undefined ? 'primary' : 'location_ref');
      const approvalStatus =
        fnameMeta.approvalStatus ??
        idMeta.approvalStatus ??
        (role === 'location_ref' ? 'location_reference' : 'approved_story_scene');
      const spoilerTier = resolveSpoilerTier(explicitSpoiler, eraKey, chapterNumber, role);

      const safeCaption =
        fnameMeta.caption ??
        idMeta.caption ??
        (linkedEntry ? (linkedEntry.safeSummary ?? linkedEntry.summary) : `${cfg.label}精選電影概念場景。`);

      scenes.push({
        id: makeSceneId(eraKey, file.filename),
        filename: file.filename,
        title: fnameMeta.title ?? idMeta.title ?? parsed.title,
        era: eraKey,
        eraLabel: cfg.label,
        theme: cfg.theme,
        ...(volume ? { volume } : {}),
        ...(volumeId ? { volumeId } : {}),
        ...(chapter ? { chapter } : {}),
        ...(chapterNumber !== undefined ? { chapterNumber } : {}),
        ...(parsed.chapterTitle ? { chapterTitle: parsed.chapterTitle } : {}),
        chapterOrder: fnameMeta.chapterOrder ?? idMeta.chapterOrder ?? (chapterNumber !== undefined ? chapterNumber : 99999),
        role,
        approvalStatus,
        imagePath: webPath,
        status: 'available',
        width: bin.width,
        height: bin.height,
        bytes: bin.bytes,
        sha256: bin.sha256,
        aspectOrientation: bin.aspectOrientation,
        caption: safeCaption,
        ...(linkedEntry
          ? {
              linkedId: linkedEntry.id,
              linkedEntryName: linkedEntry.name,
              linkedCategory: linkedEntry.category,
            }
          : linkedId
            ? { linkedId }
            : {}),
        sourceDir: `public/assets/scenes/${eraKey}`,
        spoilerTier,
      });

      seenFilenames.set(lowerName, bin.sha256);
      if (linkedId) seenLinkedByEra.add(`${eraKey}::${linkedId}`);
    }
  }

  // 2. Include existing canon LOC_*_concept.png & ERA_*_concept.png without duplicating binary files
  const canonLocFiles = (await listImagesInDir(CANON_LOC_DIR)).filter((f) =>
    /^LOC_\d{3}_.+_concept\.(png|jpe?g|webp|avif)$/i.test(f.filename),
  );
  const canonEraFiles = (await listImagesInDir(CANON_ITEM_DIR)).filter((f) =>
    /^ERA_\d{3}_.+_concept\.(png|jpe?g|webp|avif)$/i.test(f.filename),
  );

  const canonSources = [
    ...canonLocFiles.map((f) => ({ ...f, sourceDir: 'public/assets/canon/04_LOC_場景與地圖' })),
    ...canonEraFiles.map((f) => ({ ...f, sourceDir: 'public/assets/canon/06_ITEM_兵器器物' })),
  ];

  for (const file of canonSources) {
    const bin = await inspectImageBinary(file.absPath);
    const lowerName = file.filename.toLowerCase();
    if (seenFilenames.has(lowerName)) {
      const prevSha = seenFilenames.get(lowerName);
      if (prevSha !== bin.sha256) {
        throw new Error(
          `CONFLICT_DIFF_SHA: 正式設定圖與場景目錄發現同名異雜湊圖檔：${file.filename} (${prevSha.slice(0, 12)} vs ${bin.sha256.slice(0, 12)})`,
        );
      }
      continue;
    }

    const parsed = parseSceneFilename(file.filename);
    const linkedId = parsed.linkedId;
    const linkedEntry = linkedId ? entryMap.get(linkedId) : undefined;
    const fnameMeta = meta.byFilename?.[file.filename] ?? {};
    const idMeta = linkedId ? (meta.byLinkedId?.[linkedId] ?? {}) : {};

    let eraKey = fnameMeta.era ?? idMeta.era ?? 'main';
    if (!fnameMeta.era && !idMeta.era) {
      if (linkedId && PREQUEL_LINKED_IDS.has(linkedId)) {
        eraKey = 'prequel';
      } else if (linkedEntry?.era?.length) {
        const hasPre = linkedEntry.era.some((e) => e.includes('前傳') || e.includes('太玄'));
        const hasMain = linkedEntry.era.some((e) => e.includes('正傳'));
        const hasSeq = linkedEntry.era.some((e) => e.includes('後傳'));
        if (hasSeq && !hasPre && !hasMain) eraKey = 'sequel_v1';
        else if (hasPre && !hasMain) eraKey = 'prequel';
      }
    }

    if (linkedId && seenLinkedByEra.has(`${eraKey}::${linkedId}`)) continue;

    const cfg = ERA_CONFIG[eraKey];
    const webPath = '/' + path.relative(PUBLIC_DIR, file.absPath).split(path.sep).join('/');
    const volume =
      fnameMeta.volume ??
      idMeta.volume ??
      (linkedEntry?.category === 'chronicle'
        ? '三千年編年史'
        : eraKey === 'prequel'
          ? '前傳設定圖志'
          : '正傳設定圖志');
    const volumeId = fnameMeta.volumeId ?? idMeta.volumeId ?? inferVolumeId(eraKey, volume);
    const chapter = fnameMeta.chapter ?? idMeta.chapter;
    const chapterNumber = fnameMeta.chapterNumber ?? idMeta.chapterNumber ?? inferChapterNumber(chapter);
    const explicitSpoiler = fnameMeta.spoilerTier ?? idMeta.spoilerTier;
    if (!explicitSpoiler) unannotatedSpoilerCount++;
    const role = fnameMeta.role ?? idMeta.role ?? 'location_ref';
    const approvalStatus = fnameMeta.approvalStatus ?? idMeta.approvalStatus ?? 'location_reference';
    const spoilerTier = resolveSpoilerTier(explicitSpoiler, eraKey, chapterNumber, role);

    scenes.push({
      id: makeSceneId(eraKey, file.filename),
      filename: file.filename,
      title: fnameMeta.title ?? idMeta.title ?? parsed.title,
      era: eraKey,
      eraLabel: cfg.label,
      theme: cfg.theme,
      volume,
      ...(volumeId ? { volumeId } : {}),
      ...(chapter ? { chapter } : {}),
      ...(chapterNumber !== undefined ? { chapterNumber } : {}),
      chapterOrder:
        fnameMeta.chapterOrder ??
        idMeta.chapterOrder ??
        (linkedId?.startsWith('ERA_') ? 500 : 8000),
      role,
      approvalStatus,
      imagePath: webPath,
      status: 'available',
      width: bin.width,
      height: bin.height,
      bytes: bin.bytes,
      sha256: bin.sha256,
      aspectOrientation: bin.aspectOrientation,
      caption:
        fnameMeta.caption ??
        idMeta.caption ??
        (linkedEntry ? (linkedEntry.safeSummary ?? linkedEntry.summary) : `${cfg.label}官方概念場景圖。`),
      ...(linkedEntry
        ? {
            linkedId: linkedEntry.id,
            linkedEntryName: linkedEntry.name,
            linkedCategory: linkedEntry.category,
          }
        : {}),
      sourceDir: file.sourceDir,
      spoilerTier,
    });

    seenFilenames.set(lowerName, bin.sha256);
    if (linkedId) seenLinkedByEra.add(`${eraKey}::${linkedId}`);
  }

  // 3. Append pending scenes ONLY if no matching image file exists on disk yet
  for (const pend of meta.pendingCatalog ?? []) {
    if (!pend.filename || seenFilenames.has(pend.filename.toLowerCase())) continue;
    const eraKey = pend.era && ERA_CONFIG[pend.era] ? pend.era : 'sequel_v2';
    const cfg = ERA_CONFIG[eraKey];
    const linkedEntry = pend.linkedId ? entryMap.get(pend.linkedId.toUpperCase()) : undefined;
    const volumeId = pend.volumeId ?? inferVolumeId(eraKey, pend.volume);
    const chapterNumber = pend.chapterNumber ?? inferChapterNumber(pend.chapter);
    const spoilerTier = resolveSpoilerTier(pend.spoilerTier, eraKey, chapterNumber, 'primary');
    scenes.push({
      id: makeSceneId(eraKey, pend.filename),
      filename: pend.filename,
      title: pend.title ?? parseSceneFilename(pend.filename).title,
      era: eraKey,
      eraLabel: cfg.label,
      theme: cfg.theme,
      ...(pend.volume ? { volume: pend.volume } : {}),
      ...(volumeId ? { volumeId } : {}),
      ...(pend.chapter ? { chapter: pend.chapter } : {}),
      ...(chapterNumber !== undefined ? { chapterNumber } : {}),
      chapterOrder: pend.chapterOrder ?? 99999,
      role: 'primary',
      approvalStatus: 'missing',
      imagePath: null,
      status: 'pending',
      caption: pend.caption ?? '待補製電影概念場景。',
      ...(linkedEntry
        ? {
            linkedId: linkedEntry.id,
            linkedEntryName: linkedEntry.name,
            linkedCategory: linkedEntry.category,
          }
        : pend.linkedId
          ? { linkedId: pend.linkedId }
          : {}),
      sourceDir: `public/assets/scenes/${eraKey}`,
      spoilerTier,
    });
  }

  // 4. Deterministic Sort: Era -> volumeId -> chapterOrder -> filename
  scenes.sort((a, b) => {
    const eo = (ERA_CONFIG[a.era]?.order ?? 99) - (ERA_CONFIG[b.era]?.order ?? 99);
    if (eo !== 0) return eo;
    const va = a.volumeId ?? 'ZZZ';
    const vb = b.volumeId ?? 'ZZZ';
    if (va !== vb) return va.localeCompare(vb, 'en');
    if (a.chapterOrder !== b.chapterOrder) return a.chapterOrder - b.chapterOrder;
    return a.filename.localeCompare(b.filename, 'zh-HK');
  });

  const countsByEra = { prequel: 0, main: 0, sequel_v1: 0, sequel_v2: 0 };
  let availableCount = 0;
  let pendingCount = 0;
  for (const s of scenes) {
    countsByEra[s.era] = (countsByEra[s.era] ?? 0) + 1;
    if (s.status === 'available') availableCount++;
    else pendingCount++;
  }

  // Keep manifest deterministic (preserve generatedAt if semantic content is unchanged)
  const payloadCore = {
    totalScenes: scenes.length,
    availableCount,
    pendingCount,
    unannotatedSpoilerCount,
    countsByEra,
    scenes,
  };
  let generatedAt = new Date().toISOString();
  try {
    const prev = JSON.parse(await readFile(OUT_PATH, 'utf8'));
    const { generatedAt: prevGen, ...prevCore } = prev;
    if (prevGen && JSON.stringify(prevCore) === JSON.stringify(payloadCore)) {
      generatedAt = prevGen;
    }
  } catch {}

  const manifest = { generatedAt, ...payloadCore };
  await writeFile(OUT_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('=== 場景畫廊索引建置完成 ===');
  console.log(
    `總場景：${scenes.length}（已入庫實圖：${availableCount}｜待繪製：${pendingCount}｜缺顯式劇透註記並已採 fail-closed 預設：${unannotatedSpoilerCount}）`,
  );
  console.log(
    `  前傳：${countsByEra.prequel}｜正傳：${countsByEra.main}｜後傳卷一：${countsByEra.sequel_v1}｜後傳卷二：${countsByEra.sequel_v2}`,
  );
  console.log(`輸出：${OUT_PATH}`);
}

main().catch((err) => {
  console.error('sync_scenes failed:', err);
  process.exit(1);
});
