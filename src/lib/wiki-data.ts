import wikiIndexJson from '@/data/wiki-index.json';
import graphDataJson from '@/data/graph-data.json';
import scenesManifestJson from '@/data/scenes_manifest.json';
import type { ArtifactVisual, GraphData, SceneItem, ScenesManifest, WikiEntry, WikiIndex } from './wiki-types';

export const wikiIndex = wikiIndexJson as unknown as WikiIndex;
export const graphData = graphDataJson as unknown as GraphData;
export const scenesManifest = scenesManifestJson as unknown as ScenesManifest;

const entryByIdMap = new Map<string, WikiEntry>();
for (const entry of wikiIndex.entries) {
  entryByIdMap.set(entry.id.toUpperCase(), entry);
}

export function getAllEntries(): WikiEntry[] {
  return wikiIndex.entries;
}

export function getEntryById(id: string): WikiEntry | undefined {
  return entryByIdMap.get(id.toUpperCase());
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
      summary: e.summary,
      monogram: e.monogram,
      imagePath: e.imagePath,
    };
  }
  return map;
}
