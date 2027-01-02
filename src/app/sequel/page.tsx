import type { Metadata } from 'next';
import { scenesManifest, wikiIndex } from '@/lib/wiki-data';
import { SequelHubClient } from '@/components/SequelHubClient';
import type { SceneItem, WikiEntry } from '@/lib/wiki-types';

export const metadata: Metadata = {
  title: '後傳專區｜未寄之海 & 無鎖極北',
  description:
    '《九霄劍錄》後傳卷一《未寄之海》（Undelivered）與卷二《無鎖極北》（Unchained North）正史專區，內建防劇透模式。',
};

export default function SequelPage() {
  const entriesById: Record<string, WikiEntry> = {};
  for (const e of wikiIndex.entries) {
    entriesById[e.id] = e;
  }

  const scenesByLinkedId: Record<string, SceneItem[]> = {};
  for (const s of scenesManifest.scenes) {
    if (!s.linkedId) continue;
    if (!scenesByLinkedId[s.linkedId]) scenesByLinkedId[s.linkedId] = [];
    scenesByLinkedId[s.linkedId].push(s);
  }

  return <SequelHubClient entriesById={entriesById} scenesByLinkedId={scenesByLinkedId} />;
}
