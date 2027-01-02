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
  title: '前傳區｜卷零《雨城》至卷十《無名之雨》',
  description:
    '《九霄劍錄》前傳書系 11 冊總覽，收錄太玄紀元、諸神黃昏至無名之雨的完整卷冊書架、章節目錄、人物與地理設定。',
  alternates: { canonical: buildCanonicalUrl('/prequel/') },
};

export default function PrequelHubPage() {
  const editions = getBookEditions('prequel');
  const volumes = getVolumesBySeries('prequel');
  const featuredEntries = getAllEntryCardDTOs().filter((e) =>
    e.era.some((x) => x.includes('前傳') || x.includes('太玄') || x.includes('古世')),
  );
  const scenes = scenesManifest.scenes.filter((s) => s.era === 'prequel' && s.status === 'available');
  const stats = chapterSceneCoverage.bySeries.prequel;

  const paths = [
    ...editions.map((e) => e.coverFront.imagePath),
    ...featuredEntries.map((e) => e.imagePath),
    ...scenes.slice(0, 6).map((s) => s.imagePath),
  ];

  return (
    <TrilogyHubClient
      series="prequel"
      title="前傳區｜雨城至無名之雨"
      englishSubtitle="Prequel Series · Volumes 0–10"
      description="從外傳卷零《雨城》起步，橫跨山河未定、神話初醒、太玄盛世至諸神黃昏與帝君之死。十一冊統一書架收錄 319 章已鎖定正史章名與相關典籍。"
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
