import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getAllEntries,
  getAllEntrySummaries,
  getArtifactsForEntry,
  getEntryById,
  getScenesForEntry,
  graphData,
  wikiIndex,
} from '@/lib/wiki-data';
import { EntryView } from '@/components/EntryView';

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
    description: entry.summary,
  };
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

  const entryMap = getAllEntrySummaries();
  const relatedArtifacts = getArtifactsForEntry(entry.id);
  const relatedScenes = getScenesForEntry(entry.id);

  return (
    <EntryView
      entry={entry}
      siblings={siblings}
      entryMap={entryMap}
      graph={graphData}
      authorMode={wikiIndex.authorMode}
      relatedArtifacts={relatedArtifacts}
      relatedScenes={relatedScenes}
    />
  );
}
