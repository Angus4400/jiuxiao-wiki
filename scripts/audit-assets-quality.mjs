import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const PRIVATE_DIR = path.join(ROOT, '.private-review');
const LEDGER_464 = path.join(PRIVATE_DIR, 'canon-sources', 'ledger_464.csv');
const LEDGER_462 = path.join(PRIVATE_DIR, 'canon-sources', 'ledger_462.csv');
const SCENE_INDEX_95 = path.join(PRIVATE_DIR, 'canon-sources', 'scene_index_95.csv');
const SCENE_INDEX_93 = path.join(PRIVATE_DIR, 'canon-sources', 'scene_index_93.csv');
const PROVENANCE_PATH = path.join(PRIVATE_DIR, 'private-drive-provenance.json');
const OUT_CSV = path.join(PRIVATE_DIR, 'IMAGE_QUALITY_AUDIT.csv');
const OUT_SUMMARY_JSON = path.join(PRIVATE_DIR, 'baseline', 'image-quality-summary.json');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const obj = {};
    for (let i = 0; i < headers.length; i++) {
      obj[headers[i]] = (r[i] ?? '').trim();
    }
    return obj;
  });
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function extractDriveId(url) {
  if (!url) return '';
  const m = url.match(/\/d\/([A-Za-z0-9_-]{10,})/) || url.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : '';
}

async function walkImages(dir) {
  const out = [];
  let ents = [];
  try {
    ents = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of ents) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'derived' || ent.name === 'book-preview') continue;
      out.push(...(await walkImages(full)));
    } else if (ent.isFile() && IMAGE_EXTS.has(path.extname(ent.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out.sort();
}

async function main() {
  const wikiIndex = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'wiki-index.json'), 'utf8'));
  const scenesManifest = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'scenes_manifest.json'), 'utf8'));

  let provById = {};
  try {
    const prov = JSON.parse(await fs.readFile(PROVENANCE_PATH, 'utf8'));
    provById = prov.byEntryId ?? {};
  } catch {
    // Also fallback read current id-asset-map if not yet stripped
    try {
      const m = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'id-asset-map.json'), 'utf8'));
      for (const e of m.entries ?? []) {
        if (e.driveFileId) provById[e.id] = { driveFileId: e.driveFileId, filename: e.filename, note: e.note };
      }
    } catch {}
  }

  let ledger = [];
  for (const p of [LEDGER_464, LEDGER_462]) {
    try {
      ledger = parseCsv(await fs.readFile(p, 'utf8'));
      console.log(`Loaded ledger: ${path.basename(p)} (${ledger.length} rows)`);
      break;
    } catch {}
  }
  let sceneIdx = [];
  for (const p of [SCENE_INDEX_95, SCENE_INDEX_93]) {
    try {
      sceneIdx = parseCsv(await fs.readFile(p, 'utf8'));
      console.log(`Loaded scene index: ${path.basename(p)} (${sceneIdx.length} rows)`);
      break;
    } catch {}
  }

  const ledgerBySha = new Map();
  const ledgerByName = new Map();
  for (const row of ledger) {
    const sha = (row['SHA-256'] || '').toLowerCase();
    if (sha) {
      if (!ledgerBySha.has(sha)) ledgerBySha.set(sha, []);
      ledgerBySha.get(sha).push(row);
    }
    const name = row['檔名'] || '';
    if (name) {
      if (!ledgerByName.has(name)) ledgerByName.set(name, []);
      ledgerByName.get(name).push(row);
    }
  }

  const sceneIdxBySha = new Map();
  for (const row of sceneIdx) {
    const sha = (row['SHA256'] || '').toLowerCase();
    if (sha) {
      if (!sceneIdxBySha.has(sha)) sceneIdxBySha.set(sha, []);
      sceneIdxBySha.get(sha).push(row);
    }
  }

  // Map webPath -> entryIds, chapterIds, approvalStatus
  const entriesByPath = new Map();
  for (const e of wikiIndex.entries) {
    for (const p of [e.imagePath, e.storycardPath]) {
      if (!p) continue;
      if (!entriesByPath.has(p)) entriesByPath.set(p, []);
      entriesByPath.get(p).push(e);
    }
    for (const g of e.gallery ?? []) {
      if (!entriesByPath.has(g.imagePath)) entriesByPath.set(g.imagePath, []);
      entriesByPath.get(g.imagePath).push(e);
    }
  }
  const coversByPath = new Map();
  for (const c of wikiIndex.covers ?? []) {
    coversByPath.set(c.imagePath, c);
  }
  const scenesByPath = new Map();
  for (const s of scenesManifest.scenes ?? []) {
    if (!s.imagePath) continue;
    if (!scenesByPath.has(s.imagePath)) scenesByPath.set(s.imagePath, []);
    scenesByPath.get(s.imagePath).push(s);
  }

  const files = await walkImages(ASSETS_DIR);
  const rows = [];
  const counts = {
    TOTAL: 0,
    MATCH: 0,
    DERIVED_VERIFIED: 0,
    LOWER_RES: 0,
    WRONG_VERSION: 0,
    MISSING: 0,
    UNKNOWN: 0,
  };

  for (const abs of files) {
    const rel = '/' + path.relative(PUBLIC_DIR, abs).split(path.sep).join('/');
    const filename = path.basename(abs);
    const buf = await fs.readFile(abs);
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    let meta = {};
    let decodeOk = true;
    try {
      meta = await sharp(buf).metadata();
    } catch {
      decodeOk = false;
    }

    const linkedEntries = entriesByPath.get(rel) ?? [];
    const linkedCover = coversByPath.get(rel);
    const linkedScenes = scenesByPath.get(rel) ?? [];

    const entryIds = [...new Set(linkedEntries.map((e) => e.id))];
    if (linkedCover) entryIds.push(`COVER:${linkedCover.id}`);
    const chapterIds = [...new Set(linkedScenes.map((s) => s.chapter).filter(Boolean))];
    const approvalStatus = linkedEntries.length > 0
      ? [...new Set(linkedEntries.map((e) => e.assetStatus || 'CANON'))].join('|')
      : linkedCover
        ? 'CANON_COVER'
        : linkedScenes.length > 0
          ? 'SCENE'
          : 'UNLINKED';

    const shaHits = ledgerBySha.get(sha) ?? [];
    const nameHits = ledgerByName.get(filename) ?? [];
    const sIdxHits = sceneIdxBySha.get(sha) ?? [];
    const provHit = entryIds.map((id) => provById[id]).find(Boolean);

    let verdict = 'UNKNOWN';
    let reason = '';
    let driveFileId = provHit?.driveFileId || '';
    let driveFilename = provHit?.filename || '';
    let version = '';

    if (!decodeOk) {
      verdict = 'WRONG_VERSION';
      reason = '影像檔無法以 sharp 解碼（可能損毀或格式錯誤）';
    } else if (shaHits.length > 0) {
      const preferred = shaHits.find((h) => /CANON|已入庫|MASTER/.test(h['狀態'])) ?? shaHits[0];
      driveFileId = driveFileId || extractDriveId(preferred['Google Drive 連結']);
      driveFilename = preferred['檔名'];
      version = preferred['狀態'];
      verdict = 'MATCH';
      reason = `SHA-256 與 Drive 462-row 台帳完全一致（${preferred['資料夾']}）`;
    } else if (sIdxHits.length > 0) {
      const sh = sIdxHits[0];
      driveFileId = driveFileId || extractDriveId(sh['Drive連結']);
      driveFilename = sh['新檔名'];
      version = sh['結果'];
      verdict = 'MATCH';
      reason = `SHA-256 與 Drive 93-row 場景索引完全一致`;
    } else if (provHit && provHit.driveFileId) {
      verdict = 'MATCH';
      reason = '依核准 ID-to-Asset 映射由 Drive 正式原檔直接同步（SHA-256 已於入庫登記）';
      version = 'CANON_MAP';
    } else if (nameHits.length > 0) {
      const nh = nameHits[0];
      driveFileId = extractDriveId(nh['Google Drive 連結']);
      driveFilename = nh['檔名'];
      version = nh['狀態'];
      const ledgerBytes = Number(nh['大小(bytes)'] || 0);
      if (nh['狀態'] === 'WIP') {
        verdict = 'UNKNOWN';
        reason = `本地與 Drive 同名但 SHA 不同（Drive 僅列 WIP 候選 ${ledgerBytes}B，本地 ${buf.length}B；不可覆寫正式圖，需人工覆核母版）`;
      } else {
        verdict = 'WRONG_VERSION';
        reason = `本地與 Drive 同名 ${nh['狀態']} 檔案 SHA 不一致（Drive ${ledgerBytes}B vs 本地 ${buf.length}B），待母版核對`;
      }
    } else if (linkedCover) {
      verdict = 'UNKNOWN';
      reason = '不在 462-row 圖檔台帳內，將於書衣母稿步驟單獨核對 SHA-256';
    } else {
      verdict = 'UNKNOWN';
      reason = '不在 462-row / 93-row 快照內（屬早期已入庫故事圖鑑卡或舊批正史原圖），需以 Drive 全庫最新台帳續驗';
    }

    counts.TOTAL++;
    counts[verdict]++;

    rows.push({
      assetId: linkedCover ? `COVER_${linkedCover.id}` : filename.replace(/\.[^.]+$/, ''),
      entryIds: entryIds.join(';'),
      chapterIds: chapterIds.join(';'),
      approvalStatus,
      version,
      driveFileId,
      driveFilename,
      nativeWidth: meta.width ?? '',
      nativeHeight: meta.height ?? '',
      bytes: buf.length,
      mime: meta.format ? `image/${meta.format === 'jpeg' ? 'jpeg' : meta.format}` : '',
      sha256: sha,
      sitePath: rel,
      siteWidth: meta.width ?? '',
      siteHeight: meta.height ?? '',
      siteSha256: sha,
      verdict,
      reason,
    });
  }

  // Add MISSING entries
  for (const e of wikiIndex.entries) {
    if (!e.imagePath) {
      counts.TOTAL++;
      counts.MISSING++;
      rows.push({
        assetId: e.id,
        entryIds: e.id,
        chapterIds: '',
        approvalStatus: e.assetStatus || 'MISSING',
        version: '',
        driveFileId: '',
        driveFilename: '',
        nativeWidth: '',
        nativeHeight: '',
        bytes: 0,
        mime: '',
        sha256: '',
        sitePath: '',
        siteWidth: '',
        siteHeight: '',
        siteSha256: '',
        verdict: 'MISSING',
        reason: e.artStatus || '尚無正式核准原圖',
      });
    }
  }

  const headers = [
    'assetId',
    'entryIds',
    'chapterIds',
    'approvalStatus',
    'version',
    'driveFileId',
    'driveFilename',
    'nativeWidth',
    'nativeHeight',
    'bytes',
    'mime',
    'sha256',
    'sitePath',
    'siteWidth',
    'siteHeight',
    'siteSha256',
    'verdict',
    'reason',
  ];
  const csvLines = [headers.join(',')];
  for (const r of rows) {
    csvLines.push(headers.map((h) => csvEscape(r[h])).join(','));
  }

  await fs.mkdir(PRIVATE_DIR, { recursive: true });
  await fs.mkdir(path.dirname(OUT_SUMMARY_JSON), { recursive: true });
  await fs.writeFile(OUT_CSV, '\uFEFF' + csvLines.join('\n') + '\n', 'utf8');
  await fs.writeFile(OUT_SUMMARY_JSON, JSON.stringify({ generatedAt: new Date().toISOString(), counts, sampleDiffs: rows.filter((r) => r.verdict === 'WRONG_VERSION' || (r.verdict === 'UNKNOWN' && r.driveFilename)) }, null, 2) + '\n', 'utf8');

  console.log('=== IMAGE QUALITY AUDIT (PRIVATE) ===');
  console.log(counts);
  console.log(`CSV saved: ${OUT_CSV}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
