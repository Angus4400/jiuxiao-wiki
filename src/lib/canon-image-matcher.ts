export interface CanonImageFile {
  filename: string;
  webPath: string;
}

export interface ImageMatchInput {
  id: string;
  name: string;
  category: string;
  requestedPortrait?: string;
  requestedStorycard?: string;
  requestedGalleryFiles?: string[];
}

export interface ImageMatchResult {
  imagePath: string | null;
  storycardPath: string | null;
  galleryPaths: Record<string, string>;
  imageMissing: boolean;
  matchLayer: 'id' | 'name' | 'none';
  matchedFiles: string[];
}

export interface BatchImageMatchSummary {
  byId: Map<string, ImageMatchResult>;
  layer1EntryCount: number;
  layer2EntryCount: number;
  layer2Matches: Array<{ id: string; name: string; imagePath: string }>;
  orphanImages: CanonImageFile[];
}

export const CANON_ID_PREFIX_RE =
  /^(?:CHAR|BEAST|ASI|MECH|CONSTRUCT|LOC|SECT|ART|ITEM|ERA|LIFE)_\d{3}(?:_|\.)/i;

export const BOOK_COVER_RE = /^COVER_(MAIN|PRE|SEQ)_(\d+)_(.+)\.[^.]+$/i;

export const ARTIFACT_GALLERY_EXTRA_RE =
  /^(?:六俠|前傳)_.+_(?:portrait|concept|storycard)\.[^.]+$/i;

const ROLE_SUFFIX_RE = /_(portrait|concept|emblem|item|storycard)(?=\.[^.]+$)/i;
const PUNCT_AND_SPACE_RE = /[\s・·•：:（）()「」『』《》—–\-_、，,。.]/g;
const ERA_DATE_PREFIX_RE = /^承元[一二三四五六七八九十百\d]+年$/;

const PERSON_OR_BEING_CATEGORIES = new Set([
  'character',
  'featured_character',
  'creature',
  'asi',
  'mech',
  'construct',
]);

export function isBookCoverImage(img: CanonImageFile): boolean {
  return BOOK_COVER_RE.test(img.filename);
}

export function isArtifactGalleryExtraImage(img: CanonImageFile): boolean {
  return ARTIFACT_GALLERY_EXTRA_RE.test(img.filename);
}

export function stripPunctuation(raw: string): string {
  return raw.replace(PUNCT_AND_SPACE_RE, '').trim();
}

export function normalizeForNameMatch(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const withoutRole = withoutExt.replace(/_(?:portrait|concept|emblem|item|storycard)$/i, '');
  return stripPunctuation(withoutRole).toLowerCase();
}

/**
 * Extracts deterministic Chinese canonical name keys for Layer-2 fallback matching.
 * Strips punctuation and common prefix titles/epithets (e.g. `天工・零號` -> `零號`,
 * `蒼龍・敖玄` -> `敖玄`) while avoiding overly short 1-char false positives.
 */
export function extractCanonicalNameKeys(name: string, category: string): string[] {
  const keys = new Set<string>();
  const trimmed = name.trim();
  if (!trimmed) return [];

  const full = stripPunctuation(trimmed).toLowerCase();
  if (full.length >= 2) {
    keys.add(full);
  }

  const splitParts = trimmed
    .split(/[・·•：:]/)
    .map((p) => stripPunctuation(p).toLowerCase())
    .filter((p) => p.length >= 2);

  if (splitParts.length >= 2) {
    const cat = category.trim().toLowerCase();
    if (PERSON_OR_BEING_CATEGORIES.has(cat)) {
      const trailing = splitParts[splitParts.length - 1];
      if (trailing.length >= 2) {
        keys.add(trailing);
      }
      // Also allow the leading part only for non-generic compound names >= 3 chars
      const leading = splitParts[0];
      if (leading.length >= 3) {
        keys.add(leading);
      }
    } else {
      for (const part of splitParts) {
        if (ERA_DATE_PREFIX_RE.test(part)) continue;
        if (part.length >= 2) {
          keys.add(part);
        }
      }
    }
  }

  return [...keys].sort((a, b) => b.length - a.length);
}

function sortCanonFilesDeterministic(files: CanonImageFile[]): CanonImageFile[] {
  return [...files].sort((a, b) => {
    const aPreferred = /\.(webp|png)$/i.test(a.filename) ? 0 : 1;
    const bPreferred = /\.(webp|png)$/i.test(b.filename) ? 0 : 1;
    if (aPreferred !== bPreferred) return aPreferred - bPreferred;
    return a.filename.localeCompare(b.filename, 'en');
  });
}

function pickByRolePriority(
  files: CanonImageFile[],
  requestedPortrait?: string,
  requestedStorycard?: string,
  allPool?: CanonImageFile[],
): {
  imagePath: string | null;
  storycardPath: string | null;
  matchedFiles: CanonImageFile[];
} {
  const sorted = sortCanonFilesDeterministic(files);
  const portraitBySuffix = sorted.find((img) =>
    /_portrait\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const portraitByRequest =
    requestedPortrait && allPool
      ? allPool.find(
          (img) =>
            (img.filename === requestedPortrait ||
              img.filename.toLowerCase() === requestedPortrait.toLowerCase()) &&
            !/_storycard\.(png|jpe?g|webp|avif)$/i.test(img.filename),
        )
      : undefined;
  const conceptBySuffix = sorted.find((img) =>
    /_concept\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const emblemBySuffix = sorted.find((img) =>
    /_emblem\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const itemBySuffix = sorted.find((img) =>
    /_item\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const storycardBySuffix = sorted.find((img) =>
    /_storycard\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const storycardByRequest =
    requestedStorycard && allPool
      ? allPool.find(
          (img) =>
            img.filename === requestedStorycard ||
            img.filename.toLowerCase() === requestedStorycard.toLowerCase(),
        )
      : undefined;
  const anyFallback = sorted[0];

  const storycardPath = storycardByRequest?.webPath ?? storycardBySuffix?.webPath ?? null;
  const imagePath =
    portraitBySuffix?.webPath ??
    portraitByRequest?.webPath ??
    conceptBySuffix?.webPath ??
    emblemBySuffix?.webPath ??
    itemBySuffix?.webPath ??
    storycardPath ??
    anyFallback?.webPath ??
    null;

  const matched = new Map<string, CanonImageFile>();
  for (const f of sorted) matched.set(f.webPath, f);
  if (portraitByRequest) matched.set(portraitByRequest.webPath, portraitByRequest);
  if (storycardByRequest) matched.set(storycardByRequest.webPath, storycardByRequest);

  return {
    imagePath,
    storycardPath,
    matchedFiles: [...matched.values()],
  };
}

/**
 * Two-layer zero-maintenance batch image matcher:
 *   Layer 1 (exact ID prefix): `<ID>_*` or `<ID>.*` (`_portrait` > `_concept` > `_emblem` > `_storycard` > other)
 *   Layer 2 (Chinese canonical name fallback): strictly unclaimed non-cover, non-ID-prefixed files
 *            matched against normalized entry `name` (longest key wins, exact stem tie-breaker).
 */
export function matchCanonImagesBatch(
  entries: ImageMatchInput[],
  canonImages: CanonImageFile[],
): BatchImageMatchSummary {
  const bookCoverPaths = new Set<string>();
  const galleryExtraPaths = new Set<string>();
  const nonCoverImages: CanonImageFile[] = [];

  for (const img of canonImages) {
    if (isBookCoverImage(img)) {
      bookCoverPaths.add(img.webPath);
    } else if (isArtifactGalleryExtraImage(img)) {
      galleryExtraPaths.add(img.webPath);
    } else {
      nonCoverImages.push(img);
    }
  }

  const byId = new Map<string, ImageMatchResult>();
  const claimedPaths = new Set<string>();
  let layer1EntryCount = 0;

  // Layer 1: exact <ID>_ / <ID>. prefix match (and explicit frontmatter filenames)
  for (const entry of entries) {
    const upperId = entry.id.toUpperCase();
    const idPrefixMatches = nonCoverImages.filter((img) => {
      const upperName = img.filename.toUpperCase();
      return upperName.startsWith(`${upperId}_`) || upperName.startsWith(`${upperId}.`);
    });

    const picked = pickByRolePriority(
      idPrefixMatches,
      entry.requestedPortrait,
      entry.requestedStorycard,
      nonCoverImages,
    );

    const galleryPaths: Record<string, string> = {};
    const galleryMatchedFiles: string[] = [];
    for (const reqFile of entry.requestedGalleryFiles ?? []) {
      const lowerReq = reqFile.toLowerCase();
      const found = nonCoverImages.find(
        (img) => img.filename === reqFile || img.filename.toLowerCase() === lowerReq,
      );
      if (found) {
        galleryPaths[reqFile] = found.webPath;
        claimedPaths.add(found.webPath);
        galleryMatchedFiles.push(found.webPath);
      }
    }

    if (picked.imagePath) {
      layer1EntryCount++;
      for (const f of picked.matchedFiles) {
        claimedPaths.add(f.webPath);
      }
      const allMatched = [...new Set([...picked.matchedFiles.map((f) => f.webPath), ...galleryMatchedFiles])];
      byId.set(entry.id, {
        imagePath: picked.imagePath,
        storycardPath: picked.storycardPath,
        galleryPaths,
        imageMissing: false,
        matchLayer: 'id',
        matchedFiles: allMatched,
      });
    } else {
      byId.set(entry.id, {
        imagePath: null,
        storycardPath: null,
        galleryPaths,
        imageMissing: true,
        matchLayer: 'none',
        matchedFiles: galleryMatchedFiles,
      });
    }
  }

  // Layer 2: Chinese canonical name fallback ONLY on unclaimed, non-cover, non-ID-prefixed images
  const unclaimedPool = nonCoverImages.filter(
    (img) => !claimedPaths.has(img.webPath) && !CANON_ID_PREFIX_RE.test(img.filename),
  );

  // Entries needing a primary image, or missing a storycard (only for unclaimed _storycard files)
  const entryKeysMap = new Map<string, string[]>();
  for (const entry of entries) {
    entryKeysMap.set(entry.id, extractCanonicalNameKeys(entry.name, entry.category));
  }

  const assignedLayer2Files = new Map<string, CanonImageFile[]>();

  for (const img of unclaimedPool) {
    const normalizedStem = normalizeForNameMatch(img.filename);
    if (!normalizedStem) continue;
    const isStorycardFile = /_storycard\.(png|jpe?g|webp|avif)$/i.test(img.filename);

    let bestEntry: ImageMatchInput | null = null;
    let bestKeyLen = -1;
    let bestExact = false;

    for (const entry of entries) {
      const current = byId.get(entry.id);
      if (!current) continue;
      // Don't hijack an entry that already has a Layer-1 primary image unless adding a missing storycard
      if (current.matchLayer === 'id') {
        if (!isStorycardFile || current.storycardPath) continue;
      }

      const keys = entryKeysMap.get(entry.id) ?? [];
      for (const key of keys) {
        if (normalizedStem.includes(key)) {
          const isExact = normalizedStem === key;
          const better =
            key.length > bestKeyLen ||
            (key.length === bestKeyLen && isExact && !bestExact);
          if (better) {
            bestEntry = entry;
            bestKeyLen = key.length;
            bestExact = isExact;
          }
          break; // keys sorted longest-first
        }
      }
    }

    if (bestEntry) {
      const list = assignedLayer2Files.get(bestEntry.id) ?? [];
      list.push(img);
      assignedLayer2Files.set(bestEntry.id, list);
      claimedPaths.add(img.webPath);
    }
  }

  let layer2EntryCount = 0;
  const layer2Matches: Array<{ id: string; name: string; imagePath: string }> = [];

  for (const entry of entries) {
    const extraFiles = assignedLayer2Files.get(entry.id);
    if (!extraFiles || extraFiles.length === 0) continue;

    const current = byId.get(entry.id)!;
    if (current.matchLayer === 'id') {
      // Attach supplemental storycard only
      const sc = sortCanonFilesDeterministic(extraFiles).find((f) =>
        /_storycard\.(png|jpe?g|webp|avif)$/i.test(f.filename),
      );
      if (sc && !current.storycardPath) {
        byId.set(entry.id, {
          ...current,
          storycardPath: sc.webPath,
          matchedFiles: [...current.matchedFiles, sc.webPath],
        });
      }
      continue;
    }

    const picked = pickByRolePriority(extraFiles);
    if (picked.imagePath) {
      layer2EntryCount++;
      layer2Matches.push({
        id: entry.id,
        name: entry.name,
        imagePath: picked.imagePath,
      });
      byId.set(entry.id, {
        imagePath: picked.imagePath,
        storycardPath: picked.storycardPath,
        galleryPaths: current.galleryPaths,
        imageMissing: false,
        matchLayer: 'name',
        matchedFiles: [...new Set([...current.matchedFiles, ...picked.matchedFiles.map((f) => f.webPath)])],
      });
    }
  }

  const orphanImages = canonImages
    .filter(
      (img) =>
        !bookCoverPaths.has(img.webPath) &&
        !galleryExtraPaths.has(img.webPath) &&
        !claimedPaths.has(img.webPath),
    )
    .sort((a, b) => a.webPath.localeCompare(b.webPath, 'en'));

  return {
    byId,
    layer1EntryCount,
    layer2EntryCount,
    layer2Matches,
    orphanImages,
  };
}

export function describeMatchedRole(filename: string): string {
  const m = filename.match(ROLE_SUFFIX_RE);
  return m ? m[1].toLowerCase() : 'other';
}
