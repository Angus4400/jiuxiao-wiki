import type { Metadata } from 'next';
import { scenesManifest } from '@/lib/wiki-data';
import { SceneGalleryClient } from '@/components/SceneGalleryClient';

export const metadata: Metadata = {
  title: '場景畫廊',
  description:
    '《九霄劍錄》寬銀幕電影概念場景畫廊，收錄前傳、正傳、後傳卷一《未寄之海》與卷二《無鎖極北》概念插畫。',
};

export default function ScenesPage() {
  return <SceneGalleryClient manifest={scenesManifest} />;
}
