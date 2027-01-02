import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getBookEditionByVolumeId,
  getDerivativesForPaths,
  getVolumeBySlug,
  getVolumesBySeries,
  scenesManifest,
} from '@/lib/wiki-data';
import { VolumeDetailClient } from '@/components/VolumeDetailClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export function generateStaticParams() {
  return getVolumesBySeries('sequel').map((v) => ({ vol: v.volumeSlug }));
}

export async function generateMetadata({ params }: { params: Promise<{ vol: string }> }): Promise<Metadata> {
  const { vol } = await params;
  const volume = getVolumeBySlug('sequel', vol);
  if (!volume) return { title: '找不到卷冊' };
  return {
    title: `${volume.volumeLabel}《${volume.title}》${volume.englishTitle ? ` (${volume.englishTitle})` : ''}`,
    description: `《九霄劍錄》${volume.volumeLabel}《${volume.title}》完整章節目錄（共 ${volume.chapterCount} 章）與四面裝幀預覽。`,
    alternates: { canonical: buildCanonicalUrl(volume.href) },
  };
}

export default async function SequelVolumePage({ params }: { params: Promise<{ vol: string }> }) {
  const { vol } = await params;
  const volume = getVolumeBySlug('sequel', vol);
  if (!volume) notFound();
  const edition = getBookEditionByVolumeId(volume.volumeId) ?? null;
  const volumeScenes = scenesManifest.scenes.filter(
    (s) => s.volumeId === volume.volumeId && s.status === 'available',
  );
  const paths = [edition?.coverFront.imagePath, ...volumeScenes.map((s) => s.imagePath)];
  return (
    <VolumeDetailClient
      volume={volume}
      edition={edition}
      volumeScenes={volumeScenes}
      derivatives={getDerivativesForPaths(paths)}
    />
  );
}
