import type { Metadata } from 'next';
import { CodexSearchClient } from '@/components/CodexSearchClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export const metadata: Metadata = {
  title: '萬世圖鑑｜全站統一搜尋',
  description: '一次檢索《九霄劍錄》人物、神獸、ASI、機關生命、勢力、地點、神兵、22 冊卷名、534 章章名與已核准場景。',
  alternates: { canonical: buildCanonicalUrl('/codex/') },
};

export default function CodexPage() {
  return <CodexSearchClient />;
}
