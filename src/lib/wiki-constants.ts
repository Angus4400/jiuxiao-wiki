import type { PillarMeta, WikiCategoryKey } from './wiki-types';

export interface CategoryDescriptor {
  key: WikiCategoryKey;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  accentToken: string;
  order: number;
  isCorePillar: boolean;
}

export const CATEGORY_DESCRIPTORS: Record<string, CategoryDescriptor> = {
  character: {
    key: 'character',
    label: '正傳六俠',
    shortLabel: '六俠',
    description: '正傳九卷核心江湖主角群與武學傳承',
    accentHex: '#C5A059',
    accentToken: 'var(--pillar-character)',
    order: 1,
    isCorePillar: true,
  },
  creature: {
    key: 'creature',
    label: '九大神獸',
    shortLabel: '神獸',
    description: '司掌天地風雷水火之自然演化靈獸九席',
    accentHex: '#D15244',
    accentToken: 'var(--pillar-creature)',
    order: 2,
    isCorePillar: true,
  },
  asi: {
    key: 'asi',
    label: '九大 ASI',
    shortLabel: 'ASI',
    description: '太玄紀元中央超級智能九席位階與職司',
    accentHex: '#4AA8BC',
    accentToken: 'var(--pillar-asi)',
    order: 3,
    isCorePillar: true,
  },
  mech: {
    key: 'mech',
    label: '九大機關生命',
    shortLabel: '機關',
    description: '遺留世間之太玄工程、戰陣與守衛機關體',
    accentHex: '#6BA68A',
    accentToken: 'var(--pillar-mech)',
    order: 4,
    isCorePillar: true,
  },
  location: {
    key: 'location',
    label: '地點圖志',
    shortLabel: '地點',
    description: '九州山河城池、遺跡與戰場志異',
    accentHex: '#B6895B',
    accentToken: 'var(--pillar-extra)',
    order: 5,
    isCorePillar: false,
  },
  polity: {
    key: 'polity',
    label: '勢力政權',
    shortLabel: '勢力',
    description: '門派宗室、王朝與世家脈絡',
    accentHex: '#8E99A8',
    accentToken: 'var(--pillar-extra)',
    order: 6,
    isCorePillar: false,
  },
  martial_art: {
    key: 'martial_art',
    label: '武學功法',
    shortLabel: '武學',
    description: '劍法、刀道、禪門心法與傳承譜系',
    accentHex: '#A67F62',
    accentToken: 'var(--pillar-extra)',
    order: 7,
    isCorePillar: false,
  },
  item: {
    key: 'item',
    label: '兵器器物',
    shortLabel: '器物',
    description: '神兵古劍、玉璧與關鍵遺物',
    accentHex: '#B89E68',
    accentToken: 'var(--pillar-extra)',
    order: 8,
    isCorePillar: false,
  },
};

export function normalizeCategoryKey(rawCategory: string | undefined): WikiCategoryKey {
  const value = (rawCategory ?? '').trim().toLowerCase();
  if (value === 'character' || value === 'char' || value === '人物') return 'character';
  if (value === 'divine_beast' || value === 'creature' || value === 'beast' || value === '神獸') return 'creature';
  if (value === 'asi') return 'asi';
  if (value === 'mechanical_life' || value === 'mech' || value === '機關生命') return 'mech';
  if (value === 'location' || value === '地點') return 'location';
  if (value === 'polity' || value === 'faction' || value === '勢力') return 'polity';
  if (value === 'martial_art' || value === '武學') return 'martial_art';
  if (value === 'item' || value === '器物') return 'item';
  return (value || 'character') as WikiCategoryKey;
}

export function getCategoryDescriptor(key: WikiCategoryKey): CategoryDescriptor {
  return (
    CATEGORY_DESCRIPTORS[key] ?? {
      key,
      label: key,
      shortLabel: key,
      description: '萬世藏經擴充典籍類別',
      accentHex: '#C5A059',
      accentToken: 'var(--accent-gold)',
      order: 99,
      isCorePillar: false,
    }
  );
}

export function getPillarLabel(key: WikiCategoryKey): string {
  return getCategoryDescriptor(key).label;
}

export function getPillarAccentHex(key: WikiCategoryKey): string {
  return getCategoryDescriptor(key).accentHex;
}

export const LOCKED_ERAS = ['太玄紀元', '前傳', '正傳', '外傳', '後傳'] as const;

export function buildPillarsSummary(counts: Record<string, number>): PillarMeta[] {
  const keys = new Set<string>(['character', 'creature', 'asi', 'mech', ...Object.keys(counts)]);
  const list: PillarMeta[] = [];
  for (const key of keys) {
    const desc = getCategoryDescriptor(key as WikiCategoryKey);
    const count = counts[key] ?? 0;
    if (desc.isCorePillar || count > 0) {
      list.push({ ...desc, count });
    }
  }
  return list.sort((a, b) => a.order - b.order);
}
