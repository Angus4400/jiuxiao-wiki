import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const EDITIONS_DIR = path.join(PUBLIC_DIR, 'assets', 'book-preview', 'editions');
const PRIVATE_MASTERS = path.join(ROOT, '.private-review', 'book-masters');
const PRIVATE_COVERS = path.join(ROOT, '.private-review', 'masters', 'covers');
const ROSTER_PATH = path.join(ROOT, 'src', 'data', 'chapter-roster-source.json');
const OUT_MANIFEST = path.join(ROOT, 'src', 'data', 'book-preview-manifest.json');
const OUT_PRIVATE_MD = path.join(ROOT, '.private-review', 'BOOK_ASSET_MANIFEST.md');

const MAIN_CROP = {
  back: { left: 0, top: 0, width: 1480, height: 2100 },
  spine: { left: 1480, top: 0, width: 240, height: 2100 },
  front: { left: 1720, top: 0, width: 1480, height: 2100 },
};

const PREQUEL_CROP = {
  back: { left: 0, top: 0, width: 2100, height: 3000 },
  spine: { left: 2100, top: 0, width: 286, height: 3000 },
  front: { left: 2386, top: 0, width: 2100, height: 3000 },
};

async function exists(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

async function sha256File(p) {
  const buf = await fs.readFile(p);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function writeWebp(srcPath, destPath, options = {}) {
  const { crop, maxWidth, quality = 95, smartSubsample = false } = options;
  let pipe = sharp(srcPath).rotate();
  if (crop) {
    pipe = pipe.extract(crop);
  }
  const metaBefore = crop ? { width: crop.width, height: crop.height } : await sharp(srcPath).metadata();
  if (maxWidth && metaBefore.width && metaBefore.width > maxWidth) {
    pipe = pipe.resize({ width: maxWidth, withoutEnlargement: true });
  }
  await pipe.webp({ quality, smartSubsample, effort: 4 }).toFile(destPath);
  const outMeta = await sharp(destPath).metadata();
  return { width: outMeta.width ?? 0, height: outMeta.height ?? 0 };
}

function makeMissingSurface(label = '待補正式裝幀') {
  return {
    available: false,
    imagePath: null,
    status: 'missing',
    statusLabel: label,
  };
}

// AR-07 / AR-10 / AR-11 authoritative cover specifications:
// - MAIN_01..09: author-confirmed full-wrap masters (3200x2100, R24..R27), cropped losslessly into front/spine/back
// - PRE_00..08: R03_P16 full-wrap masters (4486x3000)
// - PRE_09: R03_P16 A5 PDF verified front + back (MAD=0.000); spine & fullWrap honestly marked missing
// - PRE_10: R03_P28 A5 PDF verified P28R02 front + back (MAD=0.000), spine & fullWrap from pre_10_full.png
// - SEQ_01..02: finalized covers with official 4 surfaces
const VOLUME_SPECS = [
  { volumeId: 'PRE_00', series: 'prequel', vnum: 0, label: '前傳卷零', title: '雨城', ver: 'R03_P16', coverFile: 'COVER_PRE_00_雨城.png', fullMaster: 'prequel/pre_00_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_01', series: 'prequel', vnum: 1, label: '前傳卷一', title: '山河未定', ver: 'R03_P16', coverFile: 'COVER_PRE_01_山河未定.png', fullMaster: 'prequel/pre_01_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_02', series: 'prequel', vnum: 2, label: '前傳卷二', title: '天下初見', ver: 'R03_P16', coverFile: 'COVER_PRE_02_天下初見.png', fullMaster: 'prequel/pre_02_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_03', series: 'prequel', vnum: 3, label: '前傳卷三', title: '神話初醒', ver: 'R03_P16', coverFile: 'COVER_PRE_03_神話初醒.png', fullMaster: 'prequel/pre_03_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_04', series: 'prequel', vnum: 4, label: '前傳卷四', title: '山河易主', ver: 'R03_P16', coverFile: 'COVER_PRE_04_山河易主.png', fullMaster: 'prequel/pre_04_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_05', series: 'prequel', vnum: 5, label: '前傳卷五', title: '問鼎之前', ver: 'R03_P16', coverFile: 'COVER_PRE_05_問鼎之前.png', fullMaster: 'prequel/pre_05_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_06', series: 'prequel', vnum: 6, label: '前傳卷六', title: '太玄初立', ver: 'R03_P16', coverFile: 'COVER_PRE_06_太玄初立.png', fullMaster: 'prequel/pre_06_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_07', series: 'prequel', vnum: 7, label: '前傳卷七', title: '太玄盛世', ver: 'R03_P16', coverFile: 'COVER_PRE_07_太玄盛世.png', fullMaster: 'prequel/pre_07_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_08', series: 'prequel', vnum: 8, label: '前傳卷八', title: '諸神黃昏', ver: 'R02_P12/P16', coverFile: 'COVER_PRE_08_諸神黃昏.png', fullMaster: 'prequel/pre_08_full.png', crop: PREQUEL_CROP },
  { volumeId: 'PRE_09', series: 'prequel', vnum: 9, label: '前傳卷九', title: '帝君之死', ver: 'R03_P16', coverFile: 'COVER_PRE_09_帝君之死.png', backMaster: 'prequel/pre_09_back.png' },
  { volumeId: 'PRE_10', series: 'prequel', vnum: 10, label: '前傳卷十', title: '無名之雨', ver: 'R03_P28', frontMaster: 'prequel/pre_10_front.png', fullMaster: 'prequel/pre_10_full.png', backMaster: 'prequel/pre_10_back.png', crop: PREQUEL_CROP },
  // Main 1-9
  { volumeId: 'MAIN_01', series: 'main', vnum: 1, label: '正傳卷一', title: '江湖初逢', ver: 'Final R2 / R24', coverFile: 'COVER_MAIN_01_江湖初逢.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_02', series: 'main', vnum: 2, label: '正傳卷二', title: '暗影皇城', ver: 'Final R2 / R27', coverFile: 'COVER_MAIN_02_暗影皇城.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_03', series: 'main', vnum: 3, label: '正傳卷三', title: '滄海問天', ver: 'Final R2 / R25', coverFile: 'COVER_MAIN_03_滄海問天.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_04', series: 'main', vnum: 4, label: '正傳卷四', title: '北境悲歌', ver: 'Final R2 / R27', coverFile: 'COVER_MAIN_04_北境悲歌.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_05', series: 'main', vnum: 5, label: '正傳卷五', title: '百花凋零', ver: 'Final R2 / R24', coverFile: 'COVER_MAIN_05_百花凋零.jpg', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_06', series: 'main', vnum: 6, label: '正傳卷六', title: '天機弈局', ver: 'Final R2 / R27', coverFile: 'COVER_MAIN_06_天機弈局.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_07', series: 'main', vnum: 7, label: '正傳卷七', title: '佛魔一念', ver: 'Final R2 / R27', coverFile: 'COVER_MAIN_07_佛魔一念.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_08', series: 'main', vnum: 8, label: '正傳卷八', title: '九天無相', ver: 'Final R2 / R26', coverFile: 'COVER_MAIN_08_九天無相.png', isFullWrapLocal: true, crop: MAIN_CROP },
  { volumeId: 'MAIN_09', series: 'main', vnum: 9, label: '正傳卷九', title: '人間問天', ver: 'Final R2 / R24', coverFile: 'COVER_MAIN_09_人間問天.png', isFullWrapLocal: true, crop: MAIN_CROP },
  // Sequel 1-2
  { volumeId: 'SEQ_01', series: 'sequel', vnum: 1, label: '後傳卷一', title: '未寄之海', englishTitle: 'Undelivered', ver: 'v3_P09', coverFile: 'COVER_SEQ_01_未寄之海.png', spineMaster: 'sequel/seq_01_spine.png', backMaster: 'sequel/seq_01_back.png', fullMaster: 'sequel/seq_01_full.png' },
  { volumeId: 'SEQ_02', series: 'sequel', vnum: 2, label: '後傳卷二', title: '無鎖極北', englishTitle: 'Unchained North', ver: 'v2_霜界精修', coverFile: 'COVER_SEQ_02_無鎖極北.png', spineMaster: 'sequel/seq_02_spine.png', backMaster: 'sequel/seq_02_back.png', fullMaster: 'sequel/seq_02_full.png' },
];

const SERIES_LABELS = {
  prequel: '前傳（卷零–卷十）',
  main: '正傳（卷一–卷九）',
  sequel: '後傳（卷一–卷二）',
};

async function ensureSurface(srcPath, destRel, opts, prevSurface, forceRegen) {
  const destAbs = path.join(PUBLIC_DIR, destRel.replace(/^\/+/, ''));
  if (srcPath && (await exists(srcPath))) {
    const srcSha = await sha256File(srcPath);
    if (
      !forceRegen &&
      (await exists(destAbs)) &&
      prevSurface?.sourceSha256 === srcSha &&
      prevSurface?.quality === opts.quality
    ) {
      return prevSurface;
    }
    const { width, height } = await writeWebp(srcPath, destAbs, opts);
    return {
      available: true,
      imagePath: destRel,
      width,
      height,
      sourceSha256: srcSha,
      quality: opts.quality,
      ...(opts.crop ? { cropBox: opts.crop } : {}),
      status: 'approved',
      statusLabel: opts.statusLabel ?? '正式裝幀',
    };
  }
  // Clean CI checkout fallback: keep committed edition WebP if it exists
  if (await exists(destAbs)) {
    const meta = await sharp(destAbs).metadata();
    return {
      available: true,
      imagePath: destRel,
      width: meta.width ?? prevSurface?.width ?? 0,
      height: meta.height ?? prevSurface?.height ?? 0,
      ...(prevSurface?.sourceSha256 ? { sourceSha256: prevSurface.sourceSha256 } : {}),
      ...(prevSurface?.quality ? { quality: prevSurface.quality } : {}),
      ...(prevSurface?.cropBox ? { cropBox: prevSurface.cropBox } : {}),
      status: 'approved',
      statusLabel: prevSurface?.statusLabel ?? opts.statusLabel ?? '正式裝幀',
    };
  }
  return makeMissingSurface();
}

async function main() {
  await fs.mkdir(EDITIONS_DIR, { recursive: true });
  const forceRegen = process.argv.includes('--force');

  let prevManifest = { editions: [] };
  try {
    prevManifest = JSON.parse(await fs.readFile(OUT_MANIFEST, 'utf8'));
  } catch {}
  const prevById = new Map((prevManifest.editions ?? []).map((e) => [e.volumeId, e]));

  let roster = { volumes: [] };
  try {
    roster = JSON.parse(await fs.readFile(ROSTER_PATH, 'utf8'));
  } catch {}
  const rosterById = new Map((roster.volumes ?? []).map((v) => [v.volumeId, v]));

  const editions = [];

  for (const spec of VOLUME_SPECS) {
    const prev = prevById.get(spec.volumeId);
    const localCoverAbs = spec.coverFile ? path.join(PRIVATE_COVERS, spec.coverFile) : null;
    const frontSrc = spec.frontMaster ? path.join(PRIVATE_MASTERS, spec.frontMaster) : localCoverAbs;
    const fullSrc = spec.fullMaster ? path.join(PRIVATE_MASTERS, spec.fullMaster) : null;
    const spineSrc = spec.spineMaster ? path.join(PRIVATE_MASTERS, spec.spineMaster) : null;
    const backSrc = spec.backMaster ? path.join(PRIVATE_MASTERS, spec.backMaster) : null;

    let coverFront;
    let coverSpine;
    let coverBack;
    let coverFullWrap;

    if (spec.isFullWrapLocal) {
      // Main 1-9: private master IS the canonical 3200x2100 full-wrap PNG/JPG
      coverFullWrap = await ensureSurface(
        localCoverAbs,
        `/assets/book-preview/editions/${spec.volumeId}_full.webp`,
        { quality: 92, smartSubsample: false, statusLabel: '正式全展母稿' },
        prev?.coverFullWrap,
        forceRegen,
      );
      coverFront = await ensureSurface(
        localCoverAbs,
        `/assets/book-preview/editions/${spec.volumeId}_front.webp`,
        { crop: spec.crop.front, quality: 95, smartSubsample: false, statusLabel: '正式前封' },
        prev?.coverFront,
        forceRegen,
      );
      coverSpine = await ensureSurface(
        localCoverAbs,
        `/assets/book-preview/editions/${spec.volumeId}_spine.webp`,
        { crop: spec.crop.spine, quality: 95, smartSubsample: false, statusLabel: '正式書脊' },
        prev?.coverSpine,
        forceRegen,
      );
      coverBack = await ensureSurface(
        localCoverAbs,
        `/assets/book-preview/editions/${spec.volumeId}_back.webp`,
        { crop: spec.crop.back, quality: 95, smartSubsample: false, statusLabel: '正式封底' },
        prev?.coverBack,
        forceRegen,
      );
    } else {
      // Prequel & Sequel: high-detail WebP single-source editions
      coverFront = await ensureSurface(
        frontSrc,
        `/assets/book-preview/editions/${spec.volumeId}_front.webp`,
        { quality: 95, smartSubsample: false, statusLabel: '正式前封' },
        prev?.coverFront,
        forceRegen,
      );

      if (spec.volumeId === 'PRE_09') {
        // AR-10: PRE_09 verified against R03_P16 A5 PDF (front+back MAD=0.000); spine & fullWrap missing
        coverBack = await ensureSurface(
          backSrc,
          `/assets/book-preview/editions/${spec.volumeId}_back.webp`,
          { quality: 95, smartSubsample: false, statusLabel: '正式封底' },
          prev?.coverBack,
          forceRegen,
        );
        coverSpine = makeMissingSurface('待補正式裝幀（缺書脊母檔）');
        coverFullWrap = makeMissingSurface('待補正式裝幀（缺全展母檔）');
      } else if (spec.series === 'sequel') {
        coverSpine = await ensureSurface(
          spineSrc,
          `/assets/book-preview/editions/${spec.volumeId}_spine.webp`,
          { quality: 95, smartSubsample: false, statusLabel: '正式書脊' },
          prev?.coverSpine,
          forceRegen,
        );
        coverBack = await ensureSurface(
          backSrc,
          `/assets/book-preview/editions/${spec.volumeId}_back.webp`,
          { quality: 95, smartSubsample: false, statusLabel: '正式封底' },
          prev?.coverBack,
          forceRegen,
        );
        coverFullWrap = await ensureSurface(
          fullSrc,
          `/assets/book-preview/editions/${spec.volumeId}_full.webp`,
          { quality: 92, smartSubsample: false, statusLabel: '正式全展書衣' },
          prev?.coverFullWrap,
          forceRegen,
        );
      } else {
        // Prequel 0-8 and 10 (native resolution, zero downscale)
        coverSpine = await ensureSurface(
          fullSrc,
          `/assets/book-preview/editions/${spec.volumeId}_spine.webp`,
          { crop: spec.crop.spine, quality: 95, smartSubsample: false, statusLabel: '正式書脊' },
          prev?.coverSpine,
          forceRegen,
        );
        const backUseSeparate = backSrc && (await exists(backSrc));
        coverBack = await ensureSurface(
          backUseSeparate ? backSrc : fullSrc,
          `/assets/book-preview/editions/${spec.volumeId}_back.webp`,
          backUseSeparate
            ? { quality: 95, smartSubsample: false, statusLabel: '正式封底' }
            : { crop: spec.crop.back, quality: 95, smartSubsample: false, statusLabel: '正式封底' },
          prev?.coverBack,
          forceRegen,
        );
        coverFullWrap = await ensureSurface(
          fullSrc,
          `/assets/book-preview/editions/${spec.volumeId}_full.webp`,
          { quality: 92, smartSubsample: false, statusLabel: '正式全展書衣' },
          prev?.coverFullWrap,
          forceRegen,
        );
      }
    }

    const spineRatio =
      coverSpine.available && coverSpine.width && coverSpine.height
        ? Number((coverSpine.width / coverSpine.height).toFixed(4))
        : undefined;

    editions.push({
      volumeId: spec.volumeId,
      editionId: `${spec.volumeId}_${spec.ver.replace(/[^A-Za-z0-9]+/g, '_')}`,
      series: spec.series,
      seriesLabel: SERIES_LABELS[spec.series],
      volumeNumber: spec.vnum,
      volumeLabel: spec.label,
      volumeSlug: `vol-${String(spec.vnum).padStart(2, '0')}`,
      title: spec.title,
      ...(spec.englishTitle ? { englishTitle: spec.englishTitle } : {}),
      chapterCount: rosterById.get(spec.volumeId)?.chapterCount ?? 0,
      sourceVersion: spec.ver,
      approved: true,
      coverFront,
      coverSpine,
      coverBack,
      coverFullWrap,
      shelfAspectRatio: 0.705,
      ...(spineRatio ? { spineRatio } : {}),
    });
  }

  const manifest = {
    version: '1.1.0',
    totalVolumes: editions.length,
    editions,
  };
  await fs.writeFile(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  // Update private report markdown if .private-review exists
  if (await exists(path.join(PRIVATE_MASTERS, 'prequel', 'vol09_10_release_notes.md')) || await fs.stat(path.dirname(OUT_PRIVATE_MD)).then(() => true).catch(() => false)) {
    const lines = [
      '# 《九霄劍錄》22 冊書衣裝幀資產清冊（BOOK_ASSET_MANIFEST）',
      '',
      `總冊數：${editions.length}（前傳 11｜正傳 9｜後傳 2）｜全公開輸出：高質原生解析度 WebP（q95 正/背/脊、q92 全展）`,
      '',
      '| Volume ID | 書名 | 版本 | 正封 | 書脊 | 封底 | 全展書衣 | 正封來源 SHA-256 (前12碼) |',
      '|---|---|---|---|---|---|---|---|',
    ];
    for (const e of editions) {
      lines.push(
        `| \`${e.volumeId}\` | ${e.volumeLabel}《${e.title}》 | ${e.sourceVersion} | ${e.coverFront.available ? '✅' : '❌'} (${e.coverFront.width}×${e.coverFront.height}) | ${e.coverSpine.available ? `✅ (${e.coverSpine.width}×${e.coverSpine.height})` : '待補正式裝幀'} | ${e.coverBack.available ? `✅ (${e.coverBack.width}×${e.coverBack.height})` : '待補正式裝幀'} | ${e.coverFullWrap.available ? `✅ (${e.coverFullWrap.width}×${e.coverFullWrap.height})` : '待補正式裝幀'} | \`${(e.coverFront.sourceSha256 || '').slice(0, 12)}\` |`,
      );
    }
    await fs.writeFile(OUT_PRIVATE_MD, lines.join('\n') + '\n', 'utf8');
  }

  console.log(`=== 22 冊書衣 WebP 四面裝幀建置完成 ===`);
  console.log(`總冊數：${editions.length}｜輸出：${OUT_MANIFEST}`);
  const missingSurfaces = editions.flatMap((e) =>
    [
      !e.coverFront.available ? `${e.volumeId}.front` : null,
      !e.coverSpine.available ? `${e.volumeId}.spine` : null,
      !e.coverBack.available ? `${e.volumeId}.back` : null,
      !e.coverFullWrap.available ? `${e.volumeId}.fullWrap` : null,
    ].filter(Boolean),
  );
  console.log(`缺面（誠實標示待補正式裝幀）：${missingSurfaces.length > 0 ? missingSurfaces.join(', ') : '無'}`);
}

main().catch((err) => {
  console.error('sync_books failed:', err);
  process.exit(1);
});
