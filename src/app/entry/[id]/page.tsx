import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getAllEntries,
  getArtifactsForEntry,
  getDerivativesForPaths,
  getEntryById,
  getLocalGraph,
  getScenesForEntry,
  getScopedEntryMap,
  wikiIndex,
} from '@/lib/wiki-data';
import { EntryView } from '@/components/EntryView';
import { buildCanonicalUrl } from '@/lib/asset-url';
import type { WikiHastNode } from '@/lib/wiki-types';

interface PageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return getAllEntries().map((entry) => ({
    id: entry.id,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const entry = getEntryById(decodeURIComponent(id));
  if (!entry) {
    return { title: '條目待補' };
  }
  return {
    title: `${entry.name}（${entry.id}）`,
    description: entry.safeSummary ?? `${entry.name}（${entry.group}）正史條目檔案。`,
    alternates: { canonical: buildCanonicalUrl(`/entry/${entry.id}/`) },
  };
}

function collectReferencedIds(nodes: WikiHastNode[], out: Set<string>) {
  for (const n of nodes) {
    if (n.type === 'element') {
      if (n.tagName === 'wikilink' && typeof n.properties?.dataId === 'string') {
        out.add(n.properties.dataId.toUpperCase());
      }
      collectReferencedIds(n.children ?? [], out);
    }
  }
}

export default async function EntryDetailPage({ params }: PageProps) {
  const { id } = await params;
  const entry = getEntryById(decodeURIComponent(id));
  if (!entry) {
    notFound();
  }

  const siblings = getAllEntries()
    .filter((e) => e.category === entry.category)
    .map((e) => ({ id: e.id, name: e.name, seat: e.seat }));

  // Minimal scoped entryMap (only IDs actually referenced in this entry!)
  const neededIds = new Set<string>([entry.id.toUpperCase()]);
  for (const o of entry.outgoingLinks) neededIds.add(o.targetId.toUpperCase());
  for (const b of entry.backlinks) neededIds.add(b.sourceId.toUpperCase());
  for (const s of entry.sections) collectReferencedIds(s.children, neededIds);
  if (entry.privateSections) {
    for (const s of entry.privateSections) collectReferencedIds(s.children, neededIds);
  }

  const entryMap = getScopedEntryMap(neededIds);
  const localGraph = getLocalGraph(entry.id);
  const relatedArtifacts = getArtifactsForEntry(entry.id);
  const relatedScenes = getScenesForEntry(entry.id);

  // Strip plainText from serialized entry payload
  const { plainText: _omitPlainText, ...slimEntry } = entry;
  void _omitPlainText;

  const paths = [
    entry.imagePath,
    entry.storycardPath,
    ...(entry.gallery ?? []).map((g) => g.imagePath),
    ...relatedArtifacts.map((a) => a.imagePath),
    ...relatedScenes.map((s) => s.imagePath),
  ];

  return (
    <EntryView
      entry={slimEntry}
      siblings={siblings}
      entryMap={entryMap}
      graph={localGraph}
      authorMode={wikiIndex.authorMode}
      relatedArtifacts={relatedArtifacts}
      relatedScenes={relatedScenes}
      derivatives={getDerivativesForPaths(paths)}
    />
  );
}
