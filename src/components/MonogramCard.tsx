import { Maximize2 } from 'lucide-react';
import type { PaletteEntry, WikiCategoryKey } from '@/lib/wiki-types';
import { getPillarCssColor } from './PillarIcon';

interface MonogramCardProps {
  id: string;
  name: string;
  monogram: string;
  category: WikiCategoryKey;
  group: string;
  imagePath: string | null;
  palette?: PaletteEntry[];
  variant?: 'card' | 'infobox' | 'drawer';
  fit?: 'cover' | 'contain';
  imageAlt?: string;
  showZoomLink?: boolean;
}

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export function MonogramCard({
  id,
  name,
  monogram,
  category,
  group,
  imagePath,
  palette = [],
  variant = 'card',
  fit = 'cover',
  imageAlt,
  showZoomLink = false,
}: MonogramCardProps) {
  const accent = getPillarCssColor(category);

  if (imagePath) {
    const rawSrc = imagePath.startsWith('/') ? `${BASE_PATH}${imagePath}` : imagePath;
    const resolvedSrc = encodeURI(rawSrc);
    const altText = imageAlt ?? `${name}（${group}）官方定妝圖`;

    if (fit === 'contain') {
      if (variant === 'card') {
        return (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <img
              src={resolvedSrc}
              alt={altText}
              className="h-full w-full object-contain p-0.5"
              loading="lazy"
              decoding="async"
            />
          </div>
        );
      }
      return (
        <div className="relative overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          <img
            src={resolvedSrc}
            alt={altText}
            className="h-auto max-h-[520px] w-full object-contain"
            loading={variant === 'infobox' ? 'eager' : 'lazy'}
            decoding="async"
          />
          {showZoomLink && (
            <a
              href={resolvedSrc}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`在新分頁開啟 ${altText} 原圖`}
              title="檢視高畫質原圖"
              className="transition-surface absolute top-2 right-2 inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/90 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
            >
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>檢視原圖</span>
            </a>
          )}
        </div>
      );
    }

    const isLandscapeVisual =
      category === 'location' || category === 'polity' || category === 'myriad_life';
    const isSquareVisual =
      category === 'item' || category === 'martial_art' || category === 'chronicle';
    const isEmblemImage = /_emblem\.(png|jpe?g|webp|avif)$/i.test(imagePath);
    const isWideAsset = /_(?:item|concept)\.(png|jpe?g|webp|avif)$/i.test(imagePath);
    const infoboxAspectClass = isEmblemImage
      ? 'aspect-square w-full bg-[var(--bg-canvas)]'
      : isSquareVisual && isWideAsset
        ? 'aspect-[3/2] w-full'
        : isLandscapeVisual
          ? 'aspect-[4/3] w-full'
          : isSquareVisual
            ? 'aspect-square w-full'
            : 'aspect-[4/5] w-full';
    const imgFitClass =
      variant === 'infobox' && isEmblemImage
        ? 'object-contain p-2'
        : `object-cover ${isLandscapeVisual || isSquareVisual ? 'object-center' : 'object-top'}`;
    return (
      <div
        className={`relative overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${
          variant === 'infobox'
            ? infoboxAspectClass
            : variant === 'drawer'
              ? 'aspect-[4/3] w-full'
              : 'aspect-square w-16 shrink-0'
        }`}
      >
        <img
          src={resolvedSrc}
          alt={altText}
          className={`h-full w-full ${imgFitClass}`}
          loading={variant === 'infobox' ? 'eager' : 'lazy'}
          decoding="async"
        />
        {showZoomLink && variant !== 'card' && (
          <a
            href={resolvedSrc}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`在新分頁開啟 ${altText} 原圖`}
            title="檢視高畫質原圖"
            className="transition-surface absolute top-2 right-2 inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/90 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>檢視原圖</span>
          </a>
        )}
      </div>
    );
  }

  const missingLabel =
    category === 'location'
      ? '官方場景圖待補'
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
                  : '官方定妝圖待補';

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
          {palette.map((item) => (
            <span
              key={item.hex}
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
