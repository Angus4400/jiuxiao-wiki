import type { Metadata } from 'next';
import { getAllEntryCardDTOs, getBookEditions } from '@/lib/wiki-data';
import { TimelineClient } from '@/components/TimelineClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export const metadata: Metadata = {
  title: '正史年表',
  description: '《九霄劍錄》已核實紀元與三部曲卷冊時間序列；凡未明確紀年者均誠實標示為年代未明（UNKNOWN）。',
  alternates: { canonical: buildCanonicalUrl('/timeline/') },
};

export default function TimelinePage() {
  const chronicleEntries = getAllEntryCardDTOs().filter((e) => e.category === 'chronicle');
  const editions = getBookEditions();
  return <TimelineClient chronicleEntries={chronicleEntries} editions={editions} />;
}
