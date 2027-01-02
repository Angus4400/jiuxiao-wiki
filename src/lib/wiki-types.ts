export type WikiCategoryKey =
  | 'character'
  | 'featured_character'
  | 'creature'
  | 'asi'
  | 'mech'
  | 'location'
  | 'myriad_life'
  | 'polity'
  | 'martial_art'
  | 'item'
  | 'chronicle'
  | 'construct'
  | (string & {});

export type SpoilerTier = 'safe' | 'prequel' | 'main' | 'endgame';

export type SpoilerLevel = 'spoiler-free' | 'prequel-read' | 'full-canon';

export type WikiAssetStatus = 'CANON' | 'CANDIDATE' | 'LEGACY' | 'MISSING';

export interface EntryGalleryImage {
  filename: string;
  imagePath: string;
  title: string;
  caption?: string;
  roleLabel?: string;
}

export interface PillarMeta {
  key: WikiCategoryKey;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  accentToken: string;
  order: number;
  count: number;
  isCorePillar: boolean;
}

export interface WikiHastElement {
  type: 'element';
  tagName: string;
  properties?: Record<string, string | string[] | number | boolean | undefined>;
  children: WikiHastNode[];
}

export interface WikiHastText {
  type: 'text';
  value: string;
}

export type WikiHastNode = WikiHastElement | WikiHastText;

export interface WikiSection {
  id: string;
  title: string;
  spoilerTier: SpoilerTier;
  isPrivate: boolean;
  children: WikiHastNode[];
}

export interface WikiBacklink {
  sourceId: string;
  sourceName: string;
  sourceCategory: WikiCategoryKey;
  snippet: string;
}

export interface WikiOutgoingLink {
  targetId: string;
  label: string;
  exists: boolean;
}

export interface PaletteEntry {
  role: '主色' | '輔色' | '點綴';
  hex: string;
  label: string;
}

export interface WikiEntry {
  id: string;
  legacyId?: string;
  seat?: number;
  modelCode?: string;
  name: string;
  englishName?: string;
  codename?: string;
  aliases: string[];
  personaChineseName?: string;
  candidateHumanName?: string;
  category: WikiCategoryKey;
  rawCategory: string;
  subcategory?: string;
  canonIndex?: string;
  group: string;
  domain?: string;
  mechType?: string;
  core?: string;
  era: string[];
  attributes: string[];
  theme?: string;
  faction?: string;
  region?: string;
  firstAppearance?: string;
  ageVol1?: string;
  heightCm?: string;
  weightKg?: string;
  humanForm?: string;
  nativeScale?: string;
  candidateProfile?: string;
  canonWeapon?: string;
  canonStatus?: string;
  status?: string;
  palette: PaletteEntry[];
  emblem?: string;
  cardVersion?: string;
  tags: string[];
  sources: string[];
  updated?: string;
  epigraph?: string;
  summary: string;
  imagePath: string | null;
  storycardPath: string | null;
  imageMissing: boolean;
  imageFit?: 'cover' | 'contain';
  artStatus?: string;
  assetStatus?: WikiAssetStatus;
  gallery?: EntryGalleryImage[];
  requestedImageName?: string;
  requestedStorycardName?: string;
  monogram: string;
  sections: WikiSection[];
  privateSections?: WikiSection[];
  outgoingLinks: WikiOutgoingLink[];
  backlinks: WikiBacklink[];
  plainText: string;
  sourceFolder: string;
}

export interface GraphNode {
  id: string;
  name: string;
  category: WikiCategoryKey;
  group: string;
  era: string[];
  summary: string;
  degree: number;
  monogram: string;
  imagePath: string | null;
  color: string;
}

export interface GraphLink {
  source: string;
  target: string;
  kind: 'wikilink' | 'frontmatter';
}

export interface MissingLinkRecord {
  sourceId: string;
  sourceName: string;
  targetId: string;
  label: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  missingTargets: MissingLinkRecord[];
}

export interface EraCount {
  era: string;
  count: number;
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface BookCover {
  id: string;
  filename: string;
  series: 'main' | 'prequel' | 'sequel';
  seriesLabel: string;
  volumeNumber: number;
  volumeLabel: string;
  title: string;
  imagePath: string;
}

export type SceneEraKey = 'prequel' | 'main' | 'sequel_v1' | 'sequel_v2';

export type SceneTheme = 'wuxia' | 'scifi';

export interface SceneItem {
  id: string;
  filename: string;
  title: string;
  era: SceneEraKey;
  eraLabel: string;
  theme: SceneTheme;
  volume?: string;
  chapter?: string;
  chapterOrder: number;
  imagePath: string | null;
  status: 'available' | 'pending';
  caption: string;
  linkedId?: string;
  linkedEntryName?: string;
  linkedCategory?: string;
  sourceDir: string;
  spoilerTier?: SpoilerTier;
}

export interface ScenesManifest {
  generatedAt: string;
  totalScenes: number;
  availableCount: number;
  pendingCount: number;
  countsByEra: Record<SceneEraKey, number>;
  scenes: SceneItem[];
}

export type ArtifactGroupKey = 'six_heroes' | 'divine_taixuan' | 'relics_prequel';

export interface ArtifactVisual {
  id: string;
  filename: string;
  title: string;
  group: ArtifactGroupKey;
  groupLabel: string;
  ownerLabel: string;
  ownerIds: string[];
  linkedEntryId?: string;
  eraLabel: string;
  caption: string;
  imagePath: string;
  order: number;
}

export interface WikiIndex {
  generatedAt: string;
  authorMode: boolean;
  totalEntries: number;
  pillars: PillarMeta[];
  eras: EraCount[];
  tags: TagCount[];
  covers: BookCover[];
  artifacts: ArtifactVisual[];
  entries: WikiEntry[];
}

export interface BuildManifest {
  generatedAt: string;
  authorMode: boolean;
  totalParsedEntries: number;
  countsByPillar: Record<string, number>;
  skippedPrivateFilesCount: number;
  skippedFolders: string[];
  strippedPrivateSectionsCount: number;
  matchedPortraitCount: number;
  matchedStorycardCount: number;
  coverCount: number;
  artifactGalleryCount: number;
  missingImageCount: number;
  missingImages: Array<{ id: string; name: string; requested?: string }>;
  layer2MatchedImages?: Array<{ id: string; name: string; imagePath: string }>;
  orphanImageCount: number;
  orphanImages: string[];
  missingLinkTargets: MissingLinkRecord[];
  canonArtFileCount: number;
}
