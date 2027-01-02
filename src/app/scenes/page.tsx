import type { Metadata } from 'next';
import { getDerivativesForPaths, scenesManifest } from '@/lib/wiki-data';
import { SceneGalleryClient } from '@/components/SceneGalleryClient';
import { buildCanonicalUrl } from '@/lib/asset-url';

export const metadata: Metadata = {
  title: '場景畫廊',
  description:
    '《九霄劍錄》寬銀幕與概念場景畫廊，收錄前傳、正傳、後傳卷一《未寄之海》與卷二《無鎖極北》已核定場景，支援防劇透閱讀進度與高倍放大燈箱。',
  alternates: { canonical: buildCanonicalUrl('/scenes/') },
};

export default function ScenesPage() {
  const paths = scenesManifest.scenes.map((s) => s.imagePath);
  return (
    <SceneGalleryClient
      manifest={scenesManifest}
      derivatives={getDerivativesForPaths(paths)}
    />
  );
}
