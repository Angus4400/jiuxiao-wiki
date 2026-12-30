'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Grid2x2, Maximize2, Rows3, Swords, X } from 'lucide-react';
import type { ArtifactGroupKey, ArtifactVisual } from '@/lib/wiki-types';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

type ArtifactFilter = 'all' | ArtifactGroupKey;

interface ArtifactGalleryProps {
  artifacts: ArtifactVisual[];
}

function resolveImageSrc(imagePath: string): string {
  const raw = imagePath.startsWith('/') ? `${BASE_PATH}${imagePath}` : imagePath;
  return encodeURI(raw);
}

export function ArtifactGallery({ artifacts }: ArtifactGalleryProps) {
  const [groupFilter, setGroupFilter] = useState<ArtifactFilter>('all');
  const [mobileLayout, setMobileLayout] = useState<'scroll' | 'grid'>('scroll');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const sixHeroes = useMemo(() => artifacts.filter((a) => a.group === 'six_heroes'), [artifacts]);
  const divineTaixuan = useMemo(
    () => artifacts.filter((a) => a.group === 'divine_taixuan'),
    [artifacts],
  );
  const relicsPrequel = useMemo(
    () => artifacts.filter((a) => a.group === 'relics_prequel'),
    [artifacts],
  );

  const orderedVisible = useMemo(() => {
    if (groupFilter === 'six_heroes') return sixHeroes;
    if (groupFilter === 'divine_taixuan') return divineTaixuan;
    if (groupFilter === 'relics_prequel') return relicsPrequel;
    return [...sixHeroes, ...divineTaixuan, ...relicsPrequel];
  }, [groupFilter, sixHeroes, divineTaixuan, relicsPrequel]);

  const activeArtifact = activeIndex !== null ? orderedVisible[activeIndex] ?? null : null;

  // Open/close native modal <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeIndex !== null && activeArtifact) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeIndex, activeArtifact]);

  // Safari fallback for closedby="any" light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setActiveIndex(null);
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
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + orderedVisible.length) % orderedVisible.length,
        );
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % orderedVisible.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, orderedVisible.length]);

  if (artifacts.length === 0) return null;

  const openArtifact = (artifact: ArtifactVisual) => {
    const idx = orderedVisible.findIndex((a) => a.id === artifact.id);
    if (idx >= 0) setActiveIndex(idx);
  };

  const closeLightbox = () => {
    setActiveIndex(null);
    dialogRef.current?.close();
  };

  const renderGroup = (title: string, subtitle: string, items: ArtifactVisual[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[var(--fg-primary)]">{title}</h3>
          <span className="tabular-nums text-xs text-[var(--fg-muted)]">{subtitle}</span>
        </div>
        <div
          className={
            mobileLayout === 'scroll'
              ? 'flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0 md:grid-cols-4 lg:grid-cols-6'
              : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6'
          }
        >
          {items.map((item) => {
            const src = resolveImageSrc(item.imagePath);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openArtifact(item)}
                className={`transition-surface group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] ${
                  mobileLayout === 'scroll' ? 'w-44 shrink-0 snap-start sm:w-auto' : 'w-full'
                }`}
                aria-label={`放大檢視「${item.title}」器物圖鑑`}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-[var(--bg-elevated)]">
                  <img
                    src={src}
                    alt={`${item.title}（${item.ownerLabel}）官方器物定妝圖`}
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="flex flex-col gap-0.5 px-3 py-2.5">
                  <span className="truncate text-[0.7rem] font-medium text-[var(--accent-gold)]">
                    {item.ownerLabel}
                  </span>
                  <span className="truncate font-display text-sm font-bold text-[var(--fg-primary)]">
                    {item.title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section
      id="artifact-gallery"
      aria-labelledby="artifact-gallery-heading"
      className="mt-14 scroll-mt-24 border-t border-[var(--border-subtle)] pt-10"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="artifact-gallery-heading"
            className="inline-flex items-center gap-2 font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl"
          >
            <Swords className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
            <span>神兵與隨身器物圖鑑</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--fg-secondary)]">
            依 AS-ITEM01 官方視覺細節表收錄六俠佩兵、太玄神兵與前傳信物原圖，點擊任意器物即可放大預覽與跳轉關聯條目。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="篩選兵器與器物分類"
            className="inline-flex flex-wrap items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            {(
              [
                { key: 'all', label: `全部（${artifacts.length}）` },
                { key: 'six_heroes', label: `正傳六俠佩兵（${sixHeroes.length}）` },
                { key: 'divine_taixuan', label: `神獸與太玄神兵（${divineTaixuan.length}）` },
                { key: 'relics_prequel', label: `核心器物與前傳信物（${relicsPrequel.length}）` },
              ] as const
            ).map((tab) => {
              const active = groupFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGroupFilter(tab.key)}
                  className={`transition-surface min-h-9 rounded-md px-3 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] ring-1 ring-[var(--border-strong)]'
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
        {(groupFilter === 'all' || groupFilter === 'six_heroes') &&
          renderGroup('正傳六俠佩兵', `共 ${sixHeroes.length} 件｜蕭寒舟至澄空隨身兵裝`, sixHeroes)}
        {(groupFilter === 'all' || groupFilter === 'divine_taixuan') &&
          renderGroup('神獸與太玄神兵', `共 ${divineTaixuan.length} 件｜白虎、龍庭與太玄高階兵裝`, divineTaixuan)}
        {(groupFilter === 'all' || groupFilter === 'relics_prequel') &&
          renderGroup('核心器物與前傳信物', `共 ${relicsPrequel.length} 件｜古約古印與日常情感微物`, relicsPrequel)}
      </div>

      {/* Native Modal Lightbox */}
      <dialog
        ref={dialogRef}
        aria-labelledby="artifact-lightbox-title"
        className="cover-lightbox"
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {activeArtifact && activeIndex !== null && (
          <div className="flex max-h-[92dvh] flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--accent-gold)]">
                  {activeArtifact.groupLabel} · {activeArtifact.eraLabel}
                </p>
                <h3
                  id="artifact-lightbox-title"
                  className="truncate font-display text-lg font-bold text-[var(--fg-primary)]"
                >
                  {activeArtifact.title}
                </h3>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={resolveImageSrc(activeArtifact.imagePath)}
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
                    aria-label="關閉器物預覽"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
                  >
                    <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-5">
              <img
                src={resolveImageSrc(activeArtifact.imagePath)}
                alt={`${activeArtifact.title}（${activeArtifact.ownerLabel}）官方器物定妝圖`}
                className="max-h-[54dvh] w-auto max-w-full rounded-lg object-contain shadow-lg"
              />
              <div className="w-full max-w-xl space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-sm">
                <p className="text-xs font-medium text-[var(--fg-muted)]">
                  關聯／持有：<span className="text-[var(--fg-primary)]">{activeArtifact.ownerLabel}</span>
                </p>
                <p className="leading-relaxed text-[var(--fg-secondary)]">{activeArtifact.caption}</p>
                {(activeArtifact.linkedEntryId || activeArtifact.ownerIds.length > 0) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeArtifact.linkedEntryId && (
                      <Link
                        href={`/entry/${activeArtifact.linkedEntryId}/`}
                        prefetch={false}
                        onClick={closeLightbox}
                        className="transition-surface inline-flex min-h-9 items-center rounded-md border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-3 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
                      >
                        查看器物條目（{activeArtifact.linkedEntryId}）
                      </Link>
                    )}
                    {activeArtifact.ownerIds.map((oid) => (
                      <Link
                        key={oid}
                        href={`/entry/${oid}/`}
                        prefetch={false}
                        onClick={closeLightbox}
                        className="transition-surface inline-flex min-h-9 items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
                      >
                        前往條目（{oid}）
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((activeIndex - 1 + orderedVisible.length) % orderedVisible.length)
                }
                className="transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>上一件</span>
              </button>
              <span className="tabular-nums text-xs text-[var(--fg-muted)]">
                {activeIndex + 1} ／ {orderedVisible.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((activeIndex + 1) % orderedVisible.length)}
                className="transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <span>下一件</span>
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
