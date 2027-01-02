import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src', 'data');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const PRIVATE_REVIEW_DIR = path.join(ROOT, '.private-review');
const BASE_URL = 'https://angus4400.github.io/jiuxiao-wiki';

const ROSTER_SRC_PATH = path.join(DATA_DIR, 'chapter-roster-source.json');
const INDEX_PATH = path.join(DATA_DIR, 'wiki-index.json');
const SCENES_PATH = path.join(DATA_DIR, 'scenes_manifest.json');
const BOOKS_PATH = path.join(DATA_DIR, 'book-preview-manifest.json');
const GRAPH_PATH = path.join(DATA_DIR, 'graph-data.json');
const PRIVATE_CSV_PATH = path.join(PRIVATE_REVIEW_DIR, 'canon-sources', 'scene_index_95.csv');

const OUT_ROSTER = path.join(DATA_DIR, 'chapter-roster.json');
const OUT_COVERAGE = path.join(DATA_DIR, 'chapter-scene-coverage.json');
const OUT_SEARCH = path.join(PUBLIC_DATA_DIR, 'search-index.json');
const OUT_GRAPH = path.join(PUBLIC_DATA_DIR, 'graph-public.json');
const OUT_ROBOTS = path.join(ROOT, 'public', 'robots.txt');
const OUT_SITEMAP = path.join(ROOT, 'public', 'sitemap.xml');
const OUT_PRIVATE_COVERAGE = path.join(PRIVATE_REVIEW_DIR, 'CHAPTER_SCENE_COVERAGE.md');

const SERIES_LABEL = {
  prequel: '前傳',
  main: '正傳',
  sequel: '後傳',
};

const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function normalizeSearchToken(raw) {
  if (!raw) return '';
  return String(raw)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_・｜／/.,:;'"`()（）「」『』《》〈〉、，。！？：；]+/g, '');
}

function deriveEntrySpoilerTier(entry) {
  if (entry.assetStatus === 'LEGACY' || entry.id === 'CHAR_100') return 'safe';
  const eras = entry.era ?? [];
  const hasPre = eras.some((e) => e.includes('前傳') || e.includes('太玄'));
  const hasMain = eras.some((e) => e.includes('正傳'));
  const hasSeq = eras.some((e) => e.includes('後傳'));
  if (hasSeq && !hasMain && !hasPre) return 'sequel';
  if (hasMain && !hasPre) return 'main';
  if (hasPre && !hasMain && !hasSeq) return 'prequel';
  return 'safe';
}

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseChapterRangeFromText(chText) {
  if (!chText) return [];
  const nums = new Set();
  const rangeMatch = chText.match(/第\s*(\d+)\s*[–\-~至到]\s*(\d+)\s*章/);
  if (rangeMatch) {
    const a = Number.parseInt(rangeMatch[1], 10);
    const b = Number.parseInt(rangeMatch[2], 10);
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) nums.add(i);
    return [...nums];
  }
  const singleMatch = chText.match(/第\s*(\d+)\s*章/);
  if (singleMatch) nums.add(Number.parseInt(singleMatch[1], 10));
  if (/序章/.test(chText)) nums.add(0);
  return [...nums];
}

async function readPrivateCandidateCounts() {
  try {
    const raw = await fs.readFile(PRIVATE_CSV_PATH, 'utf8');
    const clean = raw.replace(/^\uFEFF/, '');
    const lines = clean.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return null;
    const rows = lines.slice(1).map(parseCsvLine);
    const bySeries = { prequel: 0, main: 0, sequel: 0 };
    const byVolTitle = new Map();
    const byFileSha = new Set();
    for (const r of rows) {
      const seriesRaw = (r[0] ?? '').trim();
      const volTitle = (r[1] ?? '').trim();
      const sha = (r[8] ?? '').trim();
      const res = (r[9] ?? '').trim();
      if (sha) byFileSha.add(sha);
      const sKey = seriesRaw.includes('前傳') ? 'prequel' : seriesRaw.includes('後傳') ? 'sequel' : 'main';
      bySeries[sKey]++;
      const prev = byVolTitle.get(volTitle) ?? { total: 0, pass: 0, keep: 0 };
      prev.total++;
      if (res.includes('PASS')) prev.pass++;
      if (res.includes('沿用')) prev.keep++;
      byVolTitle.set(volTitle, prev);
    }
    return { totalRows: rows.length, uniqueShaCount: byFileSha.size, bySeries, byVolTitle };
  } catch {
    return null;
  }
}

async function main() {
  await fs.mkdir(PUBLIC_DATA_DIR, { recursive: true });

  const rosterSrc = JSON.parse(await fs.readFile(ROSTER_SRC_PATH, 'utf8'));
  const index = JSON.parse(await fs.readFile(INDEX_PATH, 'utf8'));
  const scenesManifest = JSON.parse(await fs.readFile(SCENES_PATH, 'utf8'));
  const booksManifest = JSON.parse(await fs.readFile(BOOKS_PATH, 'utf8'));
  const graphData = JSON.parse(await fs.readFile(GRAPH_PATH, 'utf8'));

  const bookByVolId = new Map((booksManifest.editions ?? []).map((e) => [e.volumeId, e]));
  const entryById = new Map((index.entries ?? []).map((e) => [e.id.toUpperCase(), e]));

  // Group available scenes by volumeId + chapterNumber (and remember first chapter using each sceneId)
  const availableScenes = (scenesManifest.scenes ?? []).filter((s) => s.status === 'available');
  const scenesByVolAndCh = new Map();
  const locRefScenesByVol = new Map();

  for (const s of availableScenes) {
    const vid = s.volumeId;
    if (!vid) continue;
    const chNums =
      s.chapterNumber !== undefined
        ? (() => {
            const range = parseChapterRangeFromText(s.chapter);
            return range.length > 1 ? range : [s.chapterNumber];
          })()
        : parseChapterRangeFromText(s.chapter);

    if (s.role === 'location_ref' || chNums.length === 0) {
      const list = locRefScenesByVol.get(vid) ?? [];
      list.push(s);
      locRefScenesByVol.set(vid, list);
      continue;
    }

    for (const chn of chNums) {
      const key = `${vid}::${chn}`;
      const list = scenesByVolAndCh.get(key) ?? [];
      list.push(s);
      scenesByVolAndCh.set(key, list);
    }
  }

  // Build flat chapter list for prev/next navigation across series
  const flatChapters = [];
  for (const v of rosterSrc.volumes ?? []) {
    for (const ch of v.chapters ?? []) {
      flatChapters.push({ volume: v, chapter: ch });
    }
  }

  const volumesOut = [];
  const usedUniqueSceneIdsGlobal = new Set();
  const firstChapterBySceneId = new Map();
  let totalCoveredChapters = 0;
  let totalSharedChapters = 0;
  let totalLocRefOnlyChapters = 0;
  let totalMissingChapters = 0;

  let flatIdx = 0;
  const volList = rosterSrc.volumes ?? [];
  for (let vi = 0; vi < volList.length; vi++) {
    const v = volList[vi];
    const book = bookByVolId.get(v.volumeId);
    const numLabel = CN_NUM[v.volumeNumber] ?? String(v.volumeNumber);
    const volLabel =
      book?.volumeLabel ??
      (v.series === 'prequel'
        ? v.volumeNumber === 0
          ? '前傳卷零'
          : `前傳卷${numLabel}`
        : v.series === 'sequel'
          ? `後傳卷${numLabel}`
          : `正傳卷${numLabel}`);

    const prevVol = volList[vi - 1] && volList[vi - 1].series === v.series ? volList[vi - 1] : null;
    const nextVol = volList[vi + 1] && volList[vi + 1].series === v.series ? volList[vi + 1] : null;

    const chaptersOut = [];
    let volCovered = 0;
    let volShared = 0;
    let volLocRef = 0;
    let volMissing = 0;
    const volUniqueScenes = new Set();

    const chList = v.chapters ?? [];
    for (let ci = 0; ci < chList.length; ci++) {
      const ch = chList[ci];
      const href = `/${v.series}/${v.volumeSlug}/${ch.slug}/`;
      const prevFlat = flatChapters[flatIdx - 1];
      const nextFlat = flatChapters[flatIdx + 1];
      const prevHref = prevFlat ? `/${prevFlat.volume.series}/${prevFlat.volume.volumeSlug}/${prevFlat.chapter.slug}/` : null;
      const prevLabel = prevFlat ? `${prevFlat.chapter.chapterLabel} ${prevFlat.chapter.chapterTitle}` : null;
      const nextHref = nextFlat ? `/${nextFlat.volume.series}/${nextFlat.volume.volumeSlug}/${nextFlat.chapter.slug}/` : null;
      const nextLabel = nextFlat ? `${nextFlat.chapter.chapterLabel} ${nextFlat.chapter.chapterTitle}` : null;

      const matchKey = `${v.volumeId}::${ch.chapterNumber}`;
      const matched = scenesByVolAndCh.get(matchKey) ?? [];
      const approvedStory = matched.filter((s) => s.approvalStatus === 'approved_story_scene' || s.role === 'primary');
      const sortedPrimary = approvedStory.sort((a, b) => a.chapterOrder - b.chapterOrder || a.filename.localeCompare(b.filename, 'zh-HK'));

      let primarySceneId = null;
      let alternateSceneIds = [];
      let locationRefIds = [];
      let sharedSceneFromChapterId = null;
      let sceneStatus = 'missing';

      if (sortedPrimary.length > 0) {
        const primary = sortedPrimary[0];
        primarySceneId = primary.id;
        alternateSceneIds = sortedPrimary.slice(1).map((s) => s.id);
        if (firstChapterBySceneId.has(primary.id)) {
          sharedSceneFromChapterId = firstChapterBySceneId.get(primary.id);
          volShared++;
          totalSharedChapters++;
        } else {
          firstChapterBySceneId.set(primary.id, ch.chapterId);
        }
        volUniqueScenes.add(primary.id);
        usedUniqueSceneIdsGlobal.add(primary.id);
        sceneStatus = 'approved_story_scene';
        volCovered++;
        totalCoveredChapters++;
      } else {
        const locRefs = matched.filter((s) => s.role === 'location_ref');
        if (locRefs.length > 0) {
          locationRefIds = locRefs.map((s) => s.id);
          sceneStatus = 'location_reference';
          volLocRef++;
          totalLocRefOnlyChapters++;
        } else {
          sceneStatus = 'missing';
          volMissing++;
          totalMissingChapters++;
        }
      }

      // Collect linked wiki IDs from matched scenes
      const linkedSet = new Set();
      for (const s of matched) {
        if (s.linkedId && entryById.has(s.linkedId.toUpperCase())) {
          linkedSet.add(s.linkedId.toUpperCase());
        }
      }

      chaptersOut.push({
        chapterId: ch.chapterId,
        volumeId: v.volumeId,
        series: v.series,
        volumeNumber: v.volumeNumber,
        volumeSlug: v.volumeSlug,
        volumeTitle: v.title,
        chapterNumber: ch.chapterNumber,
        chapterLabel: ch.chapterLabel,
        chapterTitle: ch.chapterTitle,
        slug: ch.slug,
        href,
        spoilerTier: ch.spoilerTier ?? (v.series === 'sequel' ? 'sequel' : v.series === 'main' ? 'main' : 'prequel'),
        primarySceneId,
        alternateSceneIds,
        locationRefIds,
        sharedSceneFromChapterId,
        sceneStatus,
        linkedEntryIds: [...linkedSet].sort(),
        prevHref,
        prevLabel,
        nextHref,
        nextLabel,
      });

      flatIdx++;
    }

    // Add volume-level location reference count if any
    const volLevelLocRefs = (locRefScenesByVol.get(v.volumeId) ?? []).length;

    volumesOut.push({
      volumeId: v.volumeId,
      series: v.series,
      volumeNumber: v.volumeNumber,
      volumeSlug: v.volumeSlug,
      volumeLabel: volLabel,
      title: v.title,
      ...(v.englishTitle ? { englishTitle: v.englishTitle } : {}),
      href: `/${v.series}/${v.volumeSlug}/`,
      chapterCount: chList.length,
      coveredCount: volCovered,
      sharedCount: volShared,
      uniqueSceneCount: volUniqueScenes.size,
      locationRefCount: volLocRef || volLevelLocRefs,
      missingCount: volMissing,
      prevHref: prevVol ? `/${prevVol.series}/${prevVol.volumeSlug}/` : null,
      nextHref: nextVol ? `/${nextVol.series}/${nextVol.volumeSlug}/` : null,
      chapters: chaptersOut,
    });
  }

  const totalChapters = flatChapters.length;
  const rosterManifest = {
    version: '1.0.0',
    totalVolumes: volumesOut.length,
    totalChapters,
    coveredChapters: totalCoveredChapters,
    sharedChapters: totalSharedChapters,
    uniqueSceneAssets: usedUniqueSceneIdsGlobal.size,
    volumes: volumesOut,
  };

  // Series summary coverage (strictly distinguishing published primary vs shared vs locRef vs missing)
  const bySeries = { prequel: { volumes: 0, chapters: 0, coveredPrimary: 0, shared: 0, uniqueAssets: 0, locationRefOnly: 0, missing: 0 }, main: { volumes: 0, chapters: 0, coveredPrimary: 0, shared: 0, uniqueAssets: 0, locationRefOnly: 0, missing: 0 }, sequel: { volumes: 0, chapters: 0, coveredPrimary: 0, shared: 0, uniqueAssets: 0, locationRefOnly: 0, missing: 0 } };
  for (const v of volumesOut) {
    const bucket = bySeries[v.series];
    bucket.volumes++;
    bucket.chapters += v.chapterCount;
    bucket.coveredPrimary += v.coveredCount;
    bucket.shared += v.sharedCount;
    bucket.uniqueAssets += v.uniqueSceneCount;
    bucket.locationRefOnly += v.locationRefCount;
    bucket.missing += v.missingCount;
  }

  const coverageManifest = {
    version: '1.0.0',
    totalVolumes: volumesOut.length,
    totalChapters,
    publishedPrimaryChapters: totalCoveredChapters,
    sharedAcrossChapters: totalSharedChapters,
    uniquePublishedPrimaryAssets: usedUniqueSceneIdsGlobal.size,
    locationReferenceOnlyChapters: totalLocRefOnlyChapters,
    missingPrimaryChapters: totalMissingChapters,
    bySeries,
    volumes: volumesOut.map((v) => ({
      volumeId: v.volumeId,
      series: v.series,
      volumeLabel: v.volumeLabel,
      title: v.title,
      href: v.href,
      chapterCount: v.chapterCount,
      coveredCount: v.coveredCount,
      sharedCount: v.sharedCount,
      uniqueSceneCount: v.uniqueSceneCount,
      locationRefCount: v.locationRefCount,
      missingCount: v.missingCount,
    })),
  };

  // Build unified public search-index.json (safeText vs tier-gated spoilerText!)
  const searchItems = [];

  // 1) Wiki Entries (public only, exclude legacy text spoofing)
  for (const e of index.entries ?? []) {
    const tier = deriveEntrySpoilerTier(e);
    const safeDesc = e.safeSummary ?? e.summary ?? '';
    const extraSafe = [e.id, e.legacyId, e.modelCode, e.englishName, e.codename, e.group, ...(e.aliases ?? []), ...(e.tags ?? [])]
      .filter(Boolean)
      .join(' ');
    const spoilerText =
      e.summary && e.summary !== safeDesc
        ? `${e.summary} ${(e.plainText ?? '').slice(0, 600)}`
        : (e.plainText ?? '').slice(0, 400);

    searchItems.push({
      kind: 'entry',
      id: e.id,
      title: e.name,
      subtitle: `${e.group}・${e.id}`,
      href: `/entry/${e.id}/`,
      category: e.category,
      era: e.era ?? [],
      tags: e.tags ?? [],
      aliases: e.aliases ?? [],
      assetStatus: e.assetStatus ?? 'MISSING',
      spoilerTier: tier,
      safeText: `${e.name} ${extraSafe} ${safeDesc}`.slice(0, 480),
      spoilerText,
      searchKey: normalizeSearchToken(`${e.id} ${e.modelCode ?? ''} ${e.name} ${e.englishName ?? ''} ${(e.aliases ?? []).join(' ')}`),
    });
  }

  // 2) Volumes (22)
  for (const v of volumesOut) {
    searchItems.push({
      kind: 'volume',
      id: v.volumeId,
      title: `${v.volumeLabel}《${v.title}》`,
      subtitle: `${SERIES_LABEL[v.series]}卷冊・共 ${v.chapterCount} 章`,
      href: v.href,
      category: 'volume',
      era: [SERIES_LABEL[v.series]],
      volumeId: v.volumeId,
      tags: [SERIES_LABEL[v.series]],
      aliases: v.englishTitle ? [v.englishTitle] : [],
      spoilerTier: 'safe',
      safeText: `${v.volumeId} ${v.volumeLabel} ${v.title} ${v.englishTitle ?? ''}`,
      spoilerText: '',
      searchKey: normalizeSearchToken(`${v.volumeId} ${v.volumeLabel} ${v.title} ${v.englishTitle ?? ''}`),
    });
  }

  // 3) Chapters (534)
  for (const v of volumesOut) {
    for (const ch of v.chapters) {
      searchItems.push({
        kind: 'chapter',
        id: ch.chapterId,
        title: `${v.volumeLabel} ${ch.chapterLabel}〈${ch.chapterTitle}〉`,
        subtitle: `卷冊《${v.title}》・${ch.sceneStatus === 'approved_story_scene' ? '已配場景' : ch.sceneStatus === 'location_reference' ? '地點參考' : '待繪製'}`,
        href: ch.href,
        category: 'chapter',
        era: [SERIES_LABEL[v.series]],
        volumeId: v.volumeId,
        chapterId: ch.chapterId,
        tags: [],
        aliases: [],
        spoilerTier: ch.spoilerTier,
        safeText: `${ch.chapterId} ${v.volumeLabel} ${ch.chapterLabel}`,
        spoilerText: `${ch.chapterTitle} ${v.title}`,
        searchKey: normalizeSearchToken(`${ch.chapterId} ${v.volumeLabel} ${ch.chapterLabel} ${ch.chapterTitle}`),
      });
    }
  }

  // 4) Approved Scenes (available only)
  for (const s of availableScenes) {
    const eraSeries = s.era === 'prequel' ? '前傳' : s.era === 'main' ? '正傳' : '後傳';
    searchItems.push({
      kind: 'scene',
      id: s.id,
      title: s.title,
      subtitle: `${s.eraLabel}${s.chapter ? `・${s.chapter}` : ''}`,
      href: `/scenes/?era=${s.era}&scene=${encodeURIComponent(s.id)}`,
      category: 'scene',
      era: [eraSeries],
      volumeId: s.volumeId,
      tags: s.linkedId ? [s.linkedId] : [],
      aliases: s.linkedEntryName ? [s.linkedEntryName] : [],
      spoilerTier: s.spoilerTier ?? 'main',
      safeText: `${s.id} ${s.eraLabel} ${s.linkedId ?? ''}`,
      spoilerText: `${s.title} ${s.chapter ?? ''} ${s.caption ?? ''}`.slice(0, 320),
      searchKey: normalizeSearchToken(`${s.id} ${s.title} ${s.linkedId ?? ''} ${s.linkedEntryName ?? ''}`),
    });
  }

  // 5) Artifact Gallery visuals
  for (const a of index.artifacts ?? []) {
    searchItems.push({
      kind: 'artifact',
      id: a.id,
      title: a.title,
      subtitle: `${a.groupLabel}・${a.ownerLabel}`,
      href: a.linkedEntryId ? `/entry/${a.linkedEntryId}/` : '/?category=item',
      category: 'artifact',
      era: [a.eraLabel],
      tags: a.ownerIds ?? [],
      aliases: [],
      spoilerTier: 'safe',
      safeText: `${a.id} ${a.title} ${a.groupLabel} ${a.ownerLabel} ${a.caption ?? ''}`.slice(0, 320),
      spoilerText: '',
      searchKey: normalizeSearchToken(`${a.id} ${a.title} ${a.ownerLabel}`),
    });
  }

  const searchIndex = {
    version: '1.0.0',
    totalItems: searchItems.length,
    items: searchItems,
  };

  // Build public graph-public.json (enriched with faction, status, assetStatus, spoilerTier)
  const publicGraphNodes = (graphData.nodes ?? []).map((n) => {
    const e = entryById.get(n.id.toUpperCase());
    return {
      ...n,
      faction: e?.faction ?? '',
      assetStatus: e?.assetStatus ?? 'MISSING',
      spoilerTier: e ? deriveEntrySpoilerTier(e) : 'safe',
      safeSummary: e?.safeSummary ?? n.safeSummary ?? n.summary,
    };
  });
  const publicGraph = {
    version: '1.0.0',
    nodes: publicGraphNodes,
    links: graphData.links ?? [],
  };

  // Build robots.txt & sitemap.xml (public indexable URLs only)
  const robotsTxt = [
    'User-agent: *',
    'Allow: /',
    `Sitemap: ${BASE_URL}/sitemap.xml`,
    '',
  ].join('\n');

  const urls = [
    `${BASE_URL}/`,
    `${BASE_URL}/prequel/`,
    `${BASE_URL}/main/`,
    `${BASE_URL}/sequel/`,
    `${BASE_URL}/codex/`,
    `${BASE_URL}/scenes/`,
    `${BASE_URL}/graph/`,
    `${BASE_URL}/timeline/`,
    ...volumesOut.map((v) => `${BASE_URL}${v.href}`),
    ...volumesOut.flatMap((v) => v.chapters.map((c) => `${BASE_URL}${c.href}`)),
    ...(index.entries ?? []).map((e) => `${BASE_URL}/entry/${e.id}/`),
  ];

  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${xmlEscape(u)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

  await fs.writeFile(OUT_ROSTER, JSON.stringify(rosterManifest, null, 2) + '\n', 'utf8');
  await fs.writeFile(OUT_COVERAGE, JSON.stringify(coverageManifest, null, 2) + '\n', 'utf8');
  await fs.writeFile(OUT_SEARCH, JSON.stringify(searchIndex) + '\n', 'utf8');
  await fs.writeFile(OUT_GRAPH, JSON.stringify(publicGraph) + '\n', 'utf8');
  await fs.writeFile(OUT_ROBOTS, robotsTxt, 'utf8');
  await fs.writeFile(OUT_SITEMAP, sitemapXml, 'utf8');

  // Private coverage markdown report (kept strictly inside .private-review/)
  try {
    const statPriv = await fs.stat(PRIVATE_REVIEW_DIR);
    if (statPriv.isDirectory()) {
      const csvStats = await readPrivateCandidateCounts();
      const lines = [
        '# 《九霄劍錄》22 冊章節與電影場景覆蓋清冊（CHAPTER_SCENE_COVERAGE）',
        '',
        '> 本報告嚴格區分「公開已入庫並核定之正式劇情圖」、「跨章共用圖」、「地點概念參考圖」、「未同步候選圖（不計入完成量）」與「缺圖待繪」。',
        '',
        `- **總卷冊**：${volumesOut.length} 冊（前傳 11｜正傳 9｜後傳 2）`,
        `- **總章數**：${totalChapters} 章（前傳 ${bySeries.prequel.chapters}｜正傳 ${bySeries.main.chapters}｜後傳 ${bySeries.sequel.chapters}）`,
        `- **公開已核定劇情主圖覆蓋章數**：${totalCoveredChapters} / ${totalChapters}（其中跨章共用 ${totalSharedChapters} 章；獨立主圖檔 ${usedUniqueSceneIdsGlobal.size} 張）`,
        `- **僅地點概念參考章數**：${totalLocRefOnlyChapters}`,
        `- **公開缺圖待繪章數**：${totalMissingChapters}`,
      ];
      if (csvStats) {
        lines.push(
          '',
          '## 私有 Drive 候選索引快照（`scene_index_95.csv`，未自動公開／不計入公開完成數）',
          '',
          `- 索引總列數：**${csvStats.totalRows}**（唯一 SHA-256 記錄數：**${csvStats.uniqueShaCount}**）`,
          `- 分系列列數：前傳 ${csvStats.bySeries.prequel}｜正傳 ${csvStats.bySeries.main}｜後傳 ${csvStats.bySeries.sequel}`,
        );
      }
      lines.push(
        '',
        '## 各卷明細',
        '',
        '| Volume ID | 書系 | 卷冊 | 章數 | 已配劇情主圖章 | 跨章共用 | 獨立主圖 | 缺圖待繪 | Drive 候選列（僅參考） |',
        '| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |',
      );
      for (const v of volumesOut) {
        const csvVol = csvStats?.byVolTitle.get(v.title);
        lines.push(
          `| \`${v.volumeId}\` | ${SERIES_LABEL[v.series]} | ${v.volumeLabel}《${v.title}》 | ${v.chapterCount} | ${v.coveredCount} | ${v.sharedCount} | ${v.uniqueSceneCount} | ${v.missingCount} | ${csvVol ? `${csvVol.total}（PASS ${csvVol.pass}）` : '—'} |`,
        );
      }
      lines.push(
        '',
        '## 跨章共用場景明細（sharedSceneFromChapterId）',
        '',
      );
      const sharedRows = volumesOut.flatMap((v) =>
        v.chapters
          .filter((c) => c.sharedSceneFromChapterId)
          .map((c) => `- \`${c.chapterId}\` (${v.volumeLabel} ${c.chapterLabel}〈${c.chapterTitle}〉) ← 共用自 \`${c.sharedSceneFromChapterId}\`（\`${c.primarySceneId}\`）`),
      );
      lines.push(...(sharedRows.length ? sharedRows : ['- 無跨章共用場景。']), '');
      await fs.writeFile(OUT_PRIVATE_COVERAGE, lines.join('\n'), 'utf8');
    }
  } catch {}

  console.log('=== 章節總索引、搜尋索引與公開圖譜建置完成 ===');
  console.log(
    `卷冊：${volumesOut.length}｜章節：${totalChapters}（劇情主圖覆蓋 ${totalCoveredChapters}，獨立圖 ${usedUniqueSceneIdsGlobal.size}，共用 ${totalSharedChapters}，缺圖 ${totalMissingChapters}）`,
  );
  console.log(`統一搜尋筆數：${searchItems.length}｜公開圖譜節點／連線：${publicGraph.nodes.length}/${publicGraph.links.length}｜Sitemap URLs：${urls.length}`);
}

main().catch((err) => {
  console.error('sync_chapters_and_search failed:', err);
  process.exit(1);
});
