import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets');
const MASTERS_ROOT = path.join(ROOT, '.private-review', 'masters');
const MASTER_CANON = path.join(MASTERS_ROOT, 'canon');
const MASTER_SCENES = path.join(MASTERS_ROOT, 'scenes');
const OUT_CANON = path.join(PUBLIC_ASSETS, 'canon');
const OUT_SCENES = path.join(PUBLIC_ASSETS, 'scenes');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const CONCURRENCY = 6;

async function dirExists(p) {
  try {
    return (await fs.stat(p)).isDirectory();
  } catch {
    return false;
  }
}

async function fileExists(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

async function walkFiles(dir) {
  if (!(await dirExists(dir))) return [];
  const out = [];
  const ents = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of ents) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await walkFiles(full)));
    } else if (ent.isFile()) {
      out.push(full);
    }
  }
  return out.sort();
}

async function runPool(items, worker, limit) {
  const results = [];
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const cur = idx++;
      if (cur >= items.length) break;
      results[cur] = await worker(items[cur]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function removeEmptyDirs(dir) {
  if (!(await dirExists(dir))) return;
  const ents = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of ents) {
    if (ent.isDirectory()) {
      await removeEmptyDirs(path.join(dir, ent.name));
    }
  }
  const left = await fs.readdir(dir);
  if (left.length === 0) {
    await fs.rmdir(dir);
  }
}

async function main() {
  const force = process.argv.includes('--force');
  const hasMasters = (await dirExists(MASTER_CANON)) || (await dirExists(MASTER_SCENES));

  if (!hasMasters) {
    // Clean CI checkout: verify committed public/assets contains WebP only (no PNG/JPG/JPEG)
    const pubFiles = await walkFiles(PUBLIC_ASSETS);
    const bad = pubFiles.filter((f) => /\.(png|jpe?g|avif|gif|bmp|tiff?)$/i.test(f));
    if (bad.length > 0) {
      console.error(`ERROR: public/assets contains non-WebP files in CI mode (${bad.length}):`);
      for (const b of bad.slice(0, 20)) console.error('  -', path.relative(ROOT, b));
      process.exit(1);
    }
    const webpCount = pubFiles.filter((f) => f.toLowerCase().endsWith('.webp')).length;
    console.log(`=== sync-webp-masters (CI 模式) ===`);
    console.log(`未偵測到 .private-review/masters/，沿用已提交之 ${webpCount} 個核准 WebP 資產（零非 WebP 檔案）。`);
    return;
  }

  const jobs = [];
  const expectedOut = new Set();

  for (const [srcRoot, dstRoot, quality] of [
    [MASTER_CANON, OUT_CANON, 92],
    [MASTER_SCENES, OUT_SCENES, 90],
  ]) {
    if (!(await dirExists(srcRoot))) continue;
    const files = await walkFiles(srcRoot);
    for (const src of files) {
      const ext = path.extname(src).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) continue;
      const rel = path.relative(srcRoot, src);
      // Skip 07_COVER_書衣封面 if accidentally placed in masters/canon
      if (rel.startsWith('07_COVER_')) continue;
      const dstRel = rel.replace(/\.[^.]+$/, '.webp');
      const dst = path.join(dstRoot, dstRel);
      expectedOut.add(dst);
      jobs.push({ src, dst, quality });
    }
  }

  let encoded = 0;
  let reused = 0;

  await runPool(
    jobs,
    async ({ src, dst, quality }) => {
      await fs.mkdir(path.dirname(dst), { recursive: true });
      const srcStat = await fs.stat(src);
      if (!force && (await fileExists(dst))) {
        const dstStat = await fs.stat(dst);
        if (dstStat.mtimeMs >= srcStat.mtimeMs) {
          reused++;
          return;
        }
      }
      // Preserve native resolution (NO resize / NO upscale)
      await sharp(src)
        .rotate()
        .webp({ quality, effort: 4 })
        .toFile(dst);
      encoded++;
    },
    CONCURRENCY,
  );

  // Remove any non-WebP or orphan files under public/assets/canon and public/assets/scenes
  let removed = 0;
  for (const dstRoot of [OUT_CANON, OUT_SCENES]) {
    const existing = await walkFiles(dstRoot);
    for (const f of existing) {
      if (!expectedOut.has(f)) {
        await fs.unlink(f);
        removed++;
      }
    }
    await removeEmptyDirs(dstRoot);
  }

  const totalBytes = await (async () => {
    let sum = 0;
    for (const f of expectedOut) {
      if (await fileExists(f)) sum += (await fs.stat(f)).size;
    }
    return sum;
  })();

  console.log(`=== sync-webp-masters (WebP-Only 發布管線完成) ===`);
  console.log(`核准母檔：${jobs.length}｜新轉檔：${encoded}｜沿用快取：${reused}｜清除舊／孤兒檔：${removed}`);
  console.log(`原生 WebP 總大小：${(totalBytes / (1024 * 1024)).toFixed(1)} MB（零人工放大、零非 WebP 殘留）`);
}

main().catch((err) => {
  console.error('sync-webp-masters failed:', err);
  process.exit(1);
});
