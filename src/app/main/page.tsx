import type { Metadata } from 'next';
import {
  chapterSceneCoverage,
  getAllEntryCardDTOs,
  getBookEditions,
  getDerivativesForPaths,
  getVolumesBySeries,
  scenesManifest,
} from '@/lib/wiki-data';
import { TrilogyHubClient } from '@/components/TrilogyHubClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export const metadata: Metadata = {
  title: '正傳區｜《九霄劍錄》卷一至卷九',
  description:
    '《九霄劍錄》正傳書系 9 冊總覽，收錄序章與第 001 至 160 章完整目錄、正傳六俠、九大神獸、九大 ASI 與九大機關生命核心檔案。',
  alternates: { canonical: buildCanonicalUrl('/main/') },
};

export default function MainHubPage() {
  const editions = getBookEditions('main');
  const volumes = getVolumesBySeries('main');
  const featuredEntries = getAllEntryCardDTOs().filter((e) =>
    e.era.some((x) => x.includes('正傳')),
  );
  const scenes = scenesManifest.scenes.filter((s) => s.era === 'main' && s.status === 'available');
  const stats = chapterSceneCoverage.bySeries.main;

  const paths = [
    ...editions.map((e) => e.coverFront.imagePath),
    ...featuredEntries.map((e) => e.imagePath),
    ...scenes.slice(0, 6).map((s) => s.imagePath),
  ];

  return (
    <TrilogyHubClient
      series="main"
      title="正傳區｜《九霄劍錄》卷一至卷九"
      englishSubtitle="When Heaven Falls Silent · Main Series Volumes 1–9"
      description="由《江湖初逢》至《人間問天》，收錄正傳序章及全部 160 章定稿章名、九冊統一四面書衣與已公開電影概念場景。"
      theme="wuxia"
      editions={editions}
      volumes={volumes}
      featuredEntries={featuredEntries}
      scenes={scenes}
      derivatives={getDerivativesForPaths(paths)}
      totalChapters={stats.chapters}
      coveredChapters={stats.coveredPrimary}
      uniqueScenes={stats.uniqueAssets}
      locationRefCount={stats.locationRefOnly}
      missingChapters={stats.missing}
      heroCoverPath={editions[0]?.coverFront.imagePath ?? null}
    />
  );
}
