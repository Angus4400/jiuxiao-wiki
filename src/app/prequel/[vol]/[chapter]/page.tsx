import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getChapterBySlugs,
  getDerivativesForPaths,
  getEntryById,
  getSceneById,
  getVolumesBySeries,
  toEntryCardDTO,
} from '@/lib/wiki-data';
import { ChapterDetailClient } from '@/components/ChapterDetailClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export function generateStaticParams() {
  return getVolumesBySeries('prequel').flatMap((v) =>
    v.chapters.map((c) => ({ vol: v.volumeSlug, chapter: c.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ vol: string; chapter: string }>;
}): Promise<Metadata> {
  const { vol, chapter } = await params;
  const hit = getChapterBySlugs('prequel', vol, chapter);
  if (!hit) return { title: '找不到章節' };
  return {
    title: `${hit.volume.volumeLabel} ${hit.chapter.chapterLabel}`,
    description: `《九霄劍錄》${hit.volume.volumeLabel}《${hit.volume.title}》${hit.chapter.chapterLabel}章節索引與代表場景狀態（開啟頁面後依閱讀進度顯示章名與圖像）。`,
    alternates: { canonical: buildCanonicalUrl(hit.chapter.href) },
  };
}

export default async function PrequelChapterPage({
  params,
}: {
  params: Promise<{ vol: string; chapter: string }>;
}) {
  const { vol, chapter } = await params;
  const hit = getChapterBySlugs('prequel', vol, chapter);
  if (!hit) notFound();
  const primaryScene = hit.chapter.primarySceneId ? getSceneById(hit.chapter.primarySceneId) ?? null : null;
  const alternateScenes = hit.chapter.alternateSceneIds
    .map((id) => getSceneById(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const linkedEntries = hit.chapter.linkedEntryIds
    .map((id) => getEntryById(id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .map(toEntryCardDTO);

  const paths = [
    primaryScene?.imagePath,
    ...alternateScenes.map((s) => s.imagePath),
    ...linkedEntries.map((e) => e.imagePath),
  ];

  return (
    <ChapterDetailClient
      volume={hit.volume}
      chapter={hit.chapter}
      primaryScene={primaryScene}
      alternateScenes={alternateScenes}
      linkedEntries={linkedEntries}
      derivatives={getDerivativesForPaths(paths)}
    />
  );
}
