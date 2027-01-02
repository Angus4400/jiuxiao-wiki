import type {
  GraphLink,
  GraphNode,
  PaletteEntry,
  SpoilerTier,
  WikiAssetStatus,
  WikiCategoryKey,
  WikiEntry,
} from './wiki-types';

export interface EntryCardDTO {
  id: string;
  name: string;
  englishName?: string;
  codename?: string;
  modelCode?: string;
  aliases: string[];
  category: WikiCategoryKey;
  group: string;
  era: string[];
  faction?: string;
  region?: string;
  firstAppearance?: string;
  status?: string;
  summary: string;
  safeSummary: string;
  tags: string[];
  imagePath: string | null;
  imageMissing: boolean;
  imageFit?: 'cover' | 'contain';
  assetStatus: WikiAssetStatus;
  entryCanonStatus?: 'CANON' | 'LEGACY';
  assetId?: string;
  sharedAssetWith?: string[];
  imageSpoilerTier?: SpoilerTier;
  artStatus?: string;
  monogram: string;
  palette: PaletteEntry[];
  spoilerTier: SpoilerTier;
}

export interface LocalGraphDTO {
  nodes: GraphNode[];
  links: GraphLink[];
}

export function deriveEntrySpoilerTier(entry: Pick<WikiEntry, 'id' | 'assetStatus' | 'era'>): SpoilerTier {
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

export function toEntryCardDTO(entry: WikiEntry): EntryCardDTO {
  return {
    id: entry.id,
    name: entry.name,
    ...(entry.englishName ? { englishName: entry.englishName } : {}),
    ...(entry.codename ? { codename: entry.codename } : {}),
    ...(entry.modelCode ? { modelCode: entry.modelCode } : {}),
    aliases: entry.aliases ?? [],
    category: entry.category,
    group: entry.group,
    era: entry.era ?? [],
    ...(entry.faction ? { faction: entry.faction } : {}),
    ...(entry.region ? { region: entry.region } : {}),
    ...(entry.firstAppearance ? { firstAppearance: entry.firstAppearance } : {}),
    ...(entry.status ? { status: entry.status } : {}),
    summary: entry.summary,
    safeSummary: entry.safeSummary ?? entry.summary,
    tags: entry.tags ?? [],
    imagePath: entry.imagePath,
    imageMissing: entry.imageMissing,
    ...(entry.imageFit ? { imageFit: entry.imageFit } : {}),
    assetStatus: entry.assetStatus ?? (entry.imagePath && !entry.imageMissing ? 'CANON' : 'MISSING'),
    ...(entry.entryCanonStatus ? { entryCanonStatus: entry.entryCanonStatus } : {}),
    ...(entry.assetId ? { assetId: entry.assetId } : {}),
    ...(entry.sharedAssetWith?.length ? { sharedAssetWith: entry.sharedAssetWith } : {}),
    ...(entry.imageSpoilerTier ? { imageSpoilerTier: entry.imageSpoilerTier } : {}),
    ...(entry.artStatus ? { artStatus: entry.artStatus } : {}),
    monogram: entry.monogram,
    palette: entry.palette ?? [],
    spoilerTier: deriveEntrySpoilerTier(entry),
  };
}

export function buildLocalGraphForEntry(
  entryId: string,
  allNodes: GraphNode[],
  allLinks: GraphLink[],
): LocalGraphDTO {
  const upper = entryId.toUpperCase();
  const neighborIds = new Set<string>([upper]);
  const relevantLinks: GraphLink[] = [];

  for (const link of allLinks) {
    const s = String(link.source).toUpperCase();
    const t = String(link.target).toUpperCase();
    if (s === upper || t === upper) {
      neighborIds.add(s);
      neighborIds.add(t);
      relevantLinks.push({ source: s, target: t, kind: link.kind });
    }
  }

  const relevantNodes = allNodes.filter((n) => neighborIds.has(n.id.toUpperCase()));
  return {
    nodes: relevantNodes,
    links: relevantLinks,
  };
}

export function buildScopedEntryMap<
  T extends { id: string; name: string; category: string; group: string; summary: string; safeSummary?: string; monogram: string; imagePath: string | null },
>(
  entries: T[],
  neededIds: Set<string>,
): Record<string, { id: string; name: string; category: string; group: string; summary: string; monogram: string; imagePath: string | null }> {
  const map: Record<string, { id: string; name: string; category: string; group: string; summary: string; monogram: string; imagePath: string | null }> = {};
  for (const e of entries) {
    if (!neededIds.has(e.id.toUpperCase())) continue;
    map[e.id] = {
      id: e.id,
      name: e.name,
      category: e.category,
      group: e.group,
      summary: e.safeSummary ?? e.summary,
      monogram: e.monogram,
      imagePath: e.imagePath,
    };
  }
  return map;
}
