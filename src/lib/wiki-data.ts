import wikiIndexJson from '@/data/wiki-index.json';
import graphDataJson from '@/data/graph-data.json';
import scenesManifestJson from '@/data/scenes_manifest.json';
import bookPreviewManifestJson from '@/data/book-preview-manifest.json';
import chapterRosterJson from '@/data/chapter-roster.json';
import chapterSceneCoverageJson from '@/data/chapter-scene-coverage.json';
import imageDerivativesJson from '@/data/image-derivatives-manifest.json';
import type {
  ArtifactVisual,
  BookEdition,
  BookPreviewManifest,
  ChapterRosterItem,
  ChapterRosterManifest,
  GraphData,
  ImageDerivativeRecord,
  ImageDerivativesManifest,
  SceneItem,
  ScenesManifest,
  VolumeRoster,
  WikiEntry,
  WikiIndex,
} from './wiki-types';
import {
  buildLocalGraphForEntry,
  buildScopedEntryMap,
  toEntryCardDTO,
  type EntryCardDTO,
  type LocalGraphDTO,
} from './wiki-dto';

export const wikiIndex = wikiIndexJson as unknown as WikiIndex;
export const graphData = graphDataJson as unknown as GraphData;
export const scenesManifest = scenesManifestJson as unknown as ScenesManifest;
export const bookPreviewManifest = bookPreviewManifestJson as unknown as BookPreviewManifest;
export const chapterRoster = chapterRosterJson as unknown as ChapterRosterManifest;
export const chapterSceneCoverage = chapterSceneCoverageJson as unknown as {
  version: string;
  totalVolumes: number;
  totalChapters: number;
  publishedPrimaryChapters: number;
  sharedAcrossChapters: number;
  uniquePublishedPrimaryAssets: number;
  locationReferenceOnlyChapters: number;
  missingPrimaryChapters: number;
  bySeries: Record<
    'prequel' | 'main' | 'sequel',
    {
      volumes: number;
      chapters: number;
      coveredPrimary: number;
      shared: number;
      uniqueAssets: number;
      locationRefOnly: number;
      missing: number;
    }
  >;
  volumes: Array<{
    volumeId: string;
    series: 'prequel' | 'main' | 'sequel';
    volumeLabel: string;
    title: string;
    href: string;
    chapterCount: number;
    coveredCount: number;
    sharedCount: number;
    uniqueSceneCount: number;
    locationRefCount: number;
    missingCount: number;
  }>;
};
export const imageDerivatives = imageDerivativesJson as unknown as ImageDerivativesManifest;

const entryByIdMap = new Map<string, WikiEntry>();
for (const entry of wikiIndex.entries) {
  entryByIdMap.set(entry.id.toUpperCase(), entry);
}

const sceneByIdMap = new Map<string, SceneItem>();
for (const scene of scenesManifest.scenes) {
  sceneByIdMap.set(scene.id, scene);
}

const bookByVolIdMap = new Map<string, BookEdition>();
for (const ed of bookPreviewManifest.editions) {
  bookByVolIdMap.set(ed.volumeId, ed);
}

const volumeBySeriesAndSlug = new Map<string, VolumeRoster>();
for (const v of chapterRoster.volumes) {
  volumeBySeriesAndSlug.set(`${v.series}::${v.volumeSlug}`, v);
}

export function getAllEntries(): WikiEntry[] {
  return wikiIndex.entries;
}

export function getAllEntryCardDTOs(): EntryCardDTO[] {
  return wikiIndex.entries.map(toEntryCardDTO);
}

export function getEntryById(id: string): WikiEntry | undefined {
  return entryByIdMap.get(id.toUpperCase());
}

export function getSceneById(id: string): SceneItem | undefined {
  return sceneByIdMap.get(id);
}

export function getBookEditions(series?: 'prequel' | 'main' | 'sequel'): BookEdition[] {
  if (!series) return bookPreviewManifest.editions;
  return bookPreviewManifest.editions.filter((e) => e.series === series);
}

export function getBookEditionByVolumeId(volumeId: string): BookEdition | undefined {
  return bookByVolIdMap.get(volumeId);
}

export function getVolumesBySeries(series: 'prequel' | 'main' | 'sequel'): VolumeRoster[] {
  return chapterRoster.volumes.filter((v) => v.series === series);
}

export function getVolumeBySlug(
  series: 'prequel' | 'main' | 'sequel',
  volumeSlug: string,
): VolumeRoster | undefined {
  return volumeBySeriesAndSlug.get(`${series}::${volumeSlug}`);
}

export function getChapterBySlugs(
  series: 'prequel' | 'main' | 'sequel',
  volumeSlug: string,
  chapterSlug: string,
): { volume: VolumeRoster; chapter: ChapterRosterItem } | undefined {
  const volume = getVolumeBySlug(series, volumeSlug);
  if (!volume) return undefined;
  const chapter = volume.chapters.find((c) => c.slug === chapterSlug);
  if (!chapter) return undefined;
  return { volume, chapter };
}

export function getDerivativeForPath(imagePath: string | null | undefined): ImageDerivativeRecord | null {
  if (!imagePath) return null;
  return imageDerivatives.items[imagePath] ?? null;
}

export function getDerivativesForPaths(
  paths: Array<string | null | undefined>,
): Record<string, ImageDerivativeRecord> {
  const out: Record<string, ImageDerivativeRecord> = {};
  for (const p of paths) {
    if (!p) continue;
    const rec = imageDerivatives.items[p];
    if (rec) out[p] = rec;
  }
  return out;
}

export function getArtifactsForEntry(entryId: string): ArtifactVisual[] {
  const upper = entryId.toUpperCase();
  return (wikiIndex.artifacts ?? []).filter((a) =>
    a.ownerIds.some((oid) => oid.toUpperCase() === upper),
  );
}

export function getScenesForEntry(entryId: string): SceneItem[] {
  const upper = entryId.toUpperCase();
  return (scenesManifest.scenes ?? []).filter(
    (s) => s.linkedId?.toUpperCase() === upper && s.status === 'available',
  );
}

export function getLocalGraph(entryId: string): LocalGraphDTO {
  return buildLocalGraphForEntry(entryId, graphData.nodes, graphData.links);
}

export function getScopedEntryMap(neededIds: Set<string>) {
  return buildScopedEntryMap(wikiIndex.entries, neededIds);
}

export function getAllEntrySummaries(): Record<
  string,
  { id: string; name: string; category: string; group: string; summary: string; monogram: string; imagePath: string | null }
> {
  const map: Record<
    string,
    { id: string; name: string; category: string; group: string; summary: string; monogram: string; imagePath: string | null }
  > = {};
  for (const e of wikiIndex.entries) {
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

export { toEntryCardDTO, type EntryCardDTO, type LocalGraphDTO };
