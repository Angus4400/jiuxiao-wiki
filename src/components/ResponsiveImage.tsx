'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/asset-url';
import type { ImageDerivativeRecord } from '@/lib/wiki-types';

export interface ResponsiveImageProps {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  derivative?: ImageDerivativeRecord | null;
  width?: number;
  height?: number;
  fallbackLabel?: string;
  onClick?: () => void;
}

export function ResponsiveImage({
  src,
  alt,
  className = '',
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  priority = false,
  derivative,
  width,
  height,
  fallbackLabel = '圖片暫時無法載入',
  onClick,
}: ResponsiveImageProps) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setFailed(false);
    setRetry(0);
  }, [src]);

  const variants = derivative?.variants ?? [];
  const webpSrcSet =
    variants.length > 0 && retry === 0
      ? variants
          .map((v) => `${resolveAssetUrl(v.path)} ${v.width}w`)
          .join(', ')
      : undefined;

  // Prefer largest WebP variant as card fallback img src (HD native loads only in lightbox!)
  const bestThumbPath =
    variants.length > 0 && retry === 0
      ? variants[Math.min(variants.length - 1, 2)].path
      : src;
  const resolvedFallback = resolveAssetUrl(bestThumbPath);
  const imgSrc =
    retry > 0
      ? `${resolveAssetUrl(src)}${src.includes('?') ? '&' : '?'}retry=${retry}`
      : resolvedFallback;

  const naturalW = width ?? derivative?.width;
  const naturalH = height ?? derivative?.height;

  if (failed) {
    return (
      <div
        role="img"
        aria-label={`${alt}（載入失敗）`}
        className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--bg-elevated)] p-3 text-center"
      >
        <p className="text-xs font-medium text-[var(--fg-secondary)]">{fallbackLabel}</p>
        <p className="text-[0.68rem] text-[var(--fg-muted)]">網絡逾時或連線中斷（非缺圖）</p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFailed(false);
            setRetry((r) => r + 1);
          }}
          className="transition-surface inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
        >
          <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          <span>重試</span>
        </button>
      </div>
    );
  }

  return (
    <picture className="block h-full w-full">
      {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
      <img
        src={imgSrc}
        alt={alt}
        width={naturalW}
        height={naturalH}
        sizes={webpSrcSet ? sizes : undefined}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        onError={() => setFailed(true)}
        onClick={onClick}
        className={className}
      />
    </picture>
  );
}
