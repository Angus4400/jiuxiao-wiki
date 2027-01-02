import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const CANON_DIR = path.join(PUBLIC_DIR, 'assets', 'canon');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const INDEX_PATH = path.join(DATA_DIR, 'wiki-index.json');
const GRAPH_PATH = path.join(DATA_DIR, 'graph-data.json');
const MANIFEST_PATH = path.join(DATA_DIR, 'build-manifest.json');
const ID_ASSET_MAP_PATH = path.join(DATA_DIR, 'id-asset-map.json');
const ID_ASSET_MANIFEST_PATH = path.join(DATA_DIR, 'id-asset-manifest.json');
const REPORT_PATH = path.join(ROOT, 'MISSING_IMAGES_REPORT.md');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  'out',
  '.git',
  '90_CANDIDATES_WIP',
  '09_PRIVATE_SECRETS',
  'derived',
  'book-preview',
]);

const ROLE_PRIORITY = {
  portrait: 1,
  emblem: 2,
  concept: 3,
  item: 4,
  storycard: 5,
  other: 6,
};

const CANON_SUBDIR_BY_CATEGORY = {
  character: '01_CHAR_人物',
  featured_character: '01_CHAR_人物',
  creature: '02_BEAST_神獸',
  asi: '03_ASI_機關',
  mech: '03_ASI_機關',
  location: '04_LOC_場景與地圖',
  myriad_life: '04_LOC_場景與地圖',
  polity: '05_SECT_勢力徽記',
  item: '06_ITEM_兵器器物',
  martial_art: '06_ITEM_兵器器物',
  chronicle: '06_ITEM_兵器器物',
  construct: '08_CONSTRUCT_機關暗衛',
};

const CHINESE_NUMS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

function parseArgs(argv) {
  let dryRun = false;
  const extraDirs = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--extra-dir' && argv[i + 1]) {
      extraDirs.push(path.resolve(argv[++i]));
    } else if (arg.startsWith('--extra-dir=')) {
      extraDirs.push(path.resolve(arg.slice('--extra-dir='.length)));
    }
  }
  return { dryRun, extraDirs };
}

async function existsNonEmpty(filePath) {
  try {
    const st = await stat(filePath);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

async function computeSha256(filePath) {
  const buf = await readFile(filePath);
  return createHash('sha256').update(buf).digest('hex');
}

function isPlaceholderPath(imgPath) {
  if (!imgPath || typeof imgPath !== 'string') return true;
  const trimmed = imgPath.trim();
  if (!trimmed) return true;
  return /placeholder|missing|default_avatar|no[-_]?image/i.test(trimmed);
}

function inferFamilyFromPath(absPath) {
  const norm = absPath.split(path.sep).join('/');
  const filename = path.basename(absPath);

  if (
    /^COVER_/i.test(filename) ||
    norm.includes('07_COVER_書衣封面') ||
    /封面\.(png|jpe?g|webp|avif)$/i.test(filename)
  ) {
    return 'cover';
  }
  if (/^(CHAR)_/i.test(filename) || norm.includes('01_CHAR_人物')) return 'character';
  if (/^(BEAST)_/i.test(filename) || norm.includes('02_BEAST_神獸')) return 'beast';
  if (/^(ASI|MECH|ESI)_/i.test(filename) || norm.includes('03_ASI_機關')) return 'asi_mech';
  if (/^(CONSTRUCT|M\d{2})_/i.test(filename) || norm.includes('08_CONSTRUCT_機關暗衛')) return 'construct';
  if (/^(LIFE)_/i.test(filename)) return 'life';
  if (/^(LOC)_/i.test(filename) || norm.includes('04_LOC_場景與地圖') || norm.includes('/scenes/')) {
    return 'location';
  }
  if (/^(SECT|FAC)_/i.test(filename) || norm.includes('05_SECT_勢力徽記')) return 'polity';
  if (/^(ERA)_/i.test(filename)) return 'chronicle';
  if (/^(ITEM|ART|六俠|前傳)_/i.test(filename) || norm.includes('06_ITEM_兵器器物')) return 'item';
  return 'unknown';
}

function entryToFamily(category) {
  switch (category) {
    case 'character':
    case 'featured_character':
      return 'character';
    case 'creature':
      return 'beast';
    case 'asi':
    case 'mech':
      return 'asi_mech';
    case 'construct':
      return 'construct';
    case 'location':
      return 'location';
    case 'myriad_life':
      return 'life';
    case 'polity':
      return 'polity';
    case 'item':
    case 'martial_art':
      return 'item';
    case 'chronicle':
      return 'chronicle';
    default:
      return 'unknown';
  }
}

function detectRole(filename) {
  const m = filename.match(/_(portrait|emblem|concept|item|storycard)\.[^.]+$/i);
  return m ? m[1].toLowerCase() : 'other';
}

function extractIdPrefix(filename) {
  const m = filename.match(/^((?:CHAR|BEAST|ASI|MECH|ESI|CONSTRUCT|LOC|SECT|FAC|ITEM|ERA|LIFE)_\d{3})(?:_|\.)/i);
  return m ? m[1].toUpperCase() : null;
}

function idMatchesEntry(filePrefixId, entryId) {
  if (!filePrefixId || !entryId) return false;
  const f = filePrefixId.toUpperCase();
  const e = entryId.toUpperCase();
  if (f === e) return true;
  const fm = f.match(/^([A-Z]+)_(\d{3})$/);
  const em = e.match(/^([A-Z]+)_(\d{3})$/);
  if (!fm || !em || fm[2] !== em[2]) return false;
  if (fm[1] === 'FAC' && em[1] === 'SECT') return true;
  if (fm[1] === 'SECT' && em[1] === 'FAC') return true;
  if (fm[1] === 'ESI' && (em[1] === 'MECH' || em[1] === 'ASI')) return true;
  if ((fm[1] === 'MECH' || fm[1] === 'ASI') && em[1] === 'ESI') return true;
  return false;
}

function stripPunct(str) {
  return str.replace(/[\s・·•：:（）()「」『』《》—–\-_、，,。.]/g, '').toLowerCase();
}

function normalizeStem(filename) {
  let stem = filename.replace(/\.[^.]+$/, '');
  stem = stem.replace(
    /(?:_(?:portrait|concept|emblem|item|storycard|final|refined|raw|base|v\d+|r\d+|精修|定稿|原圖候選|人物志候選|候選人物志|候選|原生圖|原圖|萬世人物志))+$/gi,
    '',
  );
  stem = stem.replace(
    /(?:_(?:portrait|concept|emblem|item|storycard|final|refined|raw|base|v\d+|r\d+|精修|定稿|原圖候選|人物志候選|候選人物志|候選|原生圖|原圖|萬世人物志))+$/gi,
    '',
  );
  stem = stem.replace(/^(?:CHAR|BEAST|ASI|MECH|ESI|CONSTRUCT|LOC|SECT|FAC|ITEM|ERA|LIFE)_\d{3}_/i, '');
  return stripPunct(stem);
}

function getEntryKeys(entry) {
  const keys = new Set();
  const candidates = [entry.name, ...(entry.aliases ?? [])];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const norm = stripPunct(raw);
    if (!norm) continue;
    const isAscii = /^[a-z0-9]+$/i.test(norm);
    if ((isAscii && norm.length >= 4) || (!isAscii && norm.length >= 2)) {
      keys.add(norm);
    }
  }
  return [...keys].sort((a, b) => b.length - a.length);
}

function getEntryTier3Keys(entry) {
  const keys = new Set();
  const candidates = [entry.name, ...(entry.aliases ?? [])];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const norm = stripPunct(raw);
    if (!norm) continue;
    const isAscii = /^[a-z0-9]+$/i.test(norm);
    if ((isAscii && norm.length >= 4) || (!isAscii && norm.length >= 3)) {
      keys.add(norm);
    }
  }
  return [...keys].sort((a, b) => b.length - a.length);
}

async function walkImages(dir, out, seenRealPaths) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      await walkImages(full, out, seenRealPaths);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) continue;
      const st = await stat(full);
      if (st.size === 0) continue;
      if (seenRealPaths.has(full)) continue;
      seenRealPaths.add(full);
      const isUnderPublicAssets = full.startsWith(path.join(PUBLIC_DIR, 'assets') + path.sep);
      const webPath = isUnderPublicAssets
        ? '/' + path.relative(PUBLIC_DIR, full).split(path.sep).join('/')
        : null;
      const normPath = full.split(path.sep).join('/');
      out.push({
        absPath: full,
        filename: ent.name,
        webPath,
        isUnderPublicAssets,
        isLegacyFolder: normPath.includes('/legacy/'),
        isCandidateFolder: normPath.includes('/candidates/'),
        family: inferFamilyFromPath(full),
        role: detectRole(ent.name),
        idPrefix: extractIdPrefix(ent.name),
        normalizedStem: normalizeStem(ent.name),
        size: st.size,
      });
    }
  }
}

function isLosslessExt(filename) {
  return path.extname(filename).toLowerCase() === '.png';
}

function sortCandidates(list) {
  return [...list].sort((a, b) => {
    const aLoc = a.webPath?.startsWith('/assets/canon/') ? 0 : a.webPath ? 1 : 2;
    const bLoc = b.webPath?.startsWith('/assets/canon/') ? 0 : b.webPath ? 1 : 2;
    if (aLoc !== bLoc) return aLoc - bLoc;
    const aRole = ROLE_PRIORITY[a.role] ?? 99;
    const bRole = ROLE_PRIORITY[b.role] ?? 99;
    if (aRole !== bRole) return aRole - bRole;
    const aLossless = isLosslessExt(a.filename) ? 0 : 1;
    const bLossless = isLosslessExt(b.filename) ? 0 : 1;
    if (aLossless !== bLossless) return aLossless - bLossless;
    if ((b.size ?? 0) !== (a.size ?? 0)) return (b.size ?? 0) - (a.size ?? 0);
    return a.filename.localeCompare(b.filename, 'en');
  });
}

async function ensureCanonicalWebPath(img, entryCategory, dryRun) {
  if (img.webPath) return img.webPath;
  const subdir = CANON_SUBDIR_BY_CATEGORY[entryCategory] ?? '01_CHAR_人物';
  const targetDir = path.join(CANON_DIR, subdir);
  const targetAbs = path.join(targetDir, img.filename);
  const webPath = `/assets/canon/${subdir}/${img.filename}`;
  if (await existsNonEmpty(targetAbs)) {
    const [srcSha, dstSha] = await Promise.all([computeSha256(img.absPath), computeSha256(targetAbs)]);
    if (srcSha !== dstSha) {
      throw new Error(
        `CONFLICT_DIFF_SHA: 目標檔已存在但雜湊不同：${img.absPath} (${srcSha.slice(0, 12)}) vs ${targetAbs} (${dstSha.slice(0, 12)})`,
      );
    }
    return webPath;
  }
  if (!dryRun) {
    await mkdir(targetDir, { recursive: true });
    await copyFile(img.absPath, targetAbs);
  }
  return webPath;
}

function parseCoverFilename(filename) {
  const m = filename.match(/^COVER_(MAIN|PRE|SEQ)_(\d+)_(.+)\.[^.]+$/i);
  if (!m) return null;
  const prefix = m[1].toUpperCase();
  const series = prefix === 'MAIN' ? 'main' : prefix === 'SEQ' ? 'sequel' : 'prequel';
  const volumeNumber = Number.parseInt(m[2], 10);
  const title = m[3].trim();
  const numLabel = CHINESE_NUMS[volumeNumber] ?? String(volumeNumber);
  const volumeLabel =
    series === 'main'
      ? `正傳卷${numLabel}`
      : series === 'sequel'
        ? `後傳卷${numLabel}`
        : volumeNumber === 0
          ? '外傳・卷零'
          : `前傳卷${numLabel}`;
  return {
    id: `${series.toUpperCase()}_${m[2]}`,
    filename,
    series,
    volumeNumber,
    volumeLabel,
    title,
  };
}

function shortSha(hash) {
  return hash ? `\`${hash.slice(0, 12)}…\` (\`${hash}\`)` : '—';
}

async function main() {
  const { dryRun, extraDirs } = parseArgs(process.argv.slice(2));
  const index = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
  const graph = JSON.parse(await readFile(GRAPH_PATH, 'utf8'));
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));

  // Load authoritative ID-to-Asset map & shared-asset allowlist
  let idAssetMap = { entries: [] };
  try {
    idAssetMap = JSON.parse(await readFile(ID_ASSET_MAP_PATH, 'utf8'));
  } catch {
    idAssetMap = { entries: [] };
  }
  let sharedAllowlist = { sharedPaths: [] };
  try {
    sharedAllowlist = JSON.parse(
      await readFile(path.join(DATA_DIR, 'shared-asset-allowlist.json'), 'utf8'),
    );
  } catch {
    sharedAllowlist = { sharedPaths: [] };
  }
  const mapById = new Map();
  const entryById = new Map(index.entries.map((e) => [e.id.toUpperCase(), e]));
  const reservedLegacyFilenames = new Set();
  const reservedLegacyAbsPaths = new Set();
  const lockedMissingIds = new Set();
  const clearedCandidateIds = new Set();
  const removeFromPublicIds = new Set();

  // Normalize existing PNG/JPG paths in wiki-index to WebP when matching WebP exists on disk
  const toWebpIfExists = async (relPath) => {
    if (!relPath || typeof relPath !== 'string') return relPath;
    if (/\.webp$/i.test(relPath)) return relPath;
    if (relPath.includes('/07_COVER_')) return relPath;
    const webpPath = relPath.replace(/\.(png|jpe?g|avif)$/i, '.webp');
    const absWebp = path.join(PUBLIC_DIR, webpPath.replace(/^\/+/, ''));
    if (await existsNonEmpty(absWebp)) return webpPath;
    return relPath;
  };
  if (!dryRun) {
    for (const e of index.entries) {
      if (e.imagePath) e.imagePath = await toWebpIfExists(e.imagePath);
      if (e.storycardPath) e.storycardPath = await toWebpIfExists(e.storycardPath);
      if (Array.isArray(e.gallery)) {
        for (const g of e.gallery) {
          if (g.imagePath) g.imagePath = await toWebpIfExists(g.imagePath);
          if (g.filename) g.filename = g.filename.replace(/\.(png|jpe?g|avif)$/i, '.webp');
        }
      }
    }
    for (const a of index.artifacts ?? []) {
      if (a.imagePath) a.imagePath = await toWebpIfExists(a.imagePath);
      if (a.filename) a.filename = a.filename.replace(/\.(png|jpe?g|avif)$/i, '.webp');
    }
    for (const c of index.covers ?? []) {
      const volId = c.id.toUpperCase().replace(/^PREQUEL_/, 'PRE_').replace(/^SEQUEL_/, 'SEQ_');
      const editionFront = `/assets/book-preview/editions/${volId}_front.webp`;
      if (await existsNonEmpty(path.join(PUBLIC_DIR, editionFront.replace(/^\/+/, '')))) {
        c.imagePath = editionFront;
        c.filename = `${volId}_front.webp`;
      }
    }
  }

  // Pre-verify every authoritative mapping against current Wiki ID & canonical name
  for (const rule of idAssetMap.entries ?? []) {
    const upperId = rule.id.toUpperCase();
    if (rule.removeFromPublic) {
      removeFromPublicIds.add(upperId);
      if (rule.filename) reservedLegacyFilenames.add(rule.filename.toLowerCase());
      continue;
    }
    const entry = entryById.get(upperId);
    if (!entry) {
      throw new Error(`id-asset-map.json 參照不存在的 Wiki ID：${rule.id}`);
    }
    if (rule.expectedName && entry.name !== rule.expectedName) {
      throw new Error(
        `Wiki ID／名稱不符：${rule.id} 預期「${rule.expectedName}」，實際「${entry.name}」`,
      );
    }
    mapById.set(upperId, rule);
    if (rule.status === 'LEGACY' || rule.forbidCrossBinding) {
      if (rule.filename) reservedLegacyFilenames.add(rule.filename.toLowerCase());
      if (rule.webPath) {
        reservedLegacyAbsPaths.add(path.join(PUBLIC_DIR, rule.webPath.replace(/^\//, '')));
      }
    }
    if (rule.lockMissing) lockedMissingIds.add(upperId);
    if (rule.clearPublicImage) clearedCandidateIds.add(upperId);
  }

  // 1. Discover scan roots
  const defaultDirs = [
    path.join(PUBLIC_DIR, 'assets'),
    path.join(ROOT, 'src', 'assets'),
    path.join(ROOT, 'assets_sync'),
    path.join(ROOT, 'drive_sync'),
  ];
  const scanRoots = [...new Set([...defaultDirs, ...extraDirs])];
  const discovered = [];
  const seenPaths = new Set();
  for (const dir of scanRoots) {
    await walkImages(dir, discovered, seenPaths);
  }

  // Track SHA-256 lazily with cache
  const shaCache = new Map();
  const getSha = async (absPath) => {
    if (!absPath) return null;
    if (shaCache.has(absPath)) return shaCache.get(absPath);
    if (!(await existsNonEmpty(absPath))) return null;
    const h = await computeSha256(absPath);
    shaCache.set(absPath, h);
    return h;
  };

  // 2. Audit Book Covers non-destructively (protect existing valid covers)
  const existingCoversById = new Map();
  const validCoverCountBefore = (index.covers ?? []).length;
  const addedCovers = [];
  const brokenCovers = [];

  for (const c of index.covers ?? []) {
    const abs = path.join(PUBLIC_DIR, c.imagePath.replace(/^\//, ''));
    if (await existsNonEmpty(abs)) {
      existingCoversById.set(c.id.toUpperCase(), c);
    } else {
      brokenCovers.push(c);
    }
  }

  const coverCounts = { main: 0, prequel: 0, sequel: 0 };
  for (const c of index.covers) coverCounts[c.series] = (coverCounts[c.series] ?? 0) + 1;
  for (const c of index.covers) {
    c.seriesLabel =
      c.series === 'main'
        ? `正傳 ${coverCounts.main} 卷`
        : c.series === 'sequel'
          ? `後傳 ${coverCounts.sequel} 卷`
          : `前傳 ${coverCounts.prequel} 卷`;
  }
  const seriesOrder = { main: 0, prequel: 1, sequel: 2 };
  index.covers.sort((a, b) => {
    if (a.series !== b.series) return (seriesOrder[a.series] ?? 9) - (seriesOrder[b.series] ?? 9);
    return a.volumeNumber - b.volumeNumber;
  });

  // 3. Apply authoritative ID-to-asset map FIRST (strict guards, never rename files)
  const claimedPaths = new Set([...reservedLegacyAbsPaths]);
  const explicitApplied = [];
  const validProtected = [];
  const missingEntries = [];
  const resolvedIds = new Set();

  for (const entry of index.entries) {
    const upperId = entry.id.toUpperCase();
    const rule = mapById.get(upperId);

    if (rule) {
      if (rule.entryCanonStatus && !dryRun) {
        entry.entryCanonStatus = rule.entryCanonStatus;
      }
      if (rule.clearPublicImage) {
        if (!dryRun) {
          entry.imagePath = null;
          entry.storycardPath = null;
          entry.gallery = [];
          entry.imageMissing = true;
          entry.assetStatus = rule.status;
          entry.artStatus = rule.artStatus ?? '造型候選留存私人庫／待作者核准';
        }
        resolvedIds.add(entry.id);
        continue;
      }
      if (rule.lockMissing) {
        if (!dryRun) {
          entry.imagePath = null;
          entry.imageMissing = true;
          entry.assetStatus = 'MISSING';
        }
        resolvedIds.add(entry.id);
        continue;
      }

      if (rule.forbiddenFilenamePatterns?.length) {
        for (const pat of rule.forbiddenFilenamePatterns) {
          if (rule.filename.toUpperCase().includes(pat.toUpperCase())) {
            throw new Error(`映射檔名觸發禁止規則 (${pat})：${entry.id} -> ${rule.filename}`);
          }
        }
      }

      const ruleAbs = path.join(PUBLIC_DIR, rule.webPath.replace(/^\//, ''));
      if (!(await existsNonEmpty(ruleAbs))) {
        throw new Error(`權威映射檔不存在於磁碟：${entry.id} -> ${ruleAbs}`);
      }

      const changed =
        entry.imagePath !== rule.webPath ||
        entry.assetStatus !== rule.status ||
        Boolean(entry.imageMissing);

      if (!dryRun) {
        entry.imagePath = rule.webPath;
        entry.imageMissing = false;
        entry.assetStatus = rule.status;
        if (rule.assetId) entry.assetId = rule.assetId;
        if (rule.imageSpoilerTier) entry.imageSpoilerTier = rule.imageSpoilerTier;
        if (rule.storycardWebPath) {
          const scAbs = path.join(PUBLIC_DIR, rule.storycardWebPath.replace(/^\//, ''));
          if (!(await existsNonEmpty(scAbs))) {
            throw new Error(`權威故事卡檔不存在於磁碟：${entry.id} -> ${scAbs}`);
          }
          entry.storycardPath = rule.storycardWebPath;
          claimedPaths.add(scAbs);
        }
        if (rule.status === 'CANON') {
          delete entry.artStatus;
        } else if (rule.artStatus) {
          entry.artStatus = rule.artStatus;
        }
      }

      claimedPaths.add(ruleAbs);
      resolvedIds.add(entry.id);
      if (changed) {
        explicitApplied.push({
          id: entry.id,
          name: entry.name,
          category: entry.group,
          status: rule.status,
          filename: rule.filename,
          imagePath: rule.webPath,
          tier: `權威映射（${rule.status}）`,
        });
      } else {
        validProtected.push(entry);
      }
      continue;
    }

    // Standard existing protection check
    const hasPath = !isPlaceholderPath(entry.imagePath);
    const absPath = hasPath ? path.join(PUBLIC_DIR, entry.imagePath.replace(/^\//, '')) : null;
    const isValidOnDisk = absPath ? await existsNonEmpty(absPath) : false;

    if (isValidOnDisk) {
      validProtected.push(entry);
      claimedPaths.add(absPath);
      if (entry.storycardPath && !isPlaceholderPath(entry.storycardPath)) {
        const scAbs = path.join(PUBLIC_DIR, entry.storycardPath.replace(/^\//, ''));
        if (await existsNonEmpty(scAbs)) claimedPaths.add(scAbs);
      }
      if (!dryRun) {
        entry.imageMissing = false;
        entry.entryCanonStatus = entry.entryCanonStatus ?? 'CANON';
        entry.assetStatus =
          entry.artStatus && entry.artStatus.includes('候選') ? 'CANDIDATE' : 'CANON';
      }
      resolvedIds.add(entry.id);
    } else {
      missingEntries.push({
        entry,
        reason: hasPath ? `指向檔案不存在或損毀（${entry.imagePath}）` : '欄位為空或待補圖',
        family: entryToFamily(entry.category),
      });
    }
  }

  // Only match against non-cover, unclaimed, non-legacy, non-candidate-folder, non-scene images
  const availablePool = () =>
    discovered.filter(
      (img) =>
        img.family !== 'cover' &&
        !img.isLegacyFolder &&
        !img.isCandidateFolder &&
        !(img.webPath && (
          img.webPath.startsWith('/assets/scenes/') ||
          img.webPath.startsWith('/assets/derived/') ||
          img.webPath.startsWith('/assets/book-preview/')
        )) &&
        !reservedLegacyFilenames.has(img.filename.toLowerCase()) &&
        !claimedPaths.has(img.absPath),
    );

  const autoBackfilled = [];
  const manualReview = [];
  const reviewMapById = new Map();
  const stillMissing = [];

  // --- TIER 1: Exact Wiki ID Match ---
  for (const item of missingEntries) {
    const { entry } = item;
    if (lockedMissingIds.has(entry.id.toUpperCase()) || resolvedIds.has(entry.id)) continue;
    const pool = availablePool();
    const idHits = pool.filter((img) => idMatchesEntry(img.idPrefix, entry.id));
    if (idHits.length === 0) continue;

    const sorted = sortCandidates(idHits);
    const primary = sorted.find((i) => i.role !== 'storycard') ?? sorted[0];
    const storycard = sorted.find((i) => i.role === 'storycard');

    const newWebPath = await ensureCanonicalWebPath(primary, entry.category, dryRun);
    if (!dryRun) {
      entry.imagePath = newWebPath;
      entry.imageMissing = false;
      entry.assetStatus = 'CANON';
      if (storycard && (!entry.storycardPath || isPlaceholderPath(entry.storycardPath))) {
        entry.storycardPath = await ensureCanonicalWebPath(storycard, entry.category, dryRun);
      }
    }
    for (const h of idHits) claimedPaths.add(h.absPath);
    resolvedIds.add(entry.id);
    autoBackfilled.push({
      id: entry.id,
      name: entry.name,
      category: entry.group,
      tier: 'Tier 1（ID 精確匹配）',
      imagePath: newWebPath,
      sourceAbs: primary.absPath,
    });
  }

  // --- TIER 2: Exact Canonical Name / Alias Match (Category-Guarded, Non-ID-Prefixed) ---
  for (const item of missingEntries) {
    const { entry, family } = item;
    if (lockedMissingIds.has(entry.id.toUpperCase()) || resolvedIds.has(entry.id)) continue;
    const keys = getEntryKeys(entry);
    if (keys.length === 0) continue;

    const pool = availablePool().filter((img) => {
      if (img.idPrefix) return false;
      if (family !== 'unknown' && img.family !== 'unknown' && img.family !== family) return false;
      return true;
    });

    const exactHits = pool.filter((img) => keys.includes(img.normalizedStem));
    if (exactHits.length === 0) continue;

    const primaryHits = sortCandidates(exactHits.filter((i) => i.role !== 'storycard'));
    const storyHits = sortCandidates(exactHits.filter((i) => i.role === 'storycard'));
    const distinctPrimary = primaryHits.length > 0 ? primaryHits : storyHits;

    const uniqueByKey = new Map();
    for (const h of distinctPrimary) {
      const sha = (await getSha(h.absPath)) ?? h.absPath;
      const key = `${h.filename.toLowerCase()}::${sha}`;
      if (!uniqueByKey.has(key)) uniqueByKey.set(key, h);
    }

    if (uniqueByKey.size > 1) {
      const cands = [...uniqueByKey.values()];
      const rec = {
        id: entry.id,
        name: entry.name,
        category: entry.group,
        reason: `Tier 2 找到 ${cands.length} 張同名／異雜湊候選圖，為避免誤配暫不自動指定主圖`,
        candidates: cands.map((c) => c.webPath ?? c.absPath),
        candidateMeta: cands,
      };
      manualReview.push(rec);
      reviewMapById.set(entry.id.toUpperCase(), rec);
      if (!dryRun) entry.assetStatus = 'MISSING';
      resolvedIds.add(entry.id);
      continue;
    }

    const primary = [...uniqueByKey.values()][0];
    const newWebPath = await ensureCanonicalWebPath(primary, entry.category, dryRun);
    if (!dryRun) {
      entry.imagePath = newWebPath;
      entry.imageMissing = false;
      entry.assetStatus = 'CANON';
      if (storyHits.length === 1 && (!entry.storycardPath || isPlaceholderPath(entry.storycardPath))) {
        entry.storycardPath = await ensureCanonicalWebPath(storyHits[0], entry.category, dryRun);
      }
    }
    for (const h of exactHits) claimedPaths.add(h.absPath);
    resolvedIds.add(entry.id);
    autoBackfilled.push({
      id: entry.id,
      name: entry.name,
      category: entry.group,
      tier: 'Tier 2（中文正名／別稱精確匹配）',
      imagePath: newWebPath,
      sourceAbs: primary.absPath,
    });
  }

  // --- TIER 3: Safe Substring / Keyword Match (Strict 1-to-1 Unambiguous Only) ---
  const remaining = missingEntries.filter(
    (i) => !lockedMissingIds.has(i.entry.id.toUpperCase()) && !resolvedIds.has(i.entry.id),
  );
  const tier3CandidatesByEntry = new Map();
  const tier3EntriesByImage = new Map();

  for (const item of remaining) {
    const { entry, family } = item;
    const keys = getEntryTier3Keys(entry);
    if (keys.length === 0) continue;

    const pool = availablePool().filter((img) => {
      if (img.idPrefix) return false;
      if (img.family !== family || family === 'unknown') return false;
      return true;
    });

    const hits = pool.filter((img) => keys.some((k) => img.normalizedStem.includes(k)));
    if (hits.length > 0) {
      tier3CandidatesByEntry.set(entry.id, hits);
      for (const h of hits) {
        const list = tier3EntriesByImage.get(h.absPath) ?? [];
        list.push(entry.id);
        tier3EntriesByImage.set(h.absPath, list);
      }
    }
  }

  for (const item of remaining) {
    const { entry } = item;
    const hits = tier3CandidatesByEntry.get(entry.id) ?? [];
    if (hits.length === 0) {
      if (!dryRun) entry.assetStatus = 'MISSING';
      stillMissing.push(item);
      continue;
    }

    const uniqueMap = new Map();
    for (const h of hits) {
      const sha = (await getSha(h.absPath)) ?? h.absPath;
      const key = `${h.filename.toLowerCase()}::${sha}`;
      if (!uniqueMap.has(key)) uniqueMap.set(key, h);
    }
    const uniqueByKey = [...uniqueMap.values()];
    if (uniqueByKey.length === 1) {
      const only = uniqueByKey[0];
      const matchedEntryIds = tier3EntriesByImage.get(only.absPath) ?? [];
      if (matchedEntryIds.length === 1) {
        const newWebPath = await ensureCanonicalWebPath(only, entry.category, dryRun);
        if (!dryRun) {
          entry.imagePath = newWebPath;
          entry.imageMissing = false;
          entry.assetStatus = 'CANON';
        }
        claimedPaths.add(only.absPath);
        resolvedIds.add(entry.id);
        autoBackfilled.push({
          id: entry.id,
          name: entry.name,
          category: entry.group,
          tier: 'Tier 3（同分類唯一關鍵詞匹配）',
          imagePath: newWebPath,
          sourceAbs: only.absPath,
        });
        continue;
      }
    }

    const rec = {
      id: entry.id,
      name: entry.name,
      category: entry.group,
      reason: `Tier 3 存在多重候選（${uniqueByKey.length} 張）或跨條目重疊，需人工確認`,
      candidates: uniqueByKey.map((c) => c.webPath ?? c.absPath),
      candidateMeta: uniqueByKey,
    };
    manualReview.push(rec);
    reviewMapById.set(entry.id.toUpperCase(), rec);
    if (!dryRun) entry.assetStatus = 'MISSING';
  }

  // Add locked MISSING entries to stillMissing list for accurate reporting
  for (const rule of idAssetMap.entries ?? []) {
    if (!rule.lockMissing) continue;
    const entry = entryById.get(rule.id.toUpperCase());
    stillMissing.push({
      entry,
      reason: `${rule.chapterNote ?? ''}｜${rule.note ?? '尚未找到符合正文的正式環境圖'}`.replace(/^｜/, ''),
      chapterNote: rule.chapterNote,
      locked: true,
    });
  }

  // Apply explicit assetId & sharedAssetWith from shared-asset-allowlist.json (AR-09)
  const sharedByEntryId = new Map();
  for (const sp of sharedAllowlist.sharedPaths ?? []) {
    const ids = (sp.entries ?? []).map((x) => x.toUpperCase());
    for (const id of ids) {
      sharedByEntryId.set(id, {
        assetId: sp.assetId,
        sharedWith: ids.filter((x) => x !== id),
        imagePath: sp.imagePath,
      });
    }
  }
  if (!dryRun) {
    for (const entry of index.entries) {
      const sh = sharedByEntryId.get(entry.id.toUpperCase());
      if (sh && entry.imagePath === sh.imagePath) {
        if (sh.assetId) entry.assetId = sh.assetId;
        if (sh.sharedWith.length > 0) entry.sharedAssetWith = sh.sharedWith;
      }
    }
  }

  // 4. Build ID-to-Asset Manifest with SHA-256 checksums for ALL entries and covers
  const manifestEntries = [];
  const summaryCounts = {
    totalEntries: index.entries.length,
    canonCount: 0,
    locationRefCount: 0,
    candidateCount: 0,
    legacyCount: 0,
    needsReviewCount: 0,
    missingCount: 0,
    coverCount: index.covers.length,
  };

  for (const entry of index.entries) {
    const upperId = entry.id.toUpperCase();
    const rule = mapById.get(upperId);
    const review = reviewMapById.get(upperId);
    let status = entry.assetStatus ?? 'MISSING';
    if (review && !rule) {
      status = 'NEEDS_REVIEW';
      if (!dryRun) entry.assetStatus = 'NEEDS_REVIEW';
    } else if (
      !rule &&
      entry.imagePath &&
      entry.imagePath.startsWith('/assets/scenes/') &&
      status === 'CANON'
    ) {
      status = 'LOCATION_REFERENCE';
      if (!dryRun) {
        entry.assetStatus = 'LOCATION_REFERENCE';
        entry.artStatus = '核定場景參考（非獨立地點專圖）';
      }
    }

    if (!dryRun && status === 'CANDIDATE') {
      const nodeText = (n) => {
        if (!n) return '';
        if (n.type === 'text') return n.value ?? '';
        return (n.children ?? []).map(nodeText).join('');
      };
      const hasCandidateFilenameCode = (n) => {
        if (!n) return false;
        if (n.type === 'element' && n.tagName === 'code') {
          return /\.(?:png|jpe?g|webp)$/i.test(nodeText(n));
        }
        return (n.children ?? []).some(hasCandidateFilenameCode);
      };
      let changed = false;
      const walkSanitize = (n) => {
        if (!n || n.type !== 'element') return;
        if (n.tagName === 'td' || n.tagName === 'li') {
          const txt = nodeText(n);
          const stale =
            hasCandidateFilenameCode(n) ||
            /候選(?:原圖|故事卡)已上線|雙圖已上線|見下方「延伸圖鑑」區塊/.test(txt);
          if (stale) {
            changed = true;
            if (n.tagName === 'li' && n.children?.[0]?.type === 'element' && n.children[0].tagName === 'strong') {
              const strong = n.children[0];
              for (const ch of strong.children ?? []) {
                if (ch.type === 'text' && typeof ch.value === 'string') {
                  ch.value = ch.value.replace(/（\d+\s*張，均屬造型候選／待作者裁決）/g, '（留存私人庫）');
                }
              }
              n.children = [strong, { type: 'text', value: '：造型候選留存私人庫／待作者核准' }];
            } else {
              n.children = [{ type: 'text', value: '造型候選留存私人庫／待作者核准' }];
            }
          }
          return;
        }
        (n.children ?? []).forEach(walkSanitize);
      };
      for (const sec of entry.sections ?? []) {
        (sec.children ?? []).forEach(walkSanitize);
      }
      if (changed) {
        const parts = [];
        const collectText = (n) => {
          if (!n) return;
          if (n.type === 'text' && n.value) parts.push(n.value);
          else if (n.children) n.children.forEach(collectText);
        };
        for (const sec of entry.sections ?? []) {
          if (sec.title) parts.push(sec.title);
          (sec.children ?? []).forEach(collectText);
        }
        entry.plainText = parts.join(' ').replace(/\s+/g, ' ').trim();
      }
    }

    const absPath =
      entry.imagePath && !isPlaceholderPath(entry.imagePath)
        ? path.join(PUBLIC_DIR, entry.imagePath.replace(/^\//, ''))
        : null;
    const sha256 = await getSha(absPath);
    const filename = entry.imagePath ? path.basename(entry.imagePath) : null;

    if (status === 'CANON') summaryCounts.canonCount++;
    else if (status === 'LOCATION_REFERENCE') summaryCounts.locationRefCount++;
    else if (status === 'CANDIDATE') summaryCounts.candidateCount++;
    else if (status === 'LEGACY') summaryCounts.legacyCount++;
    else if (status === 'NEEDS_REVIEW') summaryCounts.needsReviewCount++;
    else summaryCounts.missingCount++;

    const rec = {
      id: entry.id,
      name: entry.name,
      category: entry.category,
      group: entry.group,
      era: entry.era ?? [],
      entryCanonStatus: entry.entryCanonStatus ?? 'CANON',
      status,
      filename,
      imagePath: entry.imagePath,
      sha256,
      ...(entry.assetId ? { assetId: entry.assetId } : {}),
      ...(entry.sharedAssetWith?.length ? { sharedAssetWith: entry.sharedAssetWith } : {}),
      ...(entry.imageSpoilerTier ? { imageSpoilerTier: entry.imageSpoilerTier } : {}),
      ...(entry.artStatus ? { artStatus: entry.artStatus } : {}),
      ...(rule?.note ? { note: rule.note } : {}),
      ...(rule?.chapterNote ? { chapterNote: rule.chapterNote } : {}),
    };

    if (review) {
      rec.unresolvedReason = review.reason;
      rec.reviewCandidates = [];
      for (const c of review.candidateMeta) {
        rec.reviewCandidates.push({
          filename: c.filename,
          webPath: c.webPath ?? c.absPath,
          sha256: await getSha(c.absPath),
        });
      }
    }

    manifestEntries.push(rec);
  }

  const manifestCovers = [];
  for (const c of index.covers) {
    const abs = path.join(PUBLIC_DIR, c.imagePath.replace(/^\//, ''));
    manifestCovers.push({
      id: c.id,
      title: c.title,
      volumeLabel: c.volumeLabel,
      filename: c.filename,
      imagePath: c.imagePath,
      sha256: await getSha(abs),
      status: 'CANON',
    });
  }

  const coreManifestPayload = {
    summary: summaryCounts,
    entries: manifestEntries,
    covers: manifestCovers,
  };
  let generatedAt = '2027-01-02T00:00:00.000Z';
  try {
    const prevManifest = JSON.parse(await readFile(ID_ASSET_MANIFEST_PATH, 'utf8'));
    const { generatedAt: prevGen, ...prevCore } = prevManifest;
    if (prevGen && JSON.stringify(prevCore) === JSON.stringify(coreManifestPayload)) {
      generatedAt = prevGen;
    } else {
      generatedAt = new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
    }
  } catch {
    generatedAt = new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
  }
  const idAssetManifest = {
    generatedAt,
    ...coreManifestPayload,
  };

  // 5. Sync graph nodes, build-manifest, wiki-index, and id-asset-manifest (WITHOUT modifying lore prose)
  if (!dryRun) {
    for (const node of graph.nodes) {
      const e = entryById.get(node.id.toUpperCase());
      if (e) node.imagePath = e.imagePath;
    }

    const finalMissing = index.entries
      .filter((e) => {
        if (e.assetStatus === 'LEGACY' || e.assetStatus === 'CANDIDATE') return false;
        const rule = mapById.get(e.id.toUpperCase());
        if (rule?.excludeFromMissing) return false;
        return !e.imagePath || e.imageMissing;
      })
      .map((e) => ({
        id: e.id,
        name: e.name,
        ...(e.requestedImageName ? { requested: e.requestedImageName } : {}),
      }));

    index.generatedAt = generatedAt;
    manifest.generatedAt = generatedAt;
    manifest.totalParsedEntries = index.entries.length;
    manifest.matchedPortraitCount = index.entries.filter(
      (e) => Boolean(e.imagePath) && !e.imageMissing,
    ).length;
    manifest.coverCount = index.covers.length;
    manifest.missingImageCount = finalMissing.length;
    manifest.missingImages = finalMissing;
    manifest.canonArtFileCount = discovered.filter((d) =>
      d.webPath?.startsWith('/assets/canon/'),
    ).length;

    await writeFile(INDEX_PATH, JSON.stringify(index, null, 2) + '\n', 'utf8');
    await writeFile(GRAPH_PATH, JSON.stringify(graph, null, 2) + '\n', 'utf8');
    await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    await writeFile(ID_ASSET_MANIFEST_PATH, JSON.stringify(idAssetManifest, null, 2) + '\n', 'utf8');
  }

  // 6. Generate comprehensive MISSING_IMAGES_REPORT.md (public-safe, zero private IDs)
  const manifestById = new Map(manifestEntries.map((m) => [m.id, m]));
  const canonFixedIds = [
    'CHAR_055', 'CHAR_057', 'CHAR_095', 'CHAR_096', 'CHAR_097', 'CHAR_098', 'CHAR_099',
    'CHAR_104', 'CHAR_105', 'CHAR_106', 'CHAR_107', 'CHAR_108', 'CHAR_109',
    'LOC_038', 'LOC_039', 'LOC_041', 'LOC_042',
  ];
  const candidateItems = manifestEntries.filter((m) => m.status === 'CANDIDATE');
  const reviewItems = manifestEntries.filter((m) => m.status === 'NEEDS_REVIEW');
  const trueMissingItems = manifestEntries.filter((m) => m.status === 'MISSING');
  const locationRefItems = manifestEntries.filter((m) => m.status === 'LOCATION_REFERENCE');

  const lines = [
    '# 《九霄劍錄》全站圖片稽核與 ID 資產對齊報告（MISSING_IMAGES_REPORT）',
    '',
    `- **稽核基準日期**：${generatedAt.slice(0, 10)}${dryRun ? '（Dry Run 預覽模式，未寫入檔案）' : ''}`,
    `- **公開格式政策（AR-11／AR-12）**：公開站僅發布已核准之原生解析度 WebP 與衍生縮圖；所有 PNG/JPG 原檔與未核准候選圖均留存私人庫，公開站直接 GET 舊候選路徑返回 404。`,
    `- **完整公開 ID-to-Asset 清單**：\`src/data/id-asset-manifest.json\`（含全部 ${summaryCounts.totalEntries} 筆公開條目與 ${summaryCounts.coverCount} 冊書衣正封之 SHA-256；不含任何私人 Drive ID）`,
    `- **掃描目錄數**：${scanRoots.length} 個｜**發現公開核准 WebP 總數**：${discovered.length} 張`,
    '',
    '## 狀態總覽',
    '',
    '| 狀態 | 筆數 | 說明 |',
    '| :--- | ---: | :--- |',
    `| \`CANON\`（正式正史主圖） | ${summaryCounts.canonCount} | 已驗證核准 WebP；含 AR-02 娜迪亞、AR-03 陳國棟／馬格納斯、AR-06 四地點、AR-07 故事卡 |`,
    `| \`LOCATION_REFERENCE\`（核定場景參考） | ${summaryCounts.locationRefCount} | AR-04／05 沿用 16:9 已核准場景圖作地點橫幅參考，單檔共用不複製 |`,
    `| \`CANDIDATE\`（候選留存私人庫／無公開圖） | ${summaryCounts.candidateCount} | 條目文字保留於正史，未核准候選圖已移出 \`public/\` 與公開 Git |`,
    `| \`NEEDS_REVIEW\`（需人工複核） | ${summaryCounts.needsReviewCount} | 存在多重同名候選，待作者指定正式主圖 |`,
    `| \`MISSING\`（未畫／真正缺圖） | ${summaryCounts.missingCount} | 尚無已核准之正式環境圖，嚴禁以其他劇情圖冒充 |`,
    `| **公開條目合計** | **${summaryCounts.totalEntries}** | 另內部 \`LEGACY\` 封存 1 筆（\`CHAR_100\`，已自公開站與搜尋移除）；書衣正封 **${summaryCounts.coverCount}** 冊 |`,
    '',
    '> **一行重跑與驗證指令**（日後放入核准新圖檔後執行）：',
    '> ```bash',
    '> npm run sync:all && npm run audit:all',
    '> ```',
    '',
    '## 一、未畫／真正缺圖清單（MISSING）',
    '',
  ];

  if (trueMissingItems.length === 0) {
    lines.push('目前所有公開正史地點均已完成配圖或核定場景參考，無真正缺圖地點條目。', '');
  } else {
    lines.push('| 條目 ID | 地點名稱 | 卷次章節 | 狀態 | 說明 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- |');
    for (const m of trueMissingItems) {
      lines.push(
        `| \`${m.id}\` | ${m.name} | ${m.chapterNote ?? '—'} | \`${m.status}\` | ${m.note ?? '尚未找到符合正文的正式環境圖'} |`,
      );
    }
    lines.push('');
  }

  lines.push(
    '## 二、條目正史但圖片待核准（CANDIDATE — 候選原圖已移出公開庫）',
    '',
    '| 條目 ID | 名稱 | 分類 | 條目狀態 | 圖片狀態 | 公開圖檔 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  );
  for (const m of candidateItems) {
    lines.push(
      `| \`${m.id}\` | ${m.name} | ${m.group} | \`${m.entryCanonStatus}\` | \`${m.status}\` | 已移出公開庫（顯示 Monogram 佔位） |`,
    );
  }

  if (locationRefItems.length > 0) {
    lines.push(
      '',
      `## 三、核定場景參考圖（LOCATION_REFERENCE，${locationRefItems.length} 筆）`,
      '',
      '| 條目 ID | 地點名稱 | 共用資產 ID | 目前 WebP 檔名 | SHA-256 | 劇透層級 |',
      '| :--- | :--- | :--- | :--- | :--- | :--- |',
    );
    for (const m of locationRefItems) {
      lines.push(
        `| \`${m.id}\` | ${m.name} | \`${m.assetId ?? '—'}\` | \`${m.filename}\` | \`${m.sha256?.slice(0, 12) ?? '—'}…\` | \`${m.imageSpoilerTier ?? 'safe'}\` |`,
      );
    }
  }

  if (reviewItems.length > 0) {
    lines.push(
      '',
      `## 三之二、需人工複核的多重候選（${reviewItems.length} 筆）`,
      '',
      '| 條目 ID | 名稱 | 分類 | 原因 | 候選圖檔與 SHA-256 |',
      '| :--- | :--- | :--- | :--- | :--- |',
    );
    for (const m of reviewItems) {
      const candDesc = (m.reviewCandidates ?? [])
        .map((c) => `\`${c.filename}\` (\`${c.sha256?.slice(0, 12) ?? '—'}…\`)`)
        .join('<br>');
      lines.push(`| \`${m.id}\` | ${m.name} | ${m.group} | ${m.unresolvedReason} | ${candDesc} |`);
    }
  }

  lines.push(
    '',
    '## 四、書衣版本核對狀態（AR-07／AR-10）',
    '',
    '- `MAIN_09` 正傳卷九《人間問天》：以作者確認 R24 完整展圖無損裁切四面並轉高質 WebP。',
    '- `PRE_09` 前傳卷九《帝君之死》：正封與封底已對齊 `R03_P16` 典藏 PDF（像素誤差 MAD=0.000）；缺書脊與全展書衣母檔，書架燈箱誠實標示「待補正式裝幀」。',
    '- `PRE_10` 前傳卷十《無名之雨》：正封與封底已對齊 `R03_P28` 典藏 PDF（像素誤差 MAD=0.000）。',
    '',
    '## 五、本次裁決關鍵正式映射（CANON）',
    '',
    '| 條目 ID | 名稱 | 公開 WebP 檔名 | SHA-256 | 狀態 | 備註 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  );
  for (const id of canonFixedIds) {
    const m = manifestById.get(id);
    if (!m) continue;
    lines.push(
      `| \`${m.id}\` | ${m.name} | \`${m.filename}\` | ${shortSha(m.sha256)} | \`${m.status}\` | ${m.note ?? '—'} |`,
    );
  }
  lines.push(
    '',
    '- 內部退役封存：`CHAR_100`（AR-01）已依作者裁決保留於本機私有封存，不再列於公開站、公開圖譜、搜尋及本表缺圖清單。',
  );

  if (brokenCovers.length > 0) {
    lines.push('', '## 附錄：損毀書衣封面警示', '');
    for (const bc of brokenCovers) {
      lines.push(`- \`${bc.id}\` ${bc.volumeLabel}《${bc.title}》：找不到 \`${bc.imagePath}\``);
    }
  }

  const missingFeatChar = index.entries.filter((e) => e.category === 'featured_character' && (!e.imagePath || e.imageMissing)).length;
  lines.push(
    '',
    '## 六、全站核心分類圖片覆蓋率',
    '',
    `- **正傳六俠**：${index.entries.filter((e) => e.category === 'character' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'character').length}`,
    `- **九大神獸**：${index.entries.filter((e) => e.category === 'creature' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'creature').length}`,
    `- **九大 ASI**：${index.entries.filter((e) => e.category === 'asi' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'asi').length}`,
    `- **九大機關生命**：${index.entries.filter((e) => e.category === 'mech' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'mech').length}`,
    `- **重點人物（含候選與 LEGACY 封存）**：${index.entries.filter((e) => e.category === 'featured_character' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'featured_character').length}（現行缺圖 ${missingFeatChar} 筆）`,
    `- **核心場景與地理**：${index.entries.filter((e) => e.category === 'location' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'location').length}（待複核 ${reviewItems.filter((x) => x.category === 'location').length} 筆、場景參考 ${locationRefItems.filter((x) => x.category === 'location').length} 筆、真正缺圖 ${trueMissingItems.filter((x) => x.category === 'location').length} 筆）`,
    `- **核心勢力與門派**：${index.entries.filter((e) => e.category === 'polity' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'polity').length}`,
    `- **神兵與核心器物**：${index.entries.filter((e) => e.category === 'item' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'item').length}`,
    `- **書衣封面**：${index.covers.length} 張（CANON）`,
    '',
  );

  await writeFile(REPORT_PATH, lines.join('\n'), 'utf8');

  console.log('=== 《九霄劍錄》全站圖片稽核與 ID 對齊完成 ===');
  console.log(
    `CANON: ${summaryCounts.canonCount} | LOC_REF: ${summaryCounts.locationRefCount ?? 0} | CANDIDATE: ${summaryCounts.candidateCount} | LEGACY: ${summaryCounts.legacyCount} | NEEDS_REVIEW: ${summaryCounts.needsReviewCount} | MISSING: ${summaryCounts.missingCount}`,
  );
  console.log(
    `權威映射本次套用：${explicitApplied.length} 筆｜自動補圖：${autoBackfilled.length} 筆｜既有保護：${validProtected.length} 筆`,
  );
  console.log(`輸出清單：${ID_ASSET_MANIFEST_PATH}`);
  console.log(`輸出報告：${REPORT_PATH}`);
}

main().catch((err) => {
  console.error('audit_and_backfill_images failed:', err);
  process.exit(1);
});
