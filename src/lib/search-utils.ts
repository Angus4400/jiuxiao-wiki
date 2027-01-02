import type { SpoilerLevel, SpoilerTier } from './wiki-types';
import { isTierLockedForLevel } from '@/components/SpoilerProvider';

export interface SearchIndexItem {
  kind: 'entry' | 'volume' | 'chapter' | 'scene' | 'artifact';
  id: string;
  title: string;
  subtitle: string;
  href: string;
  category: string;
  era: string[];
  volumeId?: string;
  chapterId?: string;
  tags: string[];
  aliases: string[];
  assetStatus?: string;
  spoilerTier: SpoilerTier;
  safeText: string;
  spoilerText: string;
  searchKey: string;
}

export interface SearchIndexManifest {
  version: string;
  totalItems: number;
  items: SearchIndexItem[];
}

export function normalizeQuery(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_・｜／/.,:;'"`()（）「」『』《》〈〉、，。！？：；]+/g, '');
}

export function searchAndRankItems(
  items: SearchIndexItem[],
  opts: {
    query: string;
    level: SpoilerLevel;
    era?: string;
    category?: string;
    volumeId?: string;
    tag?: string;
  },
): SearchIndexItem[] {
  const { query, level, era, category, volumeId, tag } = opts;
  const qNorm = normalizeQuery(query);
  const qRawLower = query.trim().normalize('NFKC').toLowerCase();

  const filtered: Array<{ item: SearchIndexItem; score: number }> = [];

  for (const item of items) {
    if (era && era !== 'all') {
      const hasEra = item.era.some((e) => e.includes(era));
      if (!hasEra) continue;
    }
    if (category && category !== 'all') {
      if (category === 'character_all') {
        if (item.category !== 'character' && item.category !== 'featured_character') continue;
      } else if (item.category !== category && item.kind !== category) {
        continue;
      }
    }
    if (volumeId && volumeId !== 'all' && item.volumeId !== volumeId) {
      continue;
    }
    if (tag && tag !== 'all') {
      if (!item.tags.some((t) => t === tag || t.includes(tag))) continue;
    }

    const locked = isTierLockedForLevel(level, item.spoilerTier);

    if (!qNorm) {
      // No query: show deterministic order preferring entries > volumes > scenes > artifacts > chapters
      const baseKindScore =
        item.kind === 'entry'
          ? 400
          : item.kind === 'volume'
            ? 300
            : item.kind === 'scene'
              ? 200
              : item.kind === 'artifact'
                ? 150
                : 100;
      filtered.push({ item, score: baseKindScore });
      continue;
    }

    // Strict spoiler safety: when locked, ONLY search safeText & non-spoiler ID/label!
    const idNorm = normalizeQuery(item.id);
    const titleNorm = normalizeQuery(item.title);
    const safeNorm = normalizeQuery(item.safeText);
    const aliasNorms = item.aliases.map(normalizeQuery);
    const spoilerNorm = locked ? '' : normalizeQuery(item.spoilerText);

    let score = 0;
    if (idNorm === qNorm) {
      score = 1000;
    } else if (aliasNorms.some((a) => a && a === qNorm) && !locked) {
      score = 920;
    } else if (!locked && titleNorm === qNorm) {
      score = 900;
    } else if (locked && safeNorm.includes(qNorm) && item.kind === 'entry' && normalizeQuery(item.title) === qNorm) {
      score = 900;
    } else if (idNorm.startsWith(qNorm)) {
      score = 780;
    } else if (!locked && titleNorm.includes(qNorm)) {
      score = 650;
    } else if (item.aliases.some((a) => normalizeQuery(a).includes(qNorm)) && !locked) {
      score = 560;
    } else if (safeNorm.includes(qNorm) || item.safeText.toLowerCase().includes(qRawLower)) {
      score = 420;
    } else if (!locked && (spoilerNorm.includes(qNorm) || item.spoilerText.toLowerCase().includes(qRawLower))) {
      score = 240;
    } else if (!locked && item.searchKey.includes(qNorm)) {
      score = 200;
    }

    if (score > 0) {
      // Slight boost for exact kind relevance
      if (item.kind === 'entry') score += 40;
      else if (item.kind === 'volume') score += 25;
      else if (item.kind === 'scene') score += 10;
      filtered.push({ item, score });
    }
  }

  filtered.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.id.localeCompare(b.item.id, 'en');
  });

  return filtered.map((x) => x.item);
}

const KIND_LABELS: Record<SearchIndexItem['kind'], string> = {
  entry: '條目',
  volume: '卷冊',
  chapter: '章節',
  scene: '場景',
  artifact: '圖鑑',
};

export function getSearchKindLabel(kind: SearchIndexItem['kind']): string {
  return KIND_LABELS[kind] ?? kind;
}
