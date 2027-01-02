import {
  chapterSceneCoverage,
  getAllEntryCardDTOs,
  getBookEditions,
  getDerivativesForPaths,
  scenesManifest,
  wikiIndex,
} from '@/lib/wiki-data';
import { HomeDashboard } from '@/components/HomeDashboard';
import { buildCanonicalUrl } from '@/lib/asset-url';

export default function HomePage() {
  const entries = getAllEntryCardDTOs();
  const editions = getBookEditions();
  const artifacts = wikiIndex.artifacts ?? [];
  const paths = [
    ...editions.map((e) => e.coverFront.imagePath),
    ...entries.map((e) => e.imagePath),
    ...artifacts.map((a) => a.imagePath),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWorkSeries',
    name: '《九霄劍錄》',
    alternateName: 'When Heaven Falls Silent',
    inLanguage: 'zh-HK',
    url: buildCanonicalUrl('/'),
    hasPart: editions.map((ed) => ({
      '@type': 'Book',
      name: `${ed.volumeLabel}《${ed.title}》`,
      ...(ed.englishTitle ? { alternateName: ed.englishTitle } : {}),
      position: `${ed.series}-${ed.volumeNumber}`,
      url: buildCanonicalUrl(`/${ed.series}/${ed.volumeSlug}/`),
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeDashboard
        totalEntries={wikiIndex.totalEntries}
        pillars={wikiIndex.pillars}
        tags={wikiIndex.tags}
        editions={editions}
        artifacts={artifacts}
        entries={entries}
        derivatives={getDerivativesForPaths(paths)}
        coverage={{
          totalVolumes: chapterSceneCoverage.totalVolumes,
          totalChapters: chapterSceneCoverage.totalChapters,
          publishedPrimaryChapters: chapterSceneCoverage.publishedPrimaryChapters,
          bySeries: chapterSceneCoverage.bySeries,
          availableScenesCount: scenesManifest.availableCount,
        }}
      />
    </>
  );
}
