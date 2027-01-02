'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { BookEdition, ImageDerivativeRecord } from '@/lib/wiki-types';
import { ResponsiveImage } from './ResponsiveImage';
import { ImageLightbox, type LightboxSurfaceTab } from './ImageLightbox';

interface CoverGalleryProps {
  editions: BookEdition[];
  derivatives?: Record<string, ImageDerivativeRecord>;
  initialFilter?: 'all' | 'prequel' | 'main' | 'sequel';
  hideFilterBar?: boolean;
  title?: string;
}

const SERIES_TABS: Array<{ key: 'all' | 'prequel' | 'main' | 'sequel'; label: string }> = [
  { key: 'all', label: '全部 22 冊' },
  { key: 'prequel', label: '前傳（11 冊）' },
  { key: 'main', label: '正傳（9 冊）' },
  { key: 'sequel', label: '後傳（2 冊）' },
];

export function CoverGallery({
  editions,
  derivatives = {},
  initialFilter = 'all',
  hideFilterBar = false,
  title = '全系列 22 冊統一書架',
}: CoverGalleryProps) {
  const [filter, setFilter] = useState<'all' | 'prequel' | 'main' | 'sequel'>(initialFilter);
  const [activeCoverId, setActiveCoverId] = useState<string | null>(null);
  const [activeSurfaceKey, setActiveSurfaceKey] = useState<string>('front');

  const visibleEditions = useMemo(() => {
    if (filter === 'all') return editions;
    return editions.filter((e) => e.series === filter);
  }, [editions, filter]);

  const activeIdx = useMemo(
    () => (activeCoverId ? visibleEditions.findIndex((e) => e.volumeId === activeCoverId) : -1),
    [visibleEditions, activeCoverId],
  );
  const activeEdition = activeIdx >= 0 ? visibleEditions[activeIdx] : null;

  const surfaceTabs: LightboxSurfaceTab[] = useMemo(() => {
    if (!activeEdition) return [];
    return [
      {
        key: 'front',
        label: '封面',
        imagePath: activeEdition.coverFront.imagePath,
        width: activeEdition.coverFront.width,
        height: activeEdition.coverFront.height,
        statusLabel: activeEdition.coverFront.statusLabel,
      },
      {
        key: 'spine',
        label: '書脊',
        imagePath: activeEdition.coverSpine.imagePath,
        width: activeEdition.coverSpine.width,
        height: activeEdition.coverSpine.height,
        statusLabel: activeEdition.coverSpine.statusLabel,
        aspectHint: activeEdition.spineRatio,
      },
      {
        key: 'back',
        label: '封底',
        imagePath: activeEdition.coverBack.imagePath,
        width: activeEdition.coverBack.width,
        height: activeEdition.coverBack.height,
        statusLabel: activeEdition.coverBack.statusLabel,
      },
      {
        key: 'fullWrap',
        label: '全展書衣',
        imagePath: activeEdition.coverFullWrap.imagePath,
        width: activeEdition.coverFullWrap.width,
        height: activeEdition.coverFullWrap.height,
        statusLabel: activeEdition.coverFullWrap.statusLabel,
      },
    ];
  }, [activeEdition]);

  const openEdition = (volumeId: string) => {
    setActiveCoverId(volumeId);
    setActiveSurfaceKey('front');
  };

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
            {title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
            書架統一以近 A5 直式前封比例陳列；點擊任何一冊即可於燈箱切換「封面｜書脊｜封底｜全展書衣」高倍檢視，或前往卷冊詳頁。
          </p>
        </div>

        {!hideFilterBar && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="書架系列篩選">
            {SERIES_TABS.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.key)}
                  className={`transition-surface inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium whitespace-nowrap ${
                    active
                      ? tab.key === 'sequel'
                        ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {visibleEditions.map((ed) => {
          const isScifi = ed.series === 'sequel';
          const frontPath = ed.coverFront.imagePath;
          const missingAnySurface =
            !ed.coverSpine.available || !ed.coverBack.available || !ed.coverFullWrap.available;
          return (
            <article
              key={ed.volumeId}
              className={`group flex flex-col overflow-hidden rounded-xl border bg-[var(--bg-surface)] transition-surface ${
                isScifi
                  ? 'border-[var(--scifi-border)] hover:border-[var(--scifi-border-strong)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <button
                type="button"
                onClick={() => openEdition(ed.volumeId)}
                aria-label={`檢視 ${ed.volumeLabel}《${ed.title}》四面裝幀`}
                className="relative block aspect-[7/10] w-full overflow-hidden bg-[var(--bg-elevated)] text-left"
              >
                {frontPath ? (
                  <ResponsiveImage
                    src={frontPath}
                    derivative={derivatives[frontPath] ?? null}
                    alt={`${ed.volumeLabel}《${ed.title}》正式封面`}
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 23vw, 210px"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-[var(--fg-muted)]">
                    待補正式封面
                  </div>
                )}
                <span
                  className={`absolute top-2 left-2 rounded border px-1.5 py-0.5 text-[0.65rem] font-medium backdrop-blur-xs ${
                    isScifi
                      ? 'border-[var(--scifi-border-strong)] bg-[#0e1318]/80 text-[#d8ebf7]'
                      : 'border-[var(--border-strong)] bg-[#14110c]/80 text-[#f3e5c7]'
                  }`}
                >
                  {ed.volumeLabel}
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between gap-2 p-2.5 sm:p-3">
                <div className="min-w-0">
                  <h3 className="cjk-wrap font-display text-sm font-bold leading-snug text-[var(--fg-primary)]">
                    《{ed.title}》
                  </h3>
                  {ed.englishTitle && (
                    <p className="mt-0.5 text-[0.7rem] leading-tight text-[var(--scifi-accent)]">
                      {ed.englishTitle}
                    </p>
                  )}
                  <p className="mt-1 text-[0.7rem] text-[var(--fg-muted)] tabular-nums">
                    共 {ed.chapterCount} 章
                    {missingAnySurface ? ' · 缺部分裝幀' : ' · 四面齊備'}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2">
                  <button
                    type="button"
                    onClick={() => openEdition(ed.volumeId)}
                    className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--accent-gold)]"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>裝幀</span>
                  </button>
                  <Link
                    href={`/${ed.series}/${ed.volumeSlug}/`}
                    className={`inline-flex min-h-9 items-center gap-0.5 text-xs font-medium ${
                      isScifi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                    } hover:underline underline-offset-4`}
                  >
                    <span>卷冊</span>
                    <ArrowRight className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <ImageLightbox
        open={Boolean(activeEdition)}
        onClose={() => setActiveCoverId(null)}
        title={
          activeEdition
            ? `${activeEdition.volumeLabel}《${activeEdition.title}》${activeEdition.englishTitle ? ` (${activeEdition.englishTitle})` : ''}`
            : ''
        }
        subtitle={activeEdition ? `版本：${activeEdition.sourceVersion}｜共 ${activeEdition.chapterCount} 章` : undefined}
        badges={activeEdition ? [activeEdition.seriesLabel] : []}
        imagePath={null}
        surfaces={surfaceTabs}
        activeSurfaceKey={activeSurfaceKey}
        onSurfaceChange={setActiveSurfaceKey}
        assetStatus="CANON"
        allowDownload
        downloadFilename={activeEdition ? `${activeEdition.volumeId}_${activeSurfaceKey}.webp` : undefined}
        theme={activeEdition?.series === 'sequel' ? 'scifi' : 'wuxia'}
        hasPrev={activeIdx > 0}
        hasNext={activeIdx >= 0 && activeIdx < visibleEditions.length - 1}
        onPrev={() => {
          if (activeIdx > 0) {
            setActiveCoverId(visibleEditions[activeIdx - 1].volumeId);
            setActiveSurfaceKey('front');
          }
        }}
        onNext={() => {
          if (activeIdx >= 0 && activeIdx < visibleEditions.length - 1) {
            setActiveCoverId(visibleEditions[activeIdx + 1].volumeId);
            setActiveSurfaceKey('front');
          }
        }}
        footerAction={
          activeEdition ? (
            <Link
              href={`/${activeEdition.series}/${activeEdition.volumeSlug}/`}
              onClick={() => setActiveCoverId(null)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 text-xs font-medium text-white hover:bg-white/20"
            >
              <span>開啟卷冊目錄</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : null
        }
      />
    </section>
  );
}
