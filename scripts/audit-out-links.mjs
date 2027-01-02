import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'out');
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? '/jiuxiao-wiki').replace(/\/$/, '');

async function walk(dir) {
  const res = [];
  const ents = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of ents) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) res.push(...(await walk(full)));
    else res.push(full);
  }
  return res;
}

async function exists(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile();
  } catch {
    return false;
  }
}

function mapUrlToOutPath(urlPath) {
  let decoded;
  try {
    decoded = decodeURI(urlPath);
  } catch {
    return { error: `invalid URI encoding: ${urlPath}` };
  }
  // Detect double encoding (%25E4 etc.)
  if (/%25[0-9A-Fa-f]{2}/.test(urlPath)) {
    return { error: `double-encoded URI: ${urlPath}` };
  }
  const clean = decoded.split('#')[0].split('?')[0];
  let rel = clean;
  if (BASE_PATH && rel.startsWith(BASE_PATH)) {
    rel = rel.slice(BASE_PATH.length);
  } else if (BASE_PATH && !rel.startsWith('/_next/') && rel.startsWith('/')) {
    return { error: `missing basePath (${BASE_PATH}): ${urlPath}` };
  }
  if (!rel || rel === '/') return { candidates: [path.join(OUT_DIR, 'index.html')] };
  const stripped = rel.replace(/^\/+/, '');
  const full = path.join(OUT_DIR, stripped);
  if (!full.startsWith(OUT_DIR)) return { error: `path traversal: ${urlPath}` };
  if (path.extname(full)) return { candidates: [full] };
  return { candidates: [path.join(full, 'index.html'), `${full}.html`, full] };
}

async function main() {
  try {
    await fs.stat(OUT_DIR);
  } catch {
    console.error('out/ 目錄不存在，請先執行 build。');
    process.exit(1);
  }

  const allFiles = await walk(OUT_DIR);
  const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));
  const cssFiles = allFiles.filter((f) => f.endsWith('.css'));
  const broken = [];
  const doubleEncoded = [];
  const checked = new Set();
  const has404 = await exists(path.join(OUT_DIR, '404.html'));

  const attrRe = /(?:href|src)=["']([^"']+)["']/gi;
  const srcsetRe = /srcset=["']([^"']+)["']/gi;

  for (const file of htmlFiles) {
    const relFile = path.relative(OUT_DIR, file);
    const html = await fs.readFile(file, 'utf8');

    const checkRef = async (rawRef, kind) => {
      const ref = rawRef.replace(/&amp;/g, '&').trim();
      if (!ref || /^(https?:|mailto:|tel:|data:|blob:|#)/i.test(ref)) return;
      if (ref.startsWith('//')) return;
      if (/%25[0-9A-Fa-f]{2}/.test(ref)) {
        doubleEncoded.push({ file: relFile, kind, ref });
        return;
      }
      const key = `${ref}`;
      if (checked.has(key)) return;
      checked.add(key);

      const mapped = mapUrlToOutPath(ref);
      if (mapped.error) {
        broken.push({ file: relFile, kind, ref, reason: mapped.error });
        return;
      }
      let ok = false;
      for (const c of mapped.candidates) {
        if (await exists(c)) {
          ok = true;
          break;
        }
      }
      if (!ok) {
        broken.push({ file: relFile, kind, ref, reason: 'target file missing in out/' });
      }
    };

    for (const m of html.matchAll(attrRe)) {
      await checkRef(m[1], 'attr');
    }
    for (const m of html.matchAll(srcsetRe)) {
      const items = m[1].split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
      for (const u of items) await checkRef(u, 'srcset');
    }
  }

  for (const file of cssFiles) {
    const relFile = path.relative(OUT_DIR, file);
    const css = await fs.readFile(file, 'utf8');
    for (const m of css.matchAll(/url\((["']?)([^"')]+)\1\)/gi)) {
      const ref = m[2].trim();
      if (!ref || /^(https?:|data:|#)/i.test(ref)) continue;
      const mapped = mapUrlToOutPath(ref);
      if (mapped.error) {
        broken.push({ file: relFile, kind: 'css-url', ref, reason: mapped.error });
        continue;
      }
      let ok = false;
      for (const c of mapped.candidates) {
        if (await exists(c)) {
          ok = true;
          break;
        }
      }
      if (!ok) broken.push({ file: relFile, kind: 'css-url', ref, reason: 'target missing in out/' });
    }
  }

  console.log(`=== OUT/ LINK, ASSET & ENCODING AUDIT ===`);
  console.log(`HTML 頁面數：${htmlFiles.length}｜CSS 檔數：${cssFiles.length}｜去重檢查連結數：${checked.size}｜404.html：${has404 ? '存在' : '缺失'}`);

  if (!has404 || broken.length > 0 || doubleEncoded.length > 0) {
    console.error(`結果：FAIL（broken=${broken.length}, doubleEncoded=${doubleEncoded.length}, has404=${has404}）`);
    for (const b of broken.slice(0, 40)) {
      console.error(`  [BROKEN:${b.kind}] ${b.file} -> ${b.ref} (${b.reason})`);
    }
    for (const d of doubleEncoded.slice(0, 20)) {
      console.error(`  [DOUBLE_ENCODE:${d.kind}] ${d.file} -> ${d.ref}`);
    }
    process.exit(1);
  }
  console.log('結果：PASS（0 意外斷鏈／缺 basePath／雙重編碼）');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
