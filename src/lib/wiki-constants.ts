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
  featured_character: {
    key: 'featured_character',
    label: '重點人物',
    shortLabel: '重點人物',
    description: '正傳與前傳師承、皇室、六小生靈與核心人物群像',
    accentHex: '#C48F56',
    accentToken: 'var(--pillar-featured)',
    order: 5,
    isCorePillar: false,
  },
  location: {
    key: 'location',
    label: '核心場景與地理',
    shortLabel: '場景',
    description: '九州名城、太玄遺跡與關鍵歷史名場面圖志',
    accentHex: '#5C7FA8',
    accentToken: 'var(--pillar-location)',
    order: 6,
    isCorePillar: false,
  },
  polity: {
    key: 'polity',
    label: '核心勢力與門派',
    shortLabel: '勢力',
    description: '五域政權、江湖宗門、太玄古文明與商盟勢力譜系',
    accentHex: '#A470B8',
    accentToken: 'var(--pillar-polity)',
    order: 7,
    isCorePillar: false,
  },
  item: {
    key: 'item',
    label: '神兵與核心器物',
    shortLabel: '神兵',
    description: '六俠佩兵、太玄兵裝譜、古印與關鍵器物',
    accentHex: '#CC7D62',
    accentToken: 'var(--pillar-item)',
    order: 8,
    isCorePillar: false,
  },
  martial_art: {
    key: 'martial_art',
    label: '武學與絕學',
    shortLabel: '武學',
    description: '武道六境、劍刀醫道與六俠合擊傳承譜系',
    accentHex: '#CF6484',
    accentToken: 'var(--pillar-martial)',
    order: 9,
    isCorePillar: false,
  },
  chronicle: {
    key: 'chronicle',
    label: '三千年編年史',
    shortLabel: '編年史',
    description: '自自然深時、太玄盛世至承元末卷之三千年歷史紀元',
    accentHex: '#8AA85E',
    accentToken: 'var(--pillar-chronicle)',
    order: 10,
    isCorePillar: false,
  },
};

export function normalizeCategoryKey(
  rawCategory: string | undefined,
  rawGroup?: string,
  sourceFolder?: string,
): WikiCategoryKey {
  const value = (rawCategory ?? '').trim().toLowerCase();
  if (value === 'character' || value === 'char' || value === '人物') {
    const isFeatured =
      (rawGroup ?? '').includes('重點人物') || (sourceFolder ?? '').includes('重點人物');
    return isFeatured ? 'featured_character' : 'character';
  }
  if (value === 'featured_character') return 'featured_character';
  if (value === 'divine_beast' || value === 'creature' || value === 'beast' || value === '神獸') return 'creature';
  if (value === 'asi') return 'asi';
  if (value === 'mechanical_life' || value === 'mech' || value === '機關生命') return 'mech';
  if (value === 'location' || value === '地點') return 'location';
  if (value === 'polity' || value === 'faction' || value === '勢力') return 'polity';
  if (value === 'martial_art' || value === '武學') return 'martial_art';
  if (value === 'item' || value === '器物') return 'item';
  if (value === 'chronicle' || value === 'era' || value === '編年史') return 'chronicle';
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
