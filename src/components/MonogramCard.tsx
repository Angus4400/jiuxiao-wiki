'use client';

import { EyeOff, Maximize2 } from 'lucide-react';
import type {
  ImageDerivativeRecord,
  PaletteEntry,
  WikiAssetStatus,
  WikiCategoryKey,
} from '@/lib/wiki-types';
import { getPillarCssColor } from './PillarIcon';
import { ResponsiveImage } from './ResponsiveImage';
import { resolveAssetUrl } from '@/lib/asset-url';

interface MonogramCardProps {
  id: string;
  name: string;
  monogram: string;
  category: WikiCategoryKey;
  group: string;
  imagePath: string | null;
  assetStatus?: WikiAssetStatus;
  derivative?: ImageDerivativeRecord | null;
  palette?: PaletteEntry[];
  variant?: 'card' | 'infobox' | 'drawer';
  fit?: 'cover' | 'contain';
  imageAlt?: string;
  showZoomLink?: boolean;
  onZoomClick?: () => void;
  spoilerLocked?: boolean;
  priority?: boolean;
}

export function buildAccurateAltText({
  name,
  group,
  category,
  assetStatus,
  spoilerLocked,
}: {
  name: string;
  group: string;
  category: WikiCategoryKey;
  assetStatus?: WikiAssetStatus;
  spoilerLocked?: boolean;
}): string {
  if (spoilerLocked) {
    return `${name}（已啟用防劇透遮蔽）`;
  }
  const roleLabel =
    category === 'location'
      ? '場景設定圖'
      : category === 'polity'
        ? '勢力徽記'
        : category === 'item'
          ? '兵器器物圖'
          : category === 'martial_art'
            ? '武學概念圖'
            : category === 'chronicle'
              ? '紀元概念圖'
              : category === 'myriad_life'
                ? '萬靈圖鑑'
                : category === 'construct'
                  ? '機關造物圖'
                  : '角色立繪';

  if (assetStatus === 'CANDIDATE') return `${name}（${group}）候選預覽${roleLabel}（待作者裁決）`;
  if (assetStatus === 'LEGACY') return `${name}（歷史封存舊圖／非現行正史）`;
  if (assetStatus === 'LOCATION_REFERENCE') return `${name}（核定場景參考圖）`;
  if (assetStatus === 'NEEDS_REVIEW') return `${name}（多重候選待複核）`;
  return `${name}（${group}）${roleLabel}`;
}

export function MonogramCard({
  id,
  name,
  monogram,
  category,
  group,
  imagePath,
  assetStatus,
  derivative,
  palette = [],
  variant = 'card',
  fit = 'cover',
  imageAlt,
  showZoomLink = false,
  onZoomClick,
  spoilerLocked = false,
  priority = false,
}: MonogramCardProps) {
  const accent = getPillarCssColor(category);

  if (spoilerLocked) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-center ${
          variant === 'infobox'
            ? 'aspect-[4/5] w-full p-5'
            : variant === 'drawer'
              ? 'aspect-[4/3] w-full p-4'
              : 'h-16 w-16 shrink-0 p-1'
        }`}
        aria-label={`${name}（已啟用防劇透遮蔽）`}
      >
        <EyeOff className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
        {variant !== 'card' && (
          <span className="mt-2 text-xs text-[var(--fg-secondary)]">圖像已依閱讀進度遮蔽</span>
        )}
      </div>
    );
  }

  if (imagePath) {
    const altText =
      imageAlt ?? buildAccurateAltText({ name, group, category, assetStatus, spoilerLocked });
    const rawHref = resolveAssetUrl(imagePath);

    if (fit === 'contain') {
      if (variant === 'card') {
        return (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <ResponsiveImage
              src={imagePath}
              derivative={derivative}
              alt={altText}
              sizes="64px"
              className="h-full w-full object-contain p-0.5"
            />
          </div>
        );
      }
      return (
        <div className="relative overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          <ResponsiveImage
            src={imagePath}
            derivative={derivative}
            alt={altText}
            priority={priority}
            sizes={variant === 'infobox' ? '(max-width: 1024px) 92vw, 340px' : '320px'}
            className="h-auto max-h-[520px] w-full object-contain"
          />
          {showZoomLink &&
            (onZoomClick ? (
              <button
                type="button"
                onClick={onZoomClick}
                aria-label={`高清放大 ${altText}`}
                className="transition-surface absolute top-2 right-2 inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>高清放大</span>
              </button>
            ) : (
              <a
                href={rawHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`在新分頁開啟 ${altText} 原圖`}
                className="transition-surface absolute top-2 right-2 inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>檢視原圖</span>
              </a>
            ))}
        </div>
      );
    }

    const isLandscapeVisual =
      category === 'location' || category === 'polity' || category === 'myriad_life';
    const isSquareVisual =
      category === 'item' || category === 'martial_art' || category === 'chronicle';
    const isEmblemImage = /_emblem\.(png|jpe?g|webp|avif)$/i.test(imagePath);
    const isWideAsset = /_(?:item|concept)\.(png|jpe?g|webp|avif)$/i.test(imagePath);
    const isCinematic16x9 =
      assetStatus === 'LOCATION_REFERENCE' ||
      /\/assets\/scenes\//i.test(imagePath) ||
      Boolean(derivative && derivative.width > 0 && derivative.height > 0 && derivative.width / derivative.height >= 1.55);
    const infoboxAspectClass = isCinematic16x9
      ? 'aspect-[16/9] w-full bg-[var(--bg-canvas)]'
      : isEmblemImage
        ? 'aspect-square w-full bg-[var(--bg-canvas)]'
        : isSquareVisual && isWideAsset
          ? 'aspect-[3/2] w-full'
          : isLandscapeVisual
            ? 'aspect-[4/3] w-full'
            : isSquareVisual
              ? 'aspect-square w-full'
              : 'aspect-[4/5] w-full';
    const imgFitClass =
      variant === 'infobox' && (isEmblemImage || isCinematic16x9)
        ? isEmblemImage
          ? 'object-contain p-2'
          : 'object-contain'
        : variant === 'drawer' && isCinematic16x9
          ? 'object-contain bg-[var(--bg-canvas)]'
          : `object-cover ${isLandscapeVisual || isSquareVisual ? 'object-center' : 'object-top'}`;

    return (
      <div
        className={`relative overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${
          variant === 'infobox'
            ? infoboxAspectClass
            : variant === 'drawer'
              ? isCinematic16x9
                ? 'aspect-[16/9] w-full bg-[var(--bg-canvas)]'
                : 'aspect-[4/3] w-full'
              : 'aspect-square w-16 shrink-0'
        }`}
      >
        <ResponsiveImage
          src={imagePath}
          derivative={derivative}
          alt={altText}
          priority={priority}
          sizes={
            variant === 'card'
              ? '64px'
              : variant === 'infobox'
                ? '(max-width: 1024px) 92vw, 340px'
                : '320px'
          }
          className={`h-full w-full ${imgFitClass}`}
        />
        {showZoomLink &&
          variant !== 'card' &&
          (onZoomClick ? (
            <button
              type="button"
              onClick={onZoomClick}
              aria-label={`高清放大 ${altText}`}
              className="transition-surface absolute top-2 right-2 inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
            >
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>高清放大</span>
            </button>
          ) : (
            <a
              href={rawHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`在新分頁開啟 ${altText} 原圖`}
              className="transition-surface absolute top-2 right-2 inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
            >
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>檢視原圖</span>
            </a>
          ))}
      </div>
    );
  }

  const missingLabel =
    assetStatus === 'CANDIDATE'
      ? '造型候選留存私人庫／待作者核准'
      : assetStatus === 'NEEDS_REVIEW'
        ? '候選圖待人工複核'
        : category === 'location'
          ? '正式環境圖待補'
          : category === 'polity'
            ? '官方徽記圖待補'
            : category === 'item'
              ? '官方器物圖待補'
              : category === 'martial_art'
                ? '官方武學圖待補'
                : category === 'chronicle'
                  ? '官方時代概念圖待補'
                  : category === 'myriad_life'
                    ? '官方萬靈圖鑑待補'
                    : category === 'construct'
                      ? '官方機關造物圖待補'
                      : '正式立繪待補';

  if (variant === 'card') {
    return (
      <div
        className="relative flex h-16 w-16 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
        aria-label={`${name}（${missingLabel}）`}
      >
        <span
          className="pointer-events-none absolute inset-1 rounded border opacity-55"
          style={{ borderColor: accent }}
          aria-hidden="true"
        />
        <span
          className="font-display text-xl font-bold leading-none tracking-wide"
          style={{ color: accent }}
        >
          {monogram.slice(0, 2)}
        </span>
        <span className="mt-1 font-mono-id text-[0.6rem] leading-none text-[var(--fg-muted)]">
          {id.split('_')[1] ?? id}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-6 text-center ${
        variant === 'infobox' ? 'aspect-[4/5]' : 'aspect-[16/9]'
      }`}
      aria-label={`${name}（${missingLabel}）`}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
        viewBox="0 0 240 240"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="120" cy="112" r="76" fill="none" stroke="currentColor" strokeWidth="0.7" style={{ color: accent }} />
        <circle cx="120" cy="112" r="58" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 5" style={{ color: accent }} />
        <line x1="20" y1="112" x2="220" y2="112" stroke="currentColor" strokeWidth="0.35" opacity="0.5" style={{ color: accent }} />
        <line x1="120" y1="16" x2="120" y2="208" stroke="currentColor" strokeWidth="0.35" opacity="0.5" style={{ color: accent }} />
      </svg>

      <div
        className="relative flex h-24 w-24 items-center justify-center rounded-md border-2 bg-[var(--bg-surface)]"
        style={{ borderColor: accent }}
      >
        <span
          className="font-display text-4xl font-bold tracking-widest"
          style={{ color: accent }}
        >
          {monogram}
        </span>
      </div>

      <p className="relative mt-4 font-mono-id text-xs text-[var(--fg-secondary)]">{id}</p>
      <p className="relative mt-1 text-xs text-[var(--fg-muted)]">{missingLabel}</p>

      {palette.length > 0 && (
        <div className="relative mt-4 flex items-center gap-1.5" aria-label="美術配色基準">
          {palette.map((item, idx) => (
            <span
              key={`${item.hex}-${idx}`}
              className="h-2.5 w-8 rounded-sm border border-[var(--border-subtle)]"
              style={{ backgroundColor: item.hex }}
              title={`${item.role}：${item.label}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
