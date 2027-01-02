const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/**
 * Single idempotent asset URL resolver supporting NEXT_PUBLIC_BASE_PATH
 * and CJK / space paths without double-encoding.
 */
export function resolveAssetUrl(rawPath: string | null | undefined): string {
  if (!rawPath) return '';
  if (/^(https?:|data:|blob:)/i.test(rawPath)) {
    return rawPath;
  }
  // Decode once if already percent-encoded so we never double-encode
  let normalized = rawPath;
  try {
    normalized = decodeURI(rawPath);
  } catch {
    normalized = rawPath;
  }
  const withBase =
    normalized.startsWith('/')
      ? BASE_PATH && !normalized.startsWith(`${BASE_PATH}/`) && normalized !== BASE_PATH
        ? `${BASE_PATH}${normalized}`
        : normalized
      : BASE_PATH
        ? `${BASE_PATH}/${normalized}`
        : `/${normalized}`;
  return encodeURI(withBase);
}

export function resolveSiteHref(routePath: string): string {
  if (/^(https?:|mailto:|#)/i.test(routePath)) return routePath;
  return routePath.startsWith('/') ? routePath : `/${routePath}`;
}

export const CANONICAL_SITE_ORIGIN = 'https://angus4400.github.io';
export const CANONICAL_BASE_PATH = BASE_PATH || '/jiuxiao-wiki';

export function buildCanonicalUrl(routePath: string): string {
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  const withSlash = clean.endsWith('/') || /\.[a-z0-9]+$/i.test(clean) ? clean : `${clean}/`;
  return `${CANONICAL_SITE_ORIGIN}${CANONICAL_BASE_PATH}${withSlash}`;
}
