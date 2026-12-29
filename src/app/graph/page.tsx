import type { Metadata } from 'next';
import { graphData, wikiIndex } from '@/lib/wiki-data';
import { RelationshipGraphClient } from '@/components/RelationshipGraphClient';

export const metadata: Metadata = {
  title: '互動關聯圖譜',
  description: '《九霄劍錄》正傳六俠、九大神獸、九大 ASI 與九大機關生命互動關聯圖譜。',
};

export default function GraphPage() {
  return <RelationshipGraphClient graph={graphData} pillars={wikiIndex.pillars} />;
}
