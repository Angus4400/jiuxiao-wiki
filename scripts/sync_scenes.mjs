import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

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

const PREQUEL_LINKED_IDS = new Set([
  'LOC_001', 'LOC_003', 'LOC_029', 'LOC_030', 'LOC_031', 'LOC_032', 'LOC_033', 'LOC_034',
  'ERA_001', 'ERA_002', 'ERA_003',
]);

function parseSceneFilename(filename) {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const stripped = withoutExt.replace(/_concept$/i, '');
  // Pattern A: <ID>_<中文正名>_concept.png
  const patternA = stripped.match(/^((?:CHAR|BEAST|ASI|MECH|LOC|SECT|ITEM|ERA|LIFE)_\d{3})_(.+)$/i);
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
  } catch {
    return [];
  }
  const files = [];
  for (const ent of entries) {
    if (!ent.isFile() || ent.name.startsWith('.')) continue;
    const ext = path.extname(ent.name).toLowerCase();
    if (!IMAGE_EXTS.has(ext)) continue;
    const absPath = path.join(dir, ent.name);
    const st = await stat(absPath);
    if (st.size === 0) continue;
    files.push({ filename: ent.name, absPath });
  }
  return files.sort((a, b) => a.filename.localeCompare(b.filename, 'zh-HK'));
}

async function main() {
  const index = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
  const entryMap = new Map(index.entries.map((e) => [e.id.toUpperCase(), e]));

  let meta = { byFilename: {}, byLinkedId: {}, pendingCatalog: [] };
  try {
    meta = JSON.parse(await readFile(META_PATH, 'utf8'));
  } catch {
    // Optional metadata override file
  }

  const scenes = [];
  const seenFilenames = new Set();
  const seenLinkedByEra = new Set();

  // 1. Scan structured subdirectories under public/assets/scenes/<era>/
  for (const eraKey of ['prequel', 'main', 'sequel_v1', 'sequel_v2']) {
    const dir = path.join(SCENES_ROOT, eraKey);
    const files = await listImagesInDir(dir);
    for (const file of files) {
      const parsed = parseSceneFilename(file.filename);
      const fnameMeta = meta.byFilename?.[file.filename] ?? {};
      const idMeta = parsed.linkedId ? (meta.byLinkedId?.[parsed.linkedId] ?? {}) : {};
      const linkedId = (fnameMeta.linkedId ?? parsed.linkedId)?.toUpperCase();
      const linkedEntry = linkedId ? entryMap.get(linkedId) : undefined;

      const webPath = '/' + path.relative(PUBLIC_DIR, file.absPath).split(path.sep).join('/');
      const cfg = ERA_CONFIG[eraKey];

      scenes.push({
        id: makeSceneId(eraKey, file.filename),
        filename: file.filename,
        title: fnameMeta.title ?? idMeta.title ?? parsed.title,
        era: eraKey,
        eraLabel: cfg.label,
        theme: cfg.theme,
        ...(fnameMeta.volume ?? idMeta.volume ? { volume: fnameMeta.volume ?? idMeta.volume } : {}),
        ...(fnameMeta.chapter ?? idMeta.chapter ? { chapter: fnameMeta.chapter ?? idMeta.chapter } : {}),
        chapterOrder: fnameMeta.chapterOrder ?? idMeta.chapterOrder ?? 99999,
        imagePath: webPath,
        status: 'available',
        caption:
          fnameMeta.caption ??
          idMeta.caption ??
          (linkedEntry ? linkedEntry.summary : `${cfg.label}精選電影概念場景。`),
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
        spoilerTier: fnameMeta.spoilerTier ?? idMeta.spoilerTier ?? 'safe',
      });

      seenFilenames.add(file.filename.toLowerCase());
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
    if (seenFilenames.has(file.filename.toLowerCase())) continue;
    const parsed = parseSceneFilename(file.filename);
    const linkedId = parsed.linkedId;
    const linkedEntry = linkedId ? entryMap.get(linkedId) : undefined;

    let eraKey = 'main';
    if (linkedId && PREQUEL_LINKED_IDS.has(linkedId)) {
      eraKey = 'prequel';
    } else if (linkedEntry?.era?.length) {
      const hasPre = linkedEntry.era.some((e) => e.includes('前傳') || e.includes('太玄'));
      const hasMain = linkedEntry.era.some((e) => e.includes('正傳'));
      if (hasPre && !hasMain) eraKey = 'prequel';
    }

    if (linkedId && seenLinkedByEra.has(`${eraKey}::${linkedId}`)) continue;

    const fnameMeta = meta.byFilename?.[file.filename] ?? {};
    const idMeta = linkedId ? (meta.byLinkedId?.[linkedId] ?? {}) : {};
    const cfg = ERA_CONFIG[eraKey];
    const webPath = '/' + path.relative(PUBLIC_DIR, file.absPath).split(path.sep).join('/');

    scenes.push({
      id: makeSceneId(eraKey, file.filename),
      filename: file.filename,
      title: fnameMeta.title ?? idMeta.title ?? parsed.title,
      era: eraKey,
      eraLabel: cfg.label,
      theme: cfg.theme,
      ...(fnameMeta.volume ?? idMeta.volume
        ? { volume: fnameMeta.volume ?? idMeta.volume }
        : linkedEntry?.category === 'chronicle'
          ? { volume: '三千年編年史' }
          : { volume: eraKey === 'prequel' ? '前傳設定圖志' : '正傳設定圖志' }),
      ...(fnameMeta.chapter ?? idMeta.chapter ? { chapter: fnameMeta.chapter ?? idMeta.chapter } : {}),
      chapterOrder: fnameMeta.chapterOrder ?? idMeta.chapterOrder ?? (linkedId?.startsWith('ERA_') ? 500 : 8000),
      imagePath: webPath,
      status: 'available',
      caption:
        fnameMeta.caption ??
        idMeta.caption ??
        (linkedEntry ? linkedEntry.summary : `${cfg.label}官方概念場景圖。`),
      ...(linkedEntry
        ? {
            linkedId: linkedEntry.id,
            linkedEntryName: linkedEntry.name,
            linkedCategory: linkedEntry.category,
          }
        : {}),
      sourceDir: file.sourceDir,
      spoilerTier: fnameMeta.spoilerTier ?? idMeta.spoilerTier ?? 'safe',
    });

    seenFilenames.add(file.filename.toLowerCase());
    if (linkedId) seenLinkedByEra.add(`${eraKey}::${linkedId}`);
  }

  // 3. Append pending scenes ONLY if no matching PNG file exists on disk yet
  for (const pend of meta.pendingCatalog ?? []) {
    if (!pend.filename || seenFilenames.has(pend.filename.toLowerCase())) continue;
    const eraKey = pend.era && ERA_CONFIG[pend.era] ? pend.era : 'sequel_v2';
    const cfg = ERA_CONFIG[eraKey];
    const linkedEntry = pend.linkedId ? entryMap.get(pend.linkedId.toUpperCase()) : undefined;
    scenes.push({
      id: makeSceneId(eraKey, pend.filename),
      filename: pend.filename,
      title: pend.title ?? parseSceneFilename(pend.filename).title,
      era: eraKey,
      eraLabel: cfg.label,
      theme: cfg.theme,
      ...(pend.volume ? { volume: pend.volume } : {}),
      ...(pend.chapter ? { chapter: pend.chapter } : {}),
      chapterOrder: pend.chapterOrder ?? 99999,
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
      spoilerTier: pend.spoilerTier ?? 'safe',
    });
  }

  // 4. Deterministic Sort: Era -> chapterOrder -> filename
  scenes.sort((a, b) => {
    const eo = (ERA_CONFIG[a.era]?.order ?? 99) - (ERA_CONFIG[b.era]?.order ?? 99);
    if (eo !== 0) return eo;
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

  const manifest = {
    generatedAt: new Date().toISOString(),
    totalScenes: scenes.length,
    availableCount,
    pendingCount,
    countsByEra,
    scenes,
  };

  await writeFile(OUT_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('=== 場景畫廊索引建置完成 ===');
  console.log(
    `總場景：${scenes.length}（已入庫實圖：${availableCount}｜待繪製候選：${pendingCount}）`,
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
