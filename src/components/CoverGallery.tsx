'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, Grid2x2, Maximize2, Rows3, X } from 'lucide-react';
import type { BookCover } from '@/lib/wiki-types';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

type SeriesFilter = 'all' | 'main' | 'prequel' | 'sequel';

interface CoverGalleryProps {
  covers: BookCover[];
}

function resolveCoverSrc(imagePath: string): string {
  const raw = imagePath.startsWith('/') ? `${BASE_PATH}${imagePath}` : imagePath;
  return encodeURI(raw);
}

export function CoverGallery({ covers }: CoverGalleryProps) {
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('all');
  const [mobileLayout, setMobileLayout] = useState<'scroll' | 'grid'>('scroll');
  const [activeCoverIndex, setActiveCoverIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const mainCovers = useMemo(() => covers.filter((c) => c.series === 'main'), [covers]);
  const prequelCovers = useMemo(() => covers.filter((c) => c.series === 'prequel'), [covers]);
  const sequelCovers = useMemo(() => covers.filter((c) => c.series === 'sequel'), [covers]);

  const orderedVisible = useMemo(() => {
    if (seriesFilter === 'main') return mainCovers;
    if (seriesFilter === 'prequel') return prequelCovers;
    if (seriesFilter === 'sequel') return sequelCovers;
    return [...mainCovers, ...prequelCovers, ...sequelCovers];
  }, [seriesFilter, mainCovers, prequelCovers, sequelCovers]);

  const activeCover = activeCoverIndex !== null ? orderedVisible[activeCoverIndex] ?? null : null;

  // Open/close native modal <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeCoverIndex !== null && activeCover) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeCoverIndex, activeCover]);

  // Safari fallback for closedby="any" light dismiss (modern-web-guidance dialog)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setActiveCoverIndex(null);
    };
    dialog.addEventListener('close', handleClose);

    let cleanupPointer: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer?.();
    };
  }, []);

  // Keyboard left/right navigation inside lightbox
  useEffect(() => {
    if (activeCoverIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveCoverIndex((prev) =>
          prev === null ? null : (prev - 1 + orderedVisible.length) % orderedVisible.length,
        );
      } else if (e.key === 'ArrowRight') {
        setActiveCoverIndex((prev) => (prev === null ? null : (prev + 1) % orderedVisible.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCoverIndex, orderedVisible.length]);

  if (covers.length === 0) return null;

  const openCover = (cover: BookCover) => {
    const idx = orderedVisible.findIndex((c) => c.id === cover.id);
    if (idx >= 0) setActiveCoverIndex(idx);
  };

  const renderGroup = (
    title: string,
    subtitle: string,
    items: BookCover[],
    series: 'main' | 'prequel' | 'sequel',
  ) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-[var(--fg-primary)]">{title}</h3>
        <span className="tabular-nums text-xs text-[var(--fg-muted)]">{subtitle}</span>
      </div>
      <div
        className={
          series === 'main'
            ? mobileLayout === 'scroll'
              ? 'flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-3'
              : 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3'
            : mobileLayout === 'scroll'
              ? 'flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0 md:grid-cols-4 lg:grid-cols-5'
              : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5'
        }
      >
        {items.map((cover) => {
          const src = resolveCoverSrc(cover.imagePath);
          return (
            <button
              key={cover.id}
              type="button"
              onClick={() => openCover(cover)}
              className={`transition-surface group flex flex-col overflow-hidden rounded-xl border text-left ${
                series === 'sequel'
                  ? 'border-[var(--scifi-border)] bg-[var(--scifi-surface)] hover:border-[var(--scifi-border-strong)] hover:bg-[var(--scifi-elevated)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
              } ${
                mobileLayout === 'scroll'
                  ? series === 'main'
                    ? 'w-72 shrink-0 snap-start sm:w-auto'
                    : 'w-40 shrink-0 snap-start sm:w-auto'
                  : 'w-full'
              }`}
              aria-label={`放大檢視 ${cover.volumeLabel}《${cover.title}》書衣封面`}
            >
              <div
                className={`relative w-full overflow-hidden bg-[var(--bg-canvas)] ${
                  series === 'main' ? 'aspect-[32/21]' : 'aspect-[7/10]'
                }`}
              >
                <img
                  src={src}
                  alt={`${cover.volumeLabel}《${cover.title}》官方書衣封面`}
                  className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="flex flex-col gap-0.5 px-3 py-2.5">
                <span
                  className={`text-xs font-medium ${
                    series === 'sequel' ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                  }`}
                >
                  {cover.volumeLabel}
                </span>
                <span
                  className={`truncate font-display text-sm font-bold ${
                    series === 'sequel' ? 'text-[var(--scifi-fg)]' : 'text-[var(--fg-primary)]'
                  }`}
                >
                  《{cover.title}》
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      id="cover-gallery"
      aria-labelledby="cover-gallery-heading"
      className="mt-14 scroll-mt-24 border-t border-[var(--border-subtle)] pt-10"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="cover-gallery-heading"
            className="inline-flex items-center gap-2 font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl"
          >
            <BookMarked className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
            <span>全系列書衣封面牆</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--fg-secondary)]">
            典藏收錄正傳 {mainCovers.length} 卷、前傳 {prequelCovers.length} 卷
            {sequelCovers.length > 0 ? `與後傳 ${sequelCovers.length} 卷` : ''}
            官方書衣，點擊任意封面即可開啟高畫質放大預覽。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="篩選書衣系列"
            className="inline-flex flex-wrap items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            {(
              [
                { key: 'all', label: `全部（${covers.length}）` },
                { key: 'main', label: `正傳 ${mainCovers.length} 卷` },
                { key: 'prequel', label: `前傳 ${prequelCovers.length} 卷` },
                ...(sequelCovers.length > 0
                  ? [{ key: 'sequel' as const, label: `後傳 ${sequelCovers.length} 卷` }]
                  : []),
              ] as const
            ).map((tab) => {
              const active = seriesFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSeriesFilter(tab.key)}
                  className={`transition-surface min-h-9 rounded-md px-3 text-xs font-medium whitespace-nowrap ${
                    active
                      ? tab.key === 'sequel'
                        ? 'bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)] ring-1 ring-[var(--scifi-border-strong)]'
                        : 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] ring-1 ring-[var(--border-strong)]'
                      : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMobileLayout((prev) => (prev === 'scroll' ? 'grid' : 'scroll'))}
            className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] sm:hidden"
            aria-label={mobileLayout === 'scroll' ? '切換為手機雙欄網格檢視' : '切換為手機橫向滑動檢視'}
          >
            {mobileLayout === 'scroll' ? (
              <>
                <Grid2x2 className="h-3.5 w-3.5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                <span>網格</span>
              </>
            ) : (
              <>
                <Rows3 className="h-3.5 w-3.5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                <span>滑動</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-8">
        {(seriesFilter === 'all' || seriesFilter === 'main') &&
          renderGroup(`正傳 ${mainCovers.length} 卷`, '《九霄劍錄》正傳完整全展書衣典藏', mainCovers, 'main')}
        {(seriesFilter === 'all' || seriesFilter === 'prequel') &&
          renderGroup(`前傳 ${prequelCovers.length} 卷`, '含外傳卷零《雨城》及前傳卷一至卷十書衣', prequelCovers, 'prequel')}
        {sequelCovers.length > 0 &&
          (seriesFilter === 'all' || seriesFilter === 'sequel') &&
          renderGroup(
            `後傳 ${sequelCovers.length} 卷`,
            '卷一《未寄之海》（Undelivered）與卷二《無鎖極北》（Unchained North）定稿封面',
            sequelCovers,
            'sequel',
          )}
      </div>

      {/* Native Modal Lightbox */}
      <dialog
        ref={dialogRef}
        aria-labelledby="cover-lightbox-title"
        className="cover-lightbox"
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {activeCover && activeCoverIndex !== null && (
          <div className="flex max-h-[92dvh] flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--accent-gold)]">{activeCover.volumeLabel}</p>
                <h3
                  id="cover-lightbox-title"
                  className="truncate font-display text-lg font-bold text-[var(--fg-primary)]"
                >
                  《{activeCover.title}》
                </h3>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={resolveCoverSrc(activeCover.imagePath)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
                >
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">開啟原圖</span>
                </a>
                <form method="dialog">
                  <button
                    type="submit"
                    autoFocus
                    aria-label="關閉封面預覽"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
                  >
                    <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-y-auto bg-[var(--bg-canvas)] p-3 sm:p-5">
              <img
                src={resolveCoverSrc(activeCover.imagePath)}
                alt={`${activeCover.volumeLabel}《${activeCover.title}》官方書衣封面`}
                className="max-h-[68dvh] w-auto max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() =>
                  setActiveCoverIndex((activeCoverIndex - 1 + orderedVisible.length) % orderedVisible.length)
                }
                className="transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>上一卷</span>
              </button>
              <span className="tabular-nums text-xs text-[var(--fg-muted)]">
                {activeCoverIndex + 1} ／ {orderedVisible.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveCoverIndex((activeCoverIndex + 1) % orderedVisible.length)}
                className="transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <span>下一卷</span>
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
