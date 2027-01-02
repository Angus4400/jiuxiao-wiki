import type { Metadata } from 'next';
import { wikiIndex } from '@/lib/wiki-data';
import { RelationshipGraphClient } from '@/components/RelationshipGraphClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export const metadata: Metadata = {
  title: '關係圖譜｜十二大分類全景星圖',
  description: `《九霄劍錄》全景關係圖譜，涵蓋 ${wikiIndex.pillars.map((p) => p.shortLabel).join('、')}共 ${wikiIndex.pillars.length} 大分類，按需載入並提供手機與鍵盤友善清單模式。`,
  alternates: { canonical: buildCanonicalUrl('/graph/') },
};

export default function GraphPage() {
  return <RelationshipGraphClient pillars={wikiIndex.pillars} />;
}
