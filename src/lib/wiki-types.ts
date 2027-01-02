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

export type SpoilerTier = 'safe' | 'prequel' | 'main' | 'sequel' | 'endgame';

export type SpoilerLevel = 'spoiler-free' | 'prequel-read' | 'main-read' | 'full-canon';

export type WikiAssetStatus =
  | 'CANON'
  | 'CANDIDATE'
  | 'LEGACY'
  | 'NEEDS_REVIEW'
  | 'LOCATION_REFERENCE'
  | 'MISSING';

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
  safeSummary?: string;
  imagePath: string | null;
  storycardPath: string | null;
  imageMissing: boolean;
  imageFit?: 'cover' | 'contain';
  artStatus?: string;
  assetStatus?: WikiAssetStatus;
  entryCanonStatus?: 'CANON' | 'LEGACY';
  assetId?: string;
  sharedAssetWith?: string[];
  imageSpoilerTier?: SpoilerTier;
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
  safeSummary?: string;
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

export interface BookSurfaceCrop {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface BookSurfaceAsset {
  available: boolean;
  imagePath: string | null;
  width?: number;
  height?: number;
  sourceSha256?: string;
  cropBox?: BookSurfaceCrop;
  status: 'approved' | 'missing';
  statusLabel: string;
}

export interface BookEdition {
  volumeId: string;
  editionId: string;
  series: 'prequel' | 'main' | 'sequel';
  seriesLabel: string;
  volumeNumber: number;
  volumeLabel: string;
  volumeSlug: string;
  title: string;
  englishTitle?: string;
  chapterCount: number;
  sourceVersion: string;
  approved: boolean;
  coverFront: BookSurfaceAsset;
  coverSpine: BookSurfaceAsset;
  coverBack: BookSurfaceAsset;
  coverFullWrap: BookSurfaceAsset;
  shelfAspectRatio: number;
  spineRatio?: number;
}

export interface BookPreviewManifest {
  version: string;
  totalVolumes: number;
  editions: BookEdition[];
}

export type SceneEraKey = 'prequel' | 'main' | 'sequel_v1' | 'sequel_v2';

export type SceneTheme = 'wuxia' | 'scifi';

export type SceneApprovalStatus =
  | 'approved_story_scene'
  | 'location_reference'
  | 'candidate'
  | 'missing';

export interface SceneItem {
  id: string;
  filename: string;
  title: string;
  era: SceneEraKey;
  eraLabel: string;
  theme: SceneTheme;
  volume?: string;
  volumeId?: string;
  chapter?: string;
  chapterNumber?: number;
  chapterTitle?: string;
  chapterOrder: number;
  role?: 'primary' | 'alternate' | 'location_ref';
  approvalStatus?: SceneApprovalStatus;
  imagePath: string | null;
  status: 'available' | 'pending';
  width?: number;
  height?: number;
  bytes?: number;
  sha256?: string;
  aspectOrientation?: 'landscape' | 'portrait' | 'square';
  caption: string;
  linkedId?: string;
  linkedEntryName?: string;
  linkedCategory?: string;
  sourceDir: string;
  spoilerTier: SpoilerTier;
}

export interface ScenesManifest {
  generatedAt: string;
  totalScenes: number;
  availableCount: number;
  pendingCount: number;
  unannotatedSpoilerCount?: number;
  countsByEra: Record<SceneEraKey, number>;
  scenes: SceneItem[];
}

export interface ChapterRosterItem {
  chapterId: string;
  volumeId: string;
  series: 'prequel' | 'main' | 'sequel';
  volumeNumber: number;
  volumeSlug: string;
  volumeTitle: string;
  chapterNumber: number;
  chapterLabel: string;
  chapterTitle: string;
  slug: string;
  href: string;
  spoilerTier: SpoilerTier;
  primarySceneId: string | null;
  alternateSceneIds: string[];
  locationRefIds: string[];
  sharedSceneFromChapterId?: string | null;
  sceneStatus: 'approved_story_scene' | 'location_reference' | 'candidate' | 'missing';
  linkedEntryIds: string[];
  prevHref: string | null;
  prevLabel: string | null;
  nextHref: string | null;
  nextLabel: string | null;
}

export interface VolumeRoster {
  volumeId: string;
  series: 'prequel' | 'main' | 'sequel';
  volumeNumber: number;
  volumeSlug: string;
  volumeLabel: string;
  title: string;
  englishTitle?: string;
  href: string;
  chapterCount: number;
  coveredCount: number;
  uniqueSceneCount: number;
  locationRefCount: number;
  missingCount: number;
  prevHref: string | null;
  nextHref: string | null;
  chapters: ChapterRosterItem[];
}

export interface ChapterRosterManifest {
  version: string;
  totalVolumes: number;
  totalChapters: number;
  coveredChapters: number;
  uniqueSceneAssets: number;
  volumes: VolumeRoster[];
}

export interface ImageDerivativeVariant {
  width: number;
  height: number;
  path: string;
  bytes: number;
}

export interface ImageDerivativeRecord {
  sha12: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
  variants: ImageDerivativeVariant[];
}

export interface ImageDerivativesManifest {
  version: string;
  items: Record<string, ImageDerivativeRecord>;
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
  heldVisibilityCount?: number;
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
