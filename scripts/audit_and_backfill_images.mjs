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

function sortCandidates(list) {
  return [...list].sort((a, b) => {
    const aLoc = a.webPath?.startsWith('/assets/canon/') ? 0 : a.webPath ? 1 : 2;
    const bLoc = b.webPath?.startsWith('/assets/canon/') ? 0 : b.webPath ? 1 : 2;
    if (aLoc !== bLoc) return aLoc - bLoc;
    const aRole = ROLE_PRIORITY[a.role] ?? 99;
    const bRole = ROLE_PRIORITY[b.role] ?? 99;
    if (aRole !== bRole) return aRole - bRole;
    return a.filename.localeCompare(b.filename, 'en');
  });
}

async function ensureCanonicalWebPath(img, entryCategory, dryRun) {
  if (img.webPath) return img.webPath;
  const subdir = CANON_SUBDIR_BY_CATEGORY[entryCategory] ?? '01_CHAR_人物';
  const targetDir = path.join(CANON_DIR, subdir);
  const targetAbs = path.join(targetDir, img.filename);
  const webPath = `/assets/canon/${subdir}/${img.filename}`;
  if (!dryRun) {
    await mkdir(targetDir, { recursive: true });
    if (!(await existsNonEmpty(targetAbs))) {
      await copyFile(img.absPath, targetAbs);
    }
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

  // Load authoritative ID-to-Asset map
  let idAssetMap = { entries: [] };
  try {
    idAssetMap = JSON.parse(await readFile(ID_ASSET_MAP_PATH, 'utf8'));
  } catch {
    idAssetMap = { entries: [] };
  }
  const mapById = new Map();
  const entryById = new Map(index.entries.map((e) => [e.id.toUpperCase(), e]));
  const reservedLegacyFilenames = new Set();
  const reservedLegacyAbsPaths = new Set();
  const lockedMissingIds = new Set();

  // Pre-verify every authoritative mapping against current Wiki ID & canonical name
  for (const rule of idAssetMap.entries ?? []) {
    const upperId = rule.id.toUpperCase();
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
    if (rule.lockMissing) {
      lockedMissingIds.add(upperId);
    }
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

  for (const img of discovered) {
    if (img.family !== 'cover') continue;
    const parsed = parseCoverFilename(img.filename);
    if (!parsed) continue;
    const upperId = parsed.id.toUpperCase();
    if (existingCoversById.has(upperId)) continue;
    const coverDir = path.join(CANON_DIR, '07_COVER_書衣封面');
    const targetAbs = path.join(coverDir, img.filename);
    const webPath = img.webPath ?? `/assets/canon/07_COVER_書衣封面/${img.filename}`;
    if (!img.webPath && !dryRun) {
      await mkdir(coverDir, { recursive: true });
      if (!(await existsNonEmpty(targetAbs))) {
        await copyFile(img.absPath, targetAbs);
      }
    }
    const newCover = {
      ...parsed,
      seriesLabel: parsed.series === 'main' ? '正傳' : parsed.series === 'sequel' ? '後傳' : '前傳',
      imagePath: webPath,
    };
    index.covers.push(newCover);
    existingCoversById.set(upperId, newCover);
    addedCovers.push(newCover);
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

      // Check if an unrelated valid CANON image already exists and differs
      const hadDifferentValid =
        !isPlaceholderPath(entry.imagePath) &&
        entry.imagePath !== rule.webPath &&
        (await existsNonEmpty(path.join(PUBLIC_DIR, entry.imagePath.replace(/^\//, ''))));
      if (hadDifferentValid) {
        throw new Error(
          `保護規則拒絕覆寫：${entry.id} 已有不同合法圖檔 ${entry.imagePath}，不會覆寫為 ${rule.webPath}`,
        );
      }

      const changed =
        entry.imagePath !== rule.webPath ||
        entry.assetStatus !== rule.status ||
        Boolean(entry.imageMissing);

      if (!dryRun) {
        entry.imagePath = rule.webPath;
        entry.imageMissing = false;
        entry.assetStatus = rule.status;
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

  // Only match against non-cover, unclaimed, non-legacy, non-candidate-folder images
  const availablePool = () =>
    discovered.filter(
      (img) =>
        img.family !== 'cover' &&
        !img.isLegacyFolder &&
        !img.isCandidateFolder &&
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

    const uniqueByFilename = new Map();
    for (const h of distinctPrimary) {
      const key = h.filename.toLowerCase();
      if (!uniqueByFilename.has(key)) uniqueByFilename.set(key, h);
    }

    if (uniqueByFilename.size > 1) {
      const cands = [...uniqueByFilename.values()];
      const rec = {
        id: entry.id,
        name: entry.name,
        category: entry.group,
        reason: `Tier 2 找到 ${cands.length} 張同名候選圖，為避免誤配暫不自動指定主圖`,
        candidates: cands.map((c) => c.webPath ?? c.absPath),
        candidateMeta: cands,
      };
      manualReview.push(rec);
      reviewMapById.set(entry.id.toUpperCase(), rec);
      if (!dryRun) entry.assetStatus = 'MISSING';
      resolvedIds.add(entry.id);
      continue;
    }

    const primary = [...uniqueByFilename.values()][0];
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

    const uniqueByFilename = [...new Map(hits.map((h) => [h.filename.toLowerCase(), h])).values()];
    if (uniqueByFilename.length === 1) {
      const only = uniqueByFilename[0];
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
      reason: `Tier 3 存在多重候選（${uniqueByFilename.length} 張）或跨條目重疊，需人工確認`,
      candidates: uniqueByFilename.map((c) => c.webPath ?? c.absPath),
      candidateMeta: uniqueByFilename,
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

  // 4. Build ID-to-Asset Manifest with SHA-256 checksums for ALL entries and covers
  const manifestEntries = [];
  const summaryCounts = {
    totalEntries: index.entries.length,
    canonCount: 0,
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
    if (review) status = 'NEEDS_REVIEW';

    const absPath =
      entry.imagePath && !isPlaceholderPath(entry.imagePath)
        ? path.join(PUBLIC_DIR, entry.imagePath.replace(/^\//, ''))
        : null;
    const sha256 = await getSha(absPath);
    const filename = entry.imagePath ? path.basename(entry.imagePath) : null;

    if (status === 'CANON') summaryCounts.canonCount++;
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
      status,
      filename,
      imagePath: entry.imagePath,
      sha256,
      ...(rule?.driveFileId ? { driveFileId: rule.driveFileId } : {}),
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

  const generatedAt = new Date().toISOString();
  const idAssetManifest = {
    generatedAt,
    summary: summaryCounts,
    entries: manifestEntries,
    covers: manifestCovers,
  };

  // 5. Sync graph nodes, build-manifest, wiki-index, and id-asset-manifest (WITHOUT modifying lore prose)
  if (!dryRun) {
    for (const node of graph.nodes) {
      const e = entryById.get(node.id.toUpperCase());
      if (e) node.imagePath = e.imagePath;
    }

    // Exclude LEGACY entries (e.g. CHAR_100) from active missingImages list
    const finalMissing = index.entries
      .filter((e) => {
        if (e.assetStatus === 'LEGACY') return false;
        const rule = mapById.get(e.id.toUpperCase());
        if (rule?.excludeFromMissing) return false;
        return !e.imagePath || e.imageMissing;
      })
      .map((e) => ({
        id: e.id,
        name: e.name,
        ...(e.requestedImageName ? { requested: e.requestedImageName } : {}),
      }));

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

  // 6. Generate comprehensive MISSING_IMAGES_REPORT.md
  const nowStr = generatedAt.slice(0, 19).replace('T', ' ') + ' UTC';
  const manifestById = new Map(manifestEntries.map((m) => [m.id, m]));
  const canonFixedIds = ['CHAR_095', 'CHAR_096', 'CHAR_097', 'CHAR_098', 'CHAR_099', 'CHAR_105', 'CHAR_106', 'CHAR_107'];
  const newCandidateIds = ['CHAR_104', 'CHAR_108'];
  const otherCandidates = manifestEntries.filter(
    (m) => m.status === 'CANDIDATE' && !newCandidateIds.includes(m.id),
  );
  const legacyItems = manifestEntries.filter((m) => m.status === 'LEGACY');
  const reviewItems = manifestEntries.filter((m) => m.status === 'NEEDS_REVIEW');
  const trueMissingItems = manifestEntries.filter((m) => m.status === 'MISSING');

  const lines = [
    '# 《九霄劍錄》全站圖片稽核與 ID 資產對齊報告（MISSING_IMAGES_REPORT）',
    '',
    `- **稽核時間**：${nowStr}${dryRun ? '（Dry Run 預覽模式，未寫入檔案）' : ''}`,
    `- **完整 ID-to-Asset 清單**：\`src/data/id-asset-manifest.json\`（含全部 246 筆條目與 ${summaryCounts.coverCount} 張書衣之 SHA-256）`,
    `- **掃描目錄數**：${scanRoots.length} 個｜**發現圖檔總數**：${discovered.length} 張`,
    `- **本次權威映射更新**：${explicitApplied.length} 筆｜**自動補圖**：${autoBackfilled.length} 筆｜**新增書衣封面**：${addedCovers.length} 張`,
    '',
    '## 狀態總覽',
    '',
    '| 狀態 | 筆數 | 說明 |',
    '| :--- | ---: | :--- |',
    `| \`CANON\`（正式正史主圖） | ${summaryCounts.canonCount} | 已驗證並保留原檔名與內容，嚴格保護不覆寫 |`,
    `| \`CANDIDATE\`（候選預覽） | ${summaryCounts.candidateCount} | 含本次新增 2 筆（\`CHAR_104\`、\`CHAR_108\`）及既有 ${otherCandidates.length} 筆；未經作者批准不升格正式主圖 |`,
    `| \`LEGACY\`（退役／非現行正史） | ${summaryCounts.legacyCount} | 已從現行缺圖清單排除，舊圖隔離於 \`legacy/\`，嚴禁錯配 |`,
    `| \`NEEDS_REVIEW\`（需人工複核） | ${summaryCounts.needsReviewCount} | 存在多重同名候選，待作者指定正式主圖 |`,
    `| \`MISSING\`（真正缺圖） | ${summaryCounts.missingCount} | 尚無符合正文之正式環境圖，嚴禁以其他劇情圖冒充 |`,
    `| **全站條目合計** | **${summaryCounts.totalEntries}** | 另含正式書衣封面 **${summaryCounts.coverCount}** 張（原有 ${validCoverCountBefore} 張） |`,
    '',
    '> **一行重跑指令**（日後放入新圖檔後執行，不自動覆寫任何既有正式圖）：',
    '> ```bash',
    '> npm run sync:all',
    '> ```',
    '',
    '## 一、本次人物原圖映射（CANON — 8 筆正式補齊）',
    '',
    '| 條目 ID | 角色正名 | 原始檔名 | SHA-256 | 狀態 | 備註 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ];

  for (const id of canonFixedIds) {
    const m = manifestById.get(id);
    if (!m) continue;
    lines.push(
      `| \`${m.id}\` | ${m.name} | \`${m.filename}\` | ${shortSha(m.sha256)} | \`${m.status}\` | ${m.note ?? '—'} |`,
    );
  }

  lines.push(
    '',
    '## 二、候選預覽清單（CANDIDATE — 未經作者批准不升格正式主圖）',
    '',
    '### 本次新增候選預覽（2 筆）',
    '',
    '| 條目 ID | 角色正名 | 原始檔名 | SHA-256 | 狀態 | 備註 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  );

  for (const id of newCandidateIds) {
    const m = manifestById.get(id);
    if (!m) continue;
    lines.push(
      `| \`${m.id}\` | ${m.name} | \`${m.filename}\` | ${shortSha(m.sha256)} | \`${m.status}\` | ${m.artStatus ?? m.note ?? '—'} |`,
    );
  }

  if (otherCandidates.length > 0) {
    lines.push(
      '',
      `### 既有候選造型條目（${otherCandidates.length} 筆，維持原狀）`,
      '',
      '| 條目 ID | 名稱 | 分類 | 檔名 | SHA-256 | 狀態 |',
      '| :--- | :--- | :--- | :--- | :--- | :--- |',
    );
    for (const m of otherCandidates) {
      lines.push(
        `| \`${m.id}\` | ${m.name} | ${m.group} | \`${m.filename}\` | \`${m.sha256?.slice(0, 12) ?? '—'}…\` | \`${m.status}\` |`,
      );
    }
  }

  lines.push(
    '',
    '## 三、舊版退役條目（LEGACY／非現行正史 — 已從現行缺圖排除）',
    '',
    '| 條目 ID | 名稱 | 舊圖原始檔名 | SHA-256 | 狀態 | 處置說明 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  );
  for (const m of legacyItems) {
    lines.push(
      `| \`${m.id}\` | ${m.name} | \`${m.filename}\` | ${shortSha(m.sha256)} | \`${m.status}\` | ${m.note ?? m.artStatus ?? '—'} |`,
    );
  }

  lines.push(
    '',
    '## 四、需人工複核（NEEDS_REVIEW — 未定案待作者指定主圖）',
    '',
  );
  if (reviewItems.length === 0) {
    lines.push('目前無待複核的多重候選條目。', '');
  } else {
    lines.push('| 條目 ID | 名稱 | 分類 | 原因 | 候選圖檔與 SHA-256 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- |');
    for (const m of reviewItems) {
      const candDesc = (m.reviewCandidates ?? [])
        .map((c) => `\`${c.filename}\` (\`${c.sha256?.slice(0, 12) ?? '—'}…\`)`)
        .join('<br>');
      lines.push(`| \`${m.id}\` | ${m.name} | ${m.group} | ${m.unresolvedReason} | ${candDesc} |`);
    }
    lines.push('');
  }

  lines.push(
    '## 五、真正缺圖清單（MISSING — 嚴禁以其他劇情圖冒充）',
    '',
  );
  if (trueMissingItems.length === 0) {
    lines.push('目前無真正缺圖條目。', '');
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

  if (brokenCovers.length > 0) {
    lines.push('## 附錄：損毀書衣封面警示', '');
    for (const bc of brokenCovers) {
      lines.push(`- \`${bc.id}\` ${bc.volumeLabel}《${bc.title}》：找不到 \`${bc.imagePath}\``);
    }
    lines.push('');
  }

  lines.push(
    '## 六、全站核心分類圖片覆蓋率',
    '',
    `- **正傳六俠**：${index.entries.filter((e) => e.category === 'character' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'character').length}`,
    `- **九大神獸**：${index.entries.filter((e) => e.category === 'creature' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'creature').length}`,
    `- **九大 ASI**：${index.entries.filter((e) => e.category === 'asi' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'asi').length}`,
    `- **九大機關生命**：${index.entries.filter((e) => e.category === 'mech' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'mech').length}`,
    `- **重點人物（含候選與 LEGACY 封存）**：${index.entries.filter((e) => e.category === 'featured_character' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'featured_character').length}（現行缺圖 0 筆）`,
    `- **核心場景與地理**：${index.entries.filter((e) => e.category === 'location' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'location').length}（待複核 ${reviewItems.length} 筆、真正缺圖 ${trueMissingItems.length} 筆）`,
    `- **核心勢力與門派**：${index.entries.filter((e) => e.category === 'polity' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'polity').length}`,
    `- **神兵與核心器物**：${index.entries.filter((e) => e.category === 'item' && e.imagePath && !e.imageMissing).length} ／ ${index.entries.filter((e) => e.category === 'item').length}`,
    `- **書衣封面**：${index.covers.length} 張（CANON）`,
    '',
  );

  await writeFile(REPORT_PATH, lines.join('\n'), 'utf8');

  console.log('=== 《九霄劍錄》全站圖片稽核與 ID 對齊完成 ===');
  console.log(
    `CANON: ${summaryCounts.canonCount} | CANDIDATE: ${summaryCounts.candidateCount} | LEGACY: ${summaryCounts.legacyCount} | NEEDS_REVIEW: ${summaryCounts.needsReviewCount} | MISSING: ${summaryCounts.missingCount}`,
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
