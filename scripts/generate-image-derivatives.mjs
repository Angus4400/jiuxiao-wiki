import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const DERIVED_DIR = path.join(PUBLIC_DIR, 'assets', 'derived');
const OUT_MANIFEST = path.join(ROOT, 'src', 'data', 'image-derivatives-manifest.json');

const SCAN_DIRS = [
  path.join(PUBLIC_DIR, 'assets', 'canon'),
  path.join(PUBLIC_DIR, 'assets', 'scenes'),
  path.join(PUBLIC_DIR, 'assets', 'book-preview', 'editions'),
];

const IMAGE_EXTS = new Set(['.webp']);
const CONCURRENCY = 6;

async function walkImages(dir) {
  let ents = [];
  try {
    ents = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const ent of ents) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await walkImages(full)));
    } else if (ent.isFile() && IMAGE_EXTS.has(path.extname(ent.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out.sort();
}

async function exists(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

function getTargetWidths(relWebPath, nativeWidth) {
  const isCoverOrWide =
    relWebPath.includes('/book-preview/') ||
    relWebPath.includes('/assets/scenes/') ||
    relWebPath.includes('_concept.');
  const isSpine = relWebPath.includes('_spine.');
  if (isSpine) {
    return [160, 320].filter((w) => w < nativeWidth);
  }
  const ladder = isCoverOrWide ? [320, 480, 640, 960, 1280] : [320, 480, 640, 960];
  return ladder.filter((w) => w < nativeWidth);
}

async function runPool(items, worker, limit) {
  const results = [];
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const current = idx++;
      if (current >= items.length) break;
      results[current] = await worker(items[current]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  await fs.mkdir(DERIVED_DIR, { recursive: true });
  const files = [];
  for (const dir of SCAN_DIRS) {
    files.push(...(await walkImages(dir)));
  }

  let prevManifest = { items: {} };
  try {
    prevManifest = JSON.parse(await fs.readFile(OUT_MANIFEST, 'utf8'));
  } catch {}

  const referencedFiles = new Set();
  let generatedCount = 0;
  let reusedCount = 0;

  const entries = await runPool(
    files,
    async (absPath) => {
      const relWebPath = '/' + path.relative(PUBLIC_DIR, absPath).split(path.sep).join('/');
      const buf = await fs.readFile(absPath);
      const sha12 = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
      const meta = await sharp(buf).metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      const format = meta.format ?? 'unknown';

      const isHighDetail =
        relWebPath.includes('/book-preview/') ||
        relWebPath.includes('_storycard.');
      const quality = isHighDetail ? 90 : 84;
      const targetWidths = getTargetWidths(relWebPath, width);

      const variants = [];
      for (const tw of targetWidths) {
        const outName = `${sha12}-w${tw}.webp`;
        const outAbs = path.join(DERIVED_DIR, outName);
        const outWeb = `/assets/derived/${outName}`;
        referencedFiles.add(outName);

        const prevVar = prevManifest.items?.[relWebPath]?.variants?.find(
          (v) => v.width === tw && v.path === outWeb,
        );
        if (prevVar && (await exists(outAbs))) {
          variants.push(prevVar);
          reusedCount++;
        } else {
          await sharp(buf)
            .rotate()
            .resize({ width: tw, withoutEnlargement: true })
            .webp({ quality, effort: 4 })
            .toFile(outAbs);
          const vMeta = await sharp(outAbs).metadata();
          const vStat = await fs.stat(outAbs);
          variants.push({
            width: vMeta.width ?? tw,
            height: vMeta.height ?? Math.round((height * tw) / Math.max(width, 1)),
            path: outWeb,
            bytes: vStat.size,
          });
          generatedCount++;
        }
      }

      return [
        relWebPath,
        {
          sha12,
          width,
          height,
          bytes: buf.length,
          format,
          variants,
        },
      ];
    },
    CONCURRENCY,
  );

  // Prune unreferenced derived files
  let pruned = 0;
  try {
    const existing = await fs.readdir(DERIVED_DIR);
    for (const fn of existing) {
      if (!referencedFiles.has(fn)) {
        await fs.unlink(path.join(DERIVED_DIR, fn));
        pruned++;
      }
    }
  } catch {}

  const sortedItems = {};
  for (const [k, v] of entries.sort((a, b) => a[0].localeCompare(b[0], 'en'))) {
    sortedItems[k] = v;
  }

  const manifest = {
    version: '1.0.0',
    items: sortedItems,
  };
  await fs.writeFile(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log(`=== 離線響應式 WebP 衍生圖管線完成 ===`);
  console.log(`來源母圖：${entries.length}｜新生成：${generatedCount}｜快取沿用：${reusedCount}｜清除孤兒：${pruned}`);
  console.log(`清單：${OUT_MANIFEST}`);
}

main().catch((err) => {
  console.error('generate-image-derivatives failed:', err);
  process.exit(1);
});
