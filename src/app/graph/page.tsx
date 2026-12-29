import type { Metadata } from 'next';
import { graphData, wikiIndex } from '@/lib/wiki-data';
import { RelationshipGraphClient } from '@/components/RelationshipGraphClient';

export const metadata: Metadata = {
  title: '互動關聯圖譜',
  description: '《九霄劍錄》正傳六俠、九大神獸、九大 ASI、九大機關生命、重點人物、核心場景與地理、九州萬靈與天下異族、核心勢力與門派、神兵與核心器物、武學與絕學及三千年編年史互動關聯圖譜。',
};

export default function GraphPage() {
  return <RelationshipGraphClient graph={graphData} pillars={wikiIndex.pillars} />;
}
