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
  myriad_life: {
    key: 'myriad_life',
    label: '九州萬靈與天下異族',
    shortLabel: '萬靈異族',
    description: '龍族、鮫人、白虎月狐、六小生靈與天淵五域生態譜系',
    accentHex: '#40B59A',
    accentToken: 'var(--pillar-myriad)',
    order: 7,
    isCorePillar: false,
  },
  polity: {
    key: 'polity',
    label: '核心勢力與門派',
    shortLabel: '勢力',
    description: '五域政權、江湖宗門、太玄古文明與商盟勢力譜系',
    accentHex: '#A470B8',
    accentToken: 'var(--pillar-polity)',
    order: 8,
    isCorePillar: false,
  },
  item: {
    key: 'item',
    label: '神兵與核心器物',
    shortLabel: '神兵',
    description: '六俠佩兵、太玄兵裝譜、古印與關鍵器物',
    accentHex: '#CC7D62',
    accentToken: 'var(--pillar-item)',
    order: 9,
    isCorePillar: false,
  },
  martial_art: {
    key: 'martial_art',
    label: '武學與絕學',
    shortLabel: '武學',
    description: '武道六境、劍刀醫道與六俠合擊傳承譜系',
    accentHex: '#CF6484',
    accentToken: 'var(--pillar-martial)',
    order: 10,
    isCorePillar: false,
  },
  chronicle: {
    key: 'chronicle',
    label: '三千年編年史',
    shortLabel: '編年史',
    description: '自自然深時、太玄盛世至承元末卷之三千年歷史紀元',
    accentHex: '#8AA85E',
    accentToken: 'var(--pillar-chronicle)',
    order: 11,
    isCorePillar: false,
  },
  construct: {
    key: 'construct',
    label: '機關造物與暗衛',
    shortLabel: '機關暗衛',
    description: '前傳冷油影衛、無骨雙骨暗傀與暗鐵死士等非九大機關生命之造物與改造體',
    accentHex: '#7A8C99',
    accentToken: 'var(--pillar-construct)',
    order: 12,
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
  if (
    value === 'myriad_life' ||
    value === 'life' ||
    value === '萬靈' ||
    value === '九州萬靈' ||
    value === '九州萬靈與天下異族'
  ) {
    return 'myriad_life';
  }
  if (value === 'polity' || value === 'faction' || value === '勢力') return 'polity';
  if (value === 'martial_art' || value === '武學') return 'martial_art';
  if (value === 'item' || value === '器物') return 'item';
  if (value === 'chronicle' || value === 'era' || value === '編年史') return 'chronicle';
  if (
    value === 'construct' ||
    value === 'shadow_guard' ||
    value === '機關造物與暗衛' ||
    value === '機關造物' ||
    value === '機關暗衛' ||
    value === '暗衛'
  ) {
    return 'construct';
  }
  return (value || 'character') as WikiCategoryKey;
}

export type CategoryFilterKey = WikiCategoryKey | 'all' | 'all_characters';

export function resolveCategoryQueryParam(raw: string | null | undefined): CategoryFilterKey {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value || value === 'all' || value === '全部') return 'all';
  if (
    value === 'all_characters' ||
    value === 'characters' ||
    value === '全人物' ||
    value === '人物'
  ) {
    return 'all_characters';
  }
  if (value === 'character' || value === 'char' || value === '正傳六俠') return 'character';
  if (value === 'featured_character' || value === 'featured' || value === '重點人物') {
    return 'featured_character';
  }
  if (
    value === 'divine_beast' ||
    value === 'creature' ||
    value === 'beast' ||
    value === '神獸' ||
    value === '九大神獸'
  ) {
    return 'creature';
  }
  if (value === 'asi' || value === '九大asi' || value === '九大 asi') return 'asi';
  if (
    value === 'mechanical_life' ||
    value === 'mech' ||
    value === '機關生命' ||
    value === '九大機關生命'
  ) {
    return 'mech';
  }
  if (
    value === 'location' ||
    value === 'loc' ||
    value === '地點' ||
    value === '場景' ||
    value === '核心場景與地理'
  ) {
    return 'location';
  }
  if (
    value === 'myriad_life' ||
    value === 'life' ||
    value === '萬靈' ||
    value === '萬靈異族' ||
    value === '九州萬靈與天下異族'
  ) {
    return 'myriad_life';
  }
  if (
    value === 'polity' ||
    value === 'faction' ||
    value === 'sect' ||
    value === '勢力' ||
    value === '門派' ||
    value === '核心勢力與門派'
  ) {
    return 'polity';
  }
  if (
    value === 'item' ||
    value === 'weapon' ||
    value === '神兵' ||
    value === '器物' ||
    value === '神兵與核心器物'
  ) {
    return 'item';
  }
  if (
    value === 'martial_art' ||
    value === 'martial' ||
    value === '武學' ||
    value === '武學與絕學'
  ) {
    return 'martial_art';
  }
  if (
    value === 'era' ||
    value === 'chronicle' ||
    value === '編年史' ||
    value === '三千年編年史'
  ) {
    return 'chronicle';
  }
  if (
    value === 'construct' ||
    value === 'shadow_guard' ||
    value === '機關暗衛' ||
    value === '機關造物' ||
    value === '暗衛' ||
    value === '機關造物與暗衛'
  ) {
    return 'construct';
  }
  return normalizeCategoryKey(value);
}

export function getCategoryQueryValue(key: CategoryFilterKey): string {
  switch (key) {
    case 'creature':
      return 'divine_beast';
    case 'mech':
      return 'mechanical_life';
    case 'chronicle':
      return 'era';
    default:
      return String(key).toLowerCase();
  }
}

export function matchesCategoryFilter(
  entry: { category: string; rawCategory?: string },
  filter: CategoryFilterKey,
): boolean {
  const f = String(filter).trim().toLowerCase();
  if (!f || f === 'all') return true;
  const cat = entry.category.trim().toLowerCase();
  if (f === 'all_characters') {
    return cat === 'character' || cat === 'featured_character';
  }
  if (cat === f) return true;
  if (f === 'character' || f === 'featured_character') {
    return false;
  }
  const normalizedRaw = normalizeCategoryKey(entry.rawCategory).trim().toLowerCase();
  return normalizedRaw === f;
}

export const CATEGORY_NAV_ITEMS: Array<{
  key: WikiCategoryKey;
  queryValue: string;
  label: string;
  shortLabel: string;
}> = [
  { key: 'character', queryValue: 'character', label: '正傳六俠', shortLabel: '六俠' },
  { key: 'featured_character', queryValue: 'featured_character', label: '重點人物', shortLabel: '重點人物' },
  { key: 'creature', queryValue: 'divine_beast', label: '九大神獸', shortLabel: '神獸' },
  { key: 'asi', queryValue: 'asi', label: '九大 ASI', shortLabel: 'ASI' },
  { key: 'mech', queryValue: 'mechanical_life', label: '九大機關生命', shortLabel: '機關' },
  { key: 'construct', queryValue: 'construct', label: '機關造物與暗衛', shortLabel: '機關暗衛' },
  { key: 'location', queryValue: 'location', label: '核心場景與地理', shortLabel: '場景' },
  { key: 'myriad_life', queryValue: 'myriad_life', label: '九州萬靈與天下異族', shortLabel: '萬靈異族' },
  { key: 'polity', queryValue: 'polity', label: '核心勢力與門派', shortLabel: '勢力' },
  { key: 'item', queryValue: 'item', label: '神兵與核心器物', shortLabel: '神兵' },
  { key: 'martial_art', queryValue: 'martial_art', label: '武學與絕學', shortLabel: '武學' },
  { key: 'chronicle', queryValue: 'era', label: '三千年編年史', shortLabel: '編年史' },
];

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

export type GlobalEraFilterKey = 'all' | 'prequel' | 'main' | 'sequel';

export const GLOBAL_ERA_GROUPS: Record<Exclude<GlobalEraFilterKey, 'all'>, readonly string[]> = {
  prequel: ['前傳', '太玄紀元', '雨城', '外傳', '太古深時', '古史 P 軸', '太玄之前', '中古'],
  main: ['正傳', '正傳（側面提及）', '正傳（回憶提及）', '正傳前夕', '當世 M 軸', '戰後紀元'],
  sequel: ['後傳'],
};

export const GLOBAL_ERA_OPTIONS: ReadonlyArray<{
  key: GlobalEraFilterKey;
  label: string;
  shortLabel: string;
}> = [
  { key: 'all', label: '全部紀元', shortLabel: '全部' },
  { key: 'prequel', label: '前傳', shortLabel: '前傳' },
  { key: 'main', label: '正傳', shortLabel: '正傳' },
  { key: 'sequel', label: '後傳', shortLabel: '後傳' },
];

export function resolveEraQueryParam(raw: string | null | undefined): GlobalEraFilterKey {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'prequel' || value === 'pre' || value === '前傳' || value === '太玄紀元') return 'prequel';
  if (value === 'main' || value === '正傳') return 'main';
  if (value === 'sequel' || value === 'seq' || value === '後傳') return 'sequel';
  return 'all';
}

export function matchesGlobalEraFilter(eraList: readonly string[] | undefined, filter: GlobalEraFilterKey): boolean {
  if (filter === 'all') return true;
  if (!eraList || eraList.length === 0) return false;
  const targets = GLOBAL_ERA_GROUPS[filter];
  return eraList.some((era) => {
    const trimmed = era.trim();
    if (targets.includes(trimmed)) return true;
    if (filter === 'sequel' && trimmed.includes('後傳')) return true;
    if (filter === 'prequel' && (trimmed.includes('前傳') || trimmed.includes('太玄'))) return true;
    if (filter === 'main' && trimmed.includes('正傳')) return true;
    return false;
  });
}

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
