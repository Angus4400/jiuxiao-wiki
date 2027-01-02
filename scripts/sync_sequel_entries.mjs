import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src', 'data');
const INDEX_PATH = path.join(DATA_DIR, 'wiki-index.json');
const GRAPH_PATH = path.join(DATA_DIR, 'graph-data.json');
const MANIFEST_PATH = path.join(DATA_DIR, 'build-manifest.json');
const SEED_PATH = path.join(DATA_DIR, 'sequel_seed_entries.json');

const PILLAR_ORDER = {
  character: 1,
  creature: 2,
  asi: 3,
  mech: 4,
  featured_character: 5,
  location: 6,
  myriad_life: 7,
  polity: 8,
  item: 9,
  martial_art: 10,
  chronicle: 11,
  construct: 12,
};

const PILLAR_COLORS = {
  character: '#C5A059',
  creature: '#D15244',
  asi: '#4AA8BC',
  mech: '#6BA68A',
  featured_character: '#C48F56',
  location: '#5C7FA8',
  myriad_life: '#40B59A',
  polity: '#A470B8',
  item: '#CC7D62',
  martial_art: '#CF6484',
  chronicle: '#8AA85E',
  construct: '#7A8C99',
};

const LOCKED_ERAS = ['太玄紀元', '前傳', '正傳', '外傳', '後傳'];

async function main() {
  const index = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
  const graph = JSON.parse(await readFile(GRAPH_PATH, 'utf8'));
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  const seed = JSON.parse(await readFile(SEED_PATH, 'utf8'));

  const entryById = new Map(index.entries.map((e) => [e.id.toUpperCase(), e]));
  let enrichedCount = 0;
  let addedCount = 0;

  // 1. Non-destructively enrich cross-era entries with "後傳" tag
  for (const id of seed.eraEnrichmentIds ?? []) {
    const entry = entryById.get(id.toUpperCase());
    if (!entry) continue;
    if (!Array.isArray(entry.era)) entry.era = [];
    if (!entry.era.includes('後傳')) {
      entry.era.push('後傳');
      enrichedCount++;
    }
  }

  // 2. Add missing sequel seed entries (NEVER overwrite existing entries)
  for (const rawEntry of seed.entries ?? []) {
    const upperId = rawEntry.id.toUpperCase();
    if (entryById.has(upperId)) {
      continue;
    }
    const fullEntry = {
      aliases: [],
      attributes: [],
      palette: [],
      tags: [],
      sources: [],
      imagePath: null,
      storycardPath: null,
      imageMissing: true,
      outgoingLinks: [],
      backlinks: [],
      plainText: [
        rawEntry.name,
        ...(rawEntry.aliases ?? []),
        rawEntry.summary ?? '',
        ...(rawEntry.tags ?? []),
        rawEntry.faction ?? '',
        rawEntry.region ?? '',
      ]
        .filter(Boolean)
        .join(' '),
      sourceFolder: 'sequel_seed',
      ...rawEntry,
    };
    index.entries.push(fullEntry);
    entryById.set(upperId, fullEntry);
    addedCount++;
  }

  // 3. Recompute deterministic sort order
  index.entries.sort((a, b) => {
    const pa = PILLAR_ORDER[a.category] ?? 99;
    const pb = PILLAR_ORDER[b.category] ?? 99;
    if (pa !== pb) return pa - pb;
    if (a.seat !== undefined && b.seat !== undefined && a.seat !== b.seat) {
      return a.seat - b.seat;
    }
    return a.id.localeCompare(b.id, 'en');
  });

  // 4. Recompute countsByPillar, pillars, eras, tags, totalEntries
  const countsByPillar = {};
  const eraCountMap = new Map(LOCKED_ERAS.map((e) => [e, 0]));
  const tagCountMap = new Map();

  for (const entry of index.entries) {
    countsByPillar[entry.category] = (countsByPillar[entry.category] ?? 0) + 1;
    for (const era of entry.era ?? []) {
      eraCountMap.set(era, (eraCountMap.get(era) ?? 0) + 1);
    }
    for (const tag of entry.tags ?? []) {
      tagCountMap.set(tag, (tagCountMap.get(tag) ?? 0) + 1);
    }
    for (const attr of entry.attributes ?? []) {
      tagCountMap.set(attr, (tagCountMap.get(attr) ?? 0) + 1);
    }
  }

  index.totalEntries = index.entries.length;
  index.pillars = index.pillars.map((p) => ({
    ...p,
    count: countsByPillar[p.key] ?? 0,
  }));
  index.eras = [...eraCountMap.entries()].map(([era, count]) => ({ era, count }));
  index.tags = [...tagCountMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-HK'));

  // 5. Sync graph nodes & links non-destructively
  const nodeMap = new Map(graph.nodes.map((n) => [n.id.toUpperCase(), n]));
  const edgeKeys = new Set(
    graph.links.map((l) => {
      const s = typeof l.source === 'string' ? l.source : l.source.id;
      const t = typeof l.target === 'string' ? l.target : l.target.id;
      return [s.toUpperCase(), t.toUpperCase()].sort().join('::');
    }),
  );

  for (const entry of index.entries) {
    const upperId = entry.id.toUpperCase();
    const existingNode = nodeMap.get(upperId);
    if (existingNode) {
      existingNode.era = entry.era;
      existingNode.imagePath = entry.imagePath;
    } else {
      const newNode = {
        id: entry.id,
        name: entry.name,
        category: entry.category,
        group: entry.group,
        era: entry.era,
        summary: entry.summary,
        degree: 0,
        monogram: entry.monogram,
        imagePath: entry.imagePath,
        color: PILLAR_COLORS[entry.category] ?? '#C5A059',
      };
      graph.nodes.push(newNode);
      nodeMap.set(upperId, newNode);
    }
  }

  // Add links for newly seeded entries and backlinks (only if target exists)
  for (const rawEntry of seed.entries ?? []) {
    const src = entryById.get(rawEntry.id.toUpperCase());
    if (!src) continue;
    for (const out of rawEntry.outgoingLinks ?? []) {
      const tgt = entryById.get(out.targetId.toUpperCase());
      if (!tgt || tgt.id === src.id) continue;
      const key = [src.id.toUpperCase(), tgt.id.toUpperCase()].sort().join('::');
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        graph.links.push({ source: src.id, target: tgt.id, kind: 'wikilink' });
      }
      if (!tgt.backlinks.some((b) => b.sourceId === src.id)) {
        tgt.backlinks.push({
          sourceId: src.id,
          sourceName: src.name,
          sourceCategory: src.category,
          snippet: src.summary.slice(0, 110) + (src.summary.length > 110 ? '…' : ''),
        });
      }
    }
  }

  // Recompute node degrees
  const degreeMap = new Map();
  for (const l of graph.links) {
    const s = (typeof l.source === 'string' ? l.source : l.source.id).toUpperCase();
    const t = (typeof l.target === 'string' ? l.target : l.target.id).toUpperCase();
    degreeMap.set(s, (degreeMap.get(s) ?? 0) + 1);
    degreeMap.set(t, (degreeMap.get(t) ?? 0) + 1);
  }
  for (const n of graph.nodes) {
    n.degree = degreeMap.get(n.id.toUpperCase()) ?? 0;
  }

  // 6. Update build-manifest summary
  const missingImages = index.entries
    .filter((e) => !e.imagePath || e.imageMissing)
    .map((e) => ({ id: e.id, name: e.name, ...(e.requestedImageName ? { requested: e.requestedImageName } : {}) }));

  manifest.totalParsedEntries = index.entries.length;
  manifest.countsByPillar = countsByPillar;
  manifest.matchedPortraitCount = index.entries.filter((e) => Boolean(e.imagePath)).length;
  manifest.missingImageCount = missingImages.length;
  manifest.missingImages = missingImages;

  await writeFile(INDEX_PATH, JSON.stringify(index, null, 2) + '\n', 'utf8');
  await writeFile(GRAPH_PATH, JSON.stringify(graph, null, 2) + '\n', 'utf8');
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log(`=== 後傳正史條目同步完成 ===`);
  console.log(`跨紀元補標「後傳」：${enrichedCount} 筆`);
  console.log(`新增後傳條目：${addedCount} 筆（總條目數：${index.totalEntries}）`);
  console.log(`圖譜節點／連線：${graph.nodes.length} / ${graph.links.length}`);
}

main().catch((err) => {
  console.error('sync_sequel_entries failed:', err);
  process.exit(1);
});
