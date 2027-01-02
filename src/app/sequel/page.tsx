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
  title: '後傳區｜《未寄之海》與《無鎖極北》',
  description:
    '《九霄劍錄》後傳卷一《未寄之海》（Undelivered）與卷二《無鎖極北》（Unchained North）正史專區，連動全站統一防劇透閱讀進度。',
  alternates: { canonical: buildCanonicalUrl('/sequel/') },
};

export default function SequelPage() {
  const editions = getBookEditions('sequel');
  const volumes = getVolumesBySeries('sequel');
  const featuredEntries = getAllEntryCardDTOs().filter((e) =>
    e.era.some((x) => x.includes('後傳')),
  );
  const scenes = scenesManifest.scenes.filter(
    (s) => (s.era === 'sequel_v1' || s.era === 'sequel_v2') && s.status === 'available',
  );
  const stats = chapterSceneCoverage.bySeries.sequel;

  const paths = [
    ...editions.map((e) => e.coverFront.imagePath),
    ...featuredEntries.map((e) => e.imagePath),
    ...scenes.slice(0, 6).map((s) => s.imagePath),
  ];

  return (
    <TrilogyHubClient
      series="sequel"
      title="後傳區｜未寄之海 & 無鎖極北"
      englishSubtitle="Sequel Series · Undelivered & Unchained North"
      description="從潮下舊港、雲幕塔群與 DEEP-07 球形主控殿，一路北上至白帝巡界雪線與極北裂谷古閘。冷峻工業科幻美學；收錄卷一全 28 章與卷二全 26 章正史目錄，卷三僅列無劇透狀態徽章。"
      theme="scifi"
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
      heroCoverPath={editions[1]?.coverFront.imagePath ?? editions[0]?.coverFront.imagePath ?? null}
    />
  );
}
