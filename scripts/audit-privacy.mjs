import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_TARGETS = [
  path.join(ROOT, 'src', 'data'),
  path.join(ROOT, 'public', 'data'),
  path.join(ROOT, 'MISSING_IMAGES_REPORT.md'),
  path.join(ROOT, 'out'),
];

const TEXT_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.txt', '.xml', '.md', '.svg']);

const FORBIDDEN_RULES = [
  { id: 'drive_url', re: /drive\.google\.com|docs\.google\.com/i, label: 'Google Drive/Docs 私人連結' },
  { id: 'drive_id_field', re: /"(?:driveFileId|fileId)"\s*:\s*"[A-Za-z0-9_-]{20,}"/, label: 'Drive fileId 欄位洩漏' },
  { id: 'private_email', re: /[A-Za-z0-9._%+-]+@gmail\.com/i, label: '個人 Email 洩漏' },
  { id: 'abs_path_linux', re: /\/home\/antigravity|\/tmp\/private_audit/i, label: '本機絕對路徑洩漏' },
  { id: 'abs_path_mac', re: /\/Users\/[A-Za-z0-9._-]+/i, label: 'macOS 本機絕對路徑洩漏' },
  { id: 'private_folder', re: /09_PRIVATE_SECRETS|90_CANDIDATES_WIP|private-review/i, label: '私人資料夾名稱洩漏' },
  { id: 'internal_variant_u06b', re: /\bU06B\b/i, label: '內部劇情反轉變體代號 U06B 洩漏' },
  { id: 'internal_draft_meta', re: /Master V0\.7|賽博龐克重寫版|全文零簡體字/i, label: '內部草稿／審計標記洩漏' },
  { id: 'external_ip_leak', re: /《劍星》|荒卷課長/, label: '外部作品IP參照文字洩漏' },
  { id: 'forbidden_typo_jiuxiao', re: /九宵/, label: '禁字「九宵」（應為「九霄」）' },
  { id: 'forbidden_title_wiji', re: /未記之海|\bUnsent\b/i, label: '後傳卷一誤譯（應為《未寄之海》（Undelivered））' },
  { id: 'forbidden_secret_token', re: /ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|ya29\.[0-9A-Za-z_-]+/, label: '疑為 API 金鑰／權杖' },
  { id: 'vol3_chapter_leak', re: /平行白晝.{0,40}(?:假面之下|斷智之夜|聽鯨號|第\s*\d+\s*章)/, label: '卷三《平行白晝》劇透洩漏' },
];

// Check Sora lines specifically in JSON/MD/HTML text excluding non-Sora snippets
function checkSoraPronouns(rel, content) {
  const hits = [];
  // Only scan curated sequel text files for strict gender neutrality
  if (/(sequel_seed_entries|sequel-data|CHAR_094|scenes_meta|scenes_manifest)/.test(rel)) {
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!/Sora/i.test(line)) continue;
      // Ignore known Priya snippet cross-link mentioning 普里雅・梅農
      if (/普里雅|CHAR_097/.test(line) && /她/.test(line)) continue;
      if (/(?:Sora[^。\n；;，,]{0,20}(?:他|她)|(?:他|她)[^。\n；;，,]{0,12}Sora)/i.test(line)) {
        hits.push({ rule: 'sora_pronoun', label: 'Sora 附近疑似使用性別代詞（他／她）', file: rel, line: i + 1, sample: line.slice(0, 140) });
      }
    }
  }
  return hits;
}

async function collectFiles(target) {
  let st;
  try {
    st = await fs.stat(target);
  } catch {
    return [];
  }
  if (st.isFile()) return [target];
  const out = [];
  const ents = await fs.readdir(target, { withFileTypes: true });
  for (const ent of ents) {
    const full = path.join(target, ent.name);
    if (ent.isDirectory()) {
      // Skip JS runtime vendor sourcemaps/chunks handled separately
      out.push(...(await collectFiles(full)));
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (TEXT_EXTS.has(ext)) out.push(full);
    }
  }
  return out;
}

async function main() {
  const includeOut = process.argv.includes('--skip-out') ? false : true;
  const targets = includeOut ? SCAN_TARGETS : SCAN_TARGETS.filter((t) => !t.endsWith(`${path.sep}out`));
  const findings = [];
  let scannedCount = 0;

  for (const target of targets) {
    const files = await collectFiles(target);
    for (const file of files) {
      const rel = path.relative(ROOT, file).split(path.sep).join('/');
      // Ignore Next.js compiled framework JS internals for common English tokens like "Unsent"
      const isNextChunk = rel.startsWith('out/_next/');
      const content = await fs.readFile(file, 'utf8');
      scannedCount++;

      for (const rule of FORBIDDEN_RULES) {
        if (isNextChunk && rule.id === 'forbidden_title_wiji') continue;
        // Skip generic "作者私密模式" UI tooltip string in compiled JS
        const m = content.match(rule.re);
        if (m) {
          const idx = m.index ?? 0;
          const line = content.slice(0, idx).split('\n').length;
          const sample = content.slice(Math.max(0, idx - 30), Math.min(content.length, idx + 80)).replace(/\s+/g, ' ');
          findings.push({ rule: rule.id, label: rule.label, file: rel, line, sample });
        }
      }

      findings.push(...checkSoraPronouns(rel, content));
    }
  }

  // Scan public/ and out/ filenames for forbidden sensitive/candidate/legacy files, non-WebP assets, and out/ size cap (AR-11/12)
  const MAX_OUT_BYTES = 800 * 1024 * 1024;
  const FORBIDDEN_PATH_RE =
    /(?:^|\/)(?:candidates|legacy)\/|候選|_R05|DetectiveLeung|18_Adrian|19_陸靜儀|20_景承璟|21_阿晏|22_荀度|(?:^|\/|_)M(?:01|02|04|08|09|10)_|CHAR_060|CHAR_066|CHAR_075|CHAR_076|CHAR_077|CHAR_078|CHAR_100|CHAR_101|CHAR_102|CHAR_103|CONSTRUCT_00[123]|U06B|\.env|\.pem|\.key|credentials|token\.json/i;

  const walkAllEntries = async (dir) => {
    let st;
    try {
      st = await fs.stat(dir);
    } catch {
      return [];
    }
    if (!st.isDirectory()) return [];
    const outList = [];
    const ents = await fs.readdir(dir, { withFileTypes: true });
    for (const ent of ents) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) outList.push(...(await walkAllEntries(full)));
      else if (ent.isFile()) outList.push(full);
    }
    return outList;
  };

  for (const baseDir of [path.join(ROOT, 'public'), ...(includeOut ? [path.join(ROOT, 'out')] : [])]) {
    const files = await walkAllEntries(baseDir);
    let totalBytes = 0;
    for (const f of files) {
      const rel = path.relative(ROOT, f).split(path.sep).join('/');
      const isNextChunk = rel.startsWith('out/_next/');
      const isEntryHtml = /^out\/entry\/(?:CHAR_060|CHAR_066|CHAR_075|CHAR_076|CHAR_077|CHAR_078|CHAR_101|CHAR_102|CHAR_103|CONSTRUCT_00[123])\//.test(rel);
      const isAsset = rel.startsWith('public/assets/') || rel.startsWith('out/assets/');
      totalBytes += (await fs.stat(f)).size;

      if (isAsset && /\.(png|jpe?g|gif|bmp|tiff?|avif)$/i.test(rel)) {
        findings.push({ rule: 'non_webp_asset', label: 'AR-11 公開資產禁含非 WebP 圖檔', file: rel, line: 0, sample: rel });
      }
      if (!isNextChunk && !isEntryHtml && FORBIDDEN_PATH_RE.test(rel)) {
        // Note: CHAR_100 HTML is strictly forbidden too (isEntryHtml does NOT exclude CHAR_100)
        findings.push({ rule: 'forbidden_public_path', label: 'AR-12 公開目錄出現禁用／候選／退役／敏感路徑', file: rel, line: 0, sample: rel });
      }
    }
    if (baseDir.endsWith(`${path.sep}out`) && totalBytes > MAX_OUT_BYTES) {
      findings.push({
        rule: 'out_size_cap',
        label: 'AR-11 out/ 總體積超過 800 MB 目標上限',
        file: 'out/',
        line: 0,
        sample: `${(totalBytes / (1024 * 1024)).toFixed(1)} MB > 800.0 MB`,
      });
    }
    if (baseDir.endsWith(`${path.sep}out`) && files.length > 0) {
      console.log(`out/ 總檔案數：${files.length}｜總體積：${(totalBytes / (1024 * 1024)).toFixed(1)} MB（上限 800.0 MB）`);
    }
  }

  console.log(`=== PRIVACY & CANON REDLINE AUDIT ===`);
  console.log(`已掃描公開文字檔：${scannedCount} 個`);
  if (findings.length === 0) {
    console.log('結果：PASS（0 筆洩漏或紅線違規）');
    return;
  }

  console.error(`結果：FAIL（發現 ${findings.length} 筆違規）`);
  for (const f of findings.slice(0, 60)) {
    console.error(`  [${f.rule}] ${f.label} -> ${f.file}:${f.line} | ${f.sample}`);
  }
  if (findings.length > 60) {
    console.error(`  ... 其餘 ${findings.length - 60} 筆略`);
  }
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
