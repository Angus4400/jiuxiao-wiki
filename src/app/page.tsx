import { wikiIndex } from '@/lib/wiki-data';
import { HomeDashboard } from '@/components/HomeDashboard';

export default function HomePage() {
  return (
    <HomeDashboard
      totalEntries={wikiIndex.totalEntries}
      pillars={wikiIndex.pillars}
      eras={wikiIndex.eras}
      tags={wikiIndex.tags}
      covers={wikiIndex.covers}
      artifacts={wikiIndex.artifacts ?? []}
      entries={wikiIndex.entries}
    />
  );
}
