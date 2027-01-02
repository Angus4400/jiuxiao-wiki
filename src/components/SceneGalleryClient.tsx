'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  ImageOff,
  MapPin,
  Maximize2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { SceneEraKey, SceneItem, ScenesManifest } from '@/lib/wiki-types';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

type FilterKey = 'all' | SceneEraKey;

const FILTER_OPTIONS: ReadonlyArray<{ key: FilterKey; label: string; shortLabel: string }> = [
  { key: 'all', label: '全部', shortLabel: '全部' },
  { key: 'prequel', label: '前傳（卷零–卷十）', shortLabel: '前傳' },
  { key: 'main', label: '正傳（卷一–卷九）', shortLabel: '正傳' },
  { key: 'sequel_v1', label: '後傳卷一・未寄之海', shortLabel: '卷一・未寄之海' },
  { key: 'sequel_v2', label: '後傳卷二・無鎖極北', shortLabel: '卷二・無鎖極北' },
];

function resolveImgSrc(imagePath: string): string {
  const raw = imagePath.startsWith('/') ? `${BASE_PATH}${imagePath}` : imagePath;
  return encodeURI(raw);
}

function ScenePlaceholder({ scene, large = false }: { scene: SceneItem; large?: boolean }) {
  const isSciFi = scene.theme === 'scifi';
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 px-5 text-center ${
        isSciFi
          ? 'bg-[var(--scifi-elevated)] text-[var(--scifi-secondary)]'
          : 'bg-[var(--bg-elevated)] text-[var(--fg-muted)]'
      }`}
    >
      <div
        className={`flex items-center justify-center rounded-full border ${
          large ? 'h-14 w-14' : 'h-10 w-10'
        } ${
          isSciFi
            ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
            : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
        }`}
      >
        {scene.status === 'pending' ? (
          <Clock className={large ? 'h-6 w-6' : 'h-4 w-4'} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <ImageOff className={large ? 'h-6 w-6' : 'h-4 w-4'} strokeWidth={1.75} aria-hidden="true" />
        )}
      </div>
      <p className={`font-display font-bold ${large ? 'text-lg' : 'text-sm'} ${isSciFi ? 'text-[var(--scifi-fg)]' : 'text-[var(--fg-primary)]'}`}>
        {scene.title}
      </p>
      <p className="text-xs opacity-80">
        {scene.status === 'pending' ? '概念圖待繪製（放入 PNG 後自動收錄）' : '影像暫時無法載入'}
      </p>
    </div>
  );
}

export function SceneGalleryClient({ manifest }: { manifest: ScenesManifest }) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPending, setShowPending] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isSciFiPage = filter === 'sequel_v1' || filter === 'sequel_v2';

  // Read URL params (?era=, ?q=, ?scene=) on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eraParam = params.get('era');
    if (eraParam === 'prequel' || eraParam === 'main' || eraParam === 'sequel_v1' || eraParam === 'sequel_v2') {
      setFilter(eraParam);
      if (eraParam === 'sequel_v2') setShowPending(true);
    }
    const qParam = params.get('q');
    if (qParam) setSearchQuery(qParam);
    const sceneParam = params.get('scene');
    if (sceneParam) {
      const target = manifest.scenes.find((s) => s.id === sceneParam || s.filename === sceneParam);
      if (target) {
        if (target.status === 'pending') setShowPending(true);
        const idx = manifest.scenes.filter((s) => s.status === 'available' || target.status === 'pending').findIndex((s) => s.id === target.id);
        if (idx >= 0) setActiveIndex(idx);
      }
    }
  }, [manifest.scenes]);

  const availableCounts = useMemo(() => {
    const counts: Record<FilterKey, number> = {
      all: 0,
      prequel: 0,
      main: 0,
      sequel_v1: 0,
      sequel_v2: 0,
    };
    for (const s of manifest.scenes) {
      if (!showPending && s.status === 'pending') continue;
      counts.all++;
      counts[s.era]++;
    }
    return counts;
  }, [manifest.scenes, showPending]);

  const visibleScenes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return manifest.scenes.filter((scene) => {
      if (!showPending && scene.status === 'pending') return false;
      if (filter !== 'all' && scene.era !== filter) return false;
      if (q) {
        const hay = [
          scene.title,
          scene.volume ?? '',
          scene.chapter ?? '',
          scene.caption,
          scene.linkedId ?? '',
          scene.linkedEntryName ?? '',
          scene.filename,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [manifest.scenes, filter, searchQuery, showPending]);

  const activeScene = activeIndex !== null ? visibleScenes[activeIndex] ?? null : null;

  // Sync native <dialog> open/close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeIndex !== null && activeScene) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeIndex, activeScene]);

  // Safari fallback for closedby="any" light dismiss (modern-web-guidance dialog)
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

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (activeIndex === null || visibleScenes.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev === null ? null : (prev - 1 + visibleScenes.length) % visibleScenes.length));
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % visibleScenes.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, visibleScenes.length]);

  const markBroken = (id: string) => {
    setBrokenIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const closeLightbox = () => {
    setActiveIndex(null);
    dialogRef.current?.close();
  };

  const handleFilterChange = (next: FilterKey) => {
    setFilter(next);
    setActiveIndex(null);
    const url = new URL(window.location.href);
    if (next === 'all') url.searchParams.delete('era');
    else url.searchParams.set('era', next);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };

  return (
    <div
      data-era-theme={isSciFiPage ? 'scifi' : 'wuxia'}
      className="transition-surface mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10"
    >
      {/* Hero Header */}
      <header
        className={`relative overflow-hidden rounded-2xl border p-6 sm:p-8 ${
          isSciFiPage
            ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2.5">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                isSciFiPage
                  ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                  : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
              }`}
            >
              <Film className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Cinematic Scene Gallery・16:9 寬銀幕圖志</span>
            </div>
            <h1 className="font-display text-[clamp(1.85rem,1.4rem+1.8vw,2.75rem)] font-black leading-tight text-[var(--era-fg)]">
              場景畫廊
            </h1>
            <p className="text-sm leading-relaxed text-[var(--era-secondary)] sm:text-base">
              {isSciFiPage
                ? '冷峻工業科幻視覺檔案：《未寄之海》（Undelivered）與《無鎖極北》（Unchained North）高畫質概念場景，點擊任意畫面即可進入寬銀幕燈箱與地點條目。'
                : '橫跨前傳、正傳與後傳之電影概念插畫（`*_concept.png`）。前傳／正傳採東方水墨鎏金美學；切換至後傳篩選即轉為冷工業科幻色系。'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`tabular-nums rounded-lg border px-3 py-2 font-medium ${
                isSciFiPage
                  ? 'border-[var(--scifi-border)] bg-[var(--scifi-elevated)] text-[var(--scifi-fg)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--fg-primary)]'
              }`}
            >
              已入庫實圖 {manifest.availableCount} 幅
            </span>
            {manifest.pendingCount > 0 && (
              <span
                className={`tabular-nums rounded-lg border px-3 py-2 font-medium ${
                  isSciFiPage
                    ? 'border-[var(--scifi-border)] bg-[var(--scifi-elevated)] text-[var(--scifi-secondary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--fg-secondary)]'
                }`}
              >
                待繪製候選 {manifest.pendingCount} 幅
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Filter Pills & Search */}
      <section aria-label="場景篩選與搜尋" className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="依紀元篩選場景">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            const optSciFi = opt.key === 'sequel_v1' || opt.key === 'sequel_v2';
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleFilterChange(opt.key)}
                className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium ${
                  active
                    ? optSciFi
                      ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : isSciFiPage
                      ? 'border-[var(--scifi-border)] bg-[var(--scifi-surface)] text-[var(--scifi-secondary)] hover:border-[var(--scifi-border-strong)] hover:text-[var(--scifi-fg)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span className="hidden sm:inline">{opt.label}</span>
                <span className="sm:hidden">{opt.shortLabel}</span>
                <span className="tabular-nums text-xs opacity-80">{availableCounts[opt.key]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-lg">
            <label htmlFor="scene-search-input" className="sr-only">
              搜尋場景名稱、卷次、章節或地點 ID
            </label>
            <Search
              className={`pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 ${
                isSciFiPage ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="scene-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋場景名、卷次、章節或 LOC_ 編號…"
              className={`transition-surface min-h-11 w-full rounded-xl border pr-10 pl-10 text-sm focus:outline-none ${
                isSciFiPage
                  ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)] text-[var(--scifi-fg)] placeholder:text-[var(--scifi-secondary)] focus:border-[var(--scifi-accent)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent-gold)]'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清除搜尋"
                className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {manifest.pendingCount > 0 && (
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium text-[var(--era-secondary)] select-none">
                <input
                  type="checkbox"
                  checked={showPending}
                  onChange={(e) => setShowPending(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--era-accent)]"
                />
                <span>顯示待繪製候選（{manifest.pendingCount}）</span>
              </label>
            )}
            <span className="tabular-nums text-xs text-[var(--era-secondary)]">
              顯示 {visibleScenes.length} 幅場景
            </span>
          </div>
        </div>
      </section>

      {/* 16:9 Widescreen Grid */}
      <section aria-label="場景縮圖牆" className="mt-6">
        {visibleScenes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--era-border-strong)] bg-[var(--era-surface)] px-6 py-14 text-center">
            <p className="font-display text-lg font-bold text-[var(--era-fg)]">找不到符合條件的場景</p>
            <p className="mt-1.5 text-sm text-[var(--era-secondary)]">
              請嘗試更換篩選條件或搜尋其他關鍵詞。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {visibleScenes.map((scene, idx) => {
              const cardSciFi = scene.theme === 'scifi';
              const showImage = scene.imagePath && scene.status === 'available' && !brokenIds.has(scene.id);
              const isAboveFold = idx < 2;
              return (
                <article
                  key={scene.id}
                  data-era-theme={scene.theme}
                  className={`transition-surface group flex flex-col overflow-hidden rounded-xl border ${
                    cardSciFi
                      ? 'border-[var(--scifi-border)] bg-[var(--scifi-surface)] hover:border-[var(--scifi-border-strong)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="flex h-full flex-col text-left focus-visible:outline-offset-[-2px]"
                    aria-label={`放大檢視場景：${scene.title}`}
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-black/20">
                      {showImage ? (
                        <img
                          src={resolveImgSrc(scene.imagePath!)}
                          alt={`${scene.title}（${scene.eraLabel}）`}
                          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                          loading={isAboveFold ? 'eager' : 'lazy'}
                          decoding="async"
                          onError={() => markBroken(scene.id)}
                        />
                      ) : (
                        <ScenePlaceholder scene={scene} />
                      )}

                      <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[0.7rem] font-medium backdrop-blur-sm ${
                            cardSciFi
                              ? 'border-[var(--scifi-border-strong)] bg-[#0e1318]/80 text-[#d8e8f5]'
                              : 'border-[var(--border-strong)] bg-[#0d1117]/80 text-[#f1deb0]'
                          }`}
                        >
                          {scene.eraLabel}
                        </span>
                        {scene.status === 'pending' && (
                          <span className="rounded-md border border-white/20 bg-[#0e1318]/80 px-2 py-0.5 text-[0.7rem] text-[#cbd5e1] backdrop-blur-sm">
                            待繪製
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                      <div>
                        {(scene.volume || scene.chapter) && (
                          <p
                            className={`mb-1 truncate text-xs font-medium ${
                              cardSciFi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                            }`}
                          >
                            {[scene.volume, scene.chapter].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        <h2
                          className={`font-display text-base font-bold leading-snug sm:text-lg ${
                            cardSciFi
                              ? 'text-[var(--scifi-fg)] group-hover:text-[var(--scifi-accent)]'
                              : 'text-[var(--fg-primary)] group-hover:text-[var(--accent-gold)]'
                          }`}
                        >
                          {scene.title}
                        </h2>
                        <p
                          className={`mt-1.5 line-clamp-2 text-xs leading-relaxed sm:text-sm ${
                            cardSciFi ? 'text-[var(--scifi-secondary)]' : 'text-[var(--fg-secondary)]'
                          }`}
                        >
                          {scene.caption}
                        </p>
                      </div>

                      {scene.linkedId && (
                        <div className="flex items-center justify-between gap-2 border-t border-[var(--era-border)] pt-2.5 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-mono-id ${
                              cardSciFi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                            }`}
                          >
                            <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>
                              {scene.linkedId}
                              {scene.linkedEntryName ? ` · ${scene.linkedEntryName}` : ''}
                            </span>
                          </span>
                          <Sparkles
                            className={`h-3.5 w-3.5 opacity-60 ${
                              cardSciFi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </div>
                      )}
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Native <dialog> Lightbox Modal (modern-web-guidance) */}
      <dialog
        ref={dialogRef}
        aria-labelledby="scene-lightbox-title"
        data-era-theme={activeScene?.theme ?? 'wuxia'}
        className="scene-lightbox"
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {activeScene && activeIndex !== null && (
          <div className="flex max-h-[94dvh] flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--era-border)] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p
                  className={`truncate text-xs font-medium ${
                    activeScene.theme === 'scifi' ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                  }`}
                >
                  {[activeScene.eraLabel, activeScene.volume, activeScene.chapter].filter(Boolean).join(' · ')}
                </p>
                <h1
                  id="scene-lightbox-title"
                  className="truncate font-display text-lg font-bold text-[var(--era-fg)] sm:text-xl"
                >
                  {activeScene.title}
                </h1>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {activeScene.imagePath && activeScene.status === 'available' && (
                  <a
                    href={resolveImgSrc(activeScene.imagePath)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--era-border)] bg-[var(--era-elevated)] px-3 text-xs font-medium text-[var(--era-fg)] hover:border-[var(--era-border-strong)]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span className="hidden sm:inline">開啟原圖</span>
                  </a>
                )}
                <form method="dialog">
                  <button
                    type="submit"
                    autoFocus
                    aria-label="關閉場景燈箱"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--era-border)] text-[var(--era-secondary)] hover:bg-[var(--era-elevated)] hover:text-[var(--era-fg)]"
                  >
                    <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto bg-black/25 p-3 sm:p-5">
              <div className="aspect-video w-full max-w-[1040px] overflow-hidden rounded-lg bg-black/40 shadow-xl">
                {activeScene.imagePath &&
                activeScene.status === 'available' &&
                !brokenIds.has(activeScene.id) ? (
                  <img
                    src={resolveImgSrc(activeScene.imagePath)}
                    alt={`${activeScene.title}（${activeScene.eraLabel}）`}
                    className="h-full w-full object-contain"
                    onError={() => markBroken(activeScene.id)}
                  />
                ) : (
                  <ScenePlaceholder scene={activeScene} large />
                )}
              </div>

              <div className="flex w-full max-w-[1040px] flex-col gap-3 rounded-xl border border-[var(--era-border)] bg-[var(--era-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm leading-relaxed text-[var(--era-secondary)]">{activeScene.caption}</p>
                {activeScene.linkedId && activeScene.linkedEntryName && (
                  <Link
                    href={`/entry/${activeScene.linkedId}/`}
                    prefetch={false}
                    onClick={closeLightbox}
                    className={`transition-surface inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-4 text-xs font-medium whitespace-nowrap ${
                      activeScene.theme === 'scifi'
                        ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)] hover:opacity-90'
                        : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] hover:opacity-90'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {activeScene.linkedId.startsWith('LOC_')
                        ? `查看地點條目（${activeScene.linkedId}）`
                        : `查看關聯條目（${activeScene.linkedId}）`}
                    </span>
                  </Link>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--era-border)] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((activeIndex - 1 + visibleScenes.length) % visibleScenes.length)
                }
                className="transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--era-border)] bg-[var(--era-elevated)] px-3.5 text-sm font-medium text-[var(--era-fg)] hover:border-[var(--era-border-strong)]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>上一景</span>
              </button>
              <span className="tabular-nums text-xs text-[var(--era-secondary)]">
                {activeIndex + 1} ／ {visibleScenes.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((activeIndex + 1) % visibleScenes.length)}
                className="transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--era-border)] bg-[var(--era-elevated)] px-3.5 text-sm font-medium text-[var(--era-fg)] hover:border-[var(--era-border-strong)]"
              >
                <span>下一景</span>
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
