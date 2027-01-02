'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, Film, ImageOff, Maximize2, RotateCcw, Search } from 'lucide-react';
import type {
  ImageDerivativeRecord,
  SceneEraKey,
  SceneItem,
  ScenesManifest,
} from '@/lib/wiki-types';
import { ResponsiveImage } from './ResponsiveImage';
import { ImageLightbox } from './ImageLightbox';
import { isTierLockedForLevel, requiredLevelLabel, useSpoilerShield } from './SpoilerProvider';

interface SceneGalleryClientProps {
  manifest: ScenesManifest;
  derivatives: Record<string, ImageDerivativeRecord>;
}

const FILTER_PILLS: Array<{ key: 'all' | SceneEraKey; label: string; isScifi?: boolean }> = [
  { key: 'all', label: '全部場景' },
  { key: 'prequel', label: '前傳（卷零–卷十）' },
  { key: 'main', label: '正傳（卷一–卷九）' },
  { key: 'sequel_v1', label: '後傳卷一・未寄之海', isScifi: true },
  { key: 'sequel_v2', label: '後傳卷二・無鎖極北', isScifi: true },
];

export function SceneGalleryClient({ manifest, derivatives }: SceneGalleryClientProps) {
  const { level, revealOnce, isRevealed } = useSpoilerShield();
  const [eraFilter, setEraFilter] = useState<'all' | SceneEraKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includePending, setIncludePending] = useState(true);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(24);

  // Sync URL ?era=, ?q=, ?scene= on load & browser back/forward
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const eraParam = params.get('era');
      const qParam = params.get('q') ?? '';
      const sceneParam = params.get('scene');
      if (
        eraParam === 'prequel' ||
        eraParam === 'main' ||
        eraParam === 'sequel_v1' ||
        eraParam === 'sequel_v2'
      ) {
        setEraFilter(eraParam);
      } else {
        setEraFilter('all');
      }
      setSearchQuery(qParam);
      if (sceneParam) {
        setActiveSceneId(sceneParam);
      } else {
        setActiveSceneId(null);
      }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const updateUrl = (next: { era?: 'all' | SceneEraKey; q?: string; sceneId?: string | null }) => {
    const url = new URL(window.location.href);
    const e = next.era ?? eraFilter;
    const q = next.q ?? searchQuery;
    const sid = next.sceneId !== undefined ? next.sceneId : activeSceneId;

    if (e === 'all') url.searchParams.delete('era');
    else url.searchParams.set('era', e);
    if (!q.trim()) url.searchParams.delete('q');
    else url.searchParams.set('q', q.trim());
    if (!sid) url.searchParams.delete('scene');
    else url.searchParams.set('scene', sid);

    const qs = url.searchParams.toString();
    window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}`);
  };

  const visibleScenes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return manifest.scenes.filter((s) => {
      if (!includePending && s.status === 'pending') return false;
      if (eraFilter !== 'all' && s.era !== eraFilter) return false;
      if (q) {
        const locked = isTierLockedForLevel(level, s.spoilerTier) && !isRevealed(`scene-${s.id}`);
        const hay = (
          locked
            ? [s.id, s.eraLabel, s.linkedId ?? '']
            : [s.id, s.title, s.eraLabel, s.volume ?? '', s.chapter ?? '', s.linkedId ?? '', s.caption]
        )
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [manifest.scenes, eraFilter, searchQuery, includePending, level, isRevealed]);

  // FIX: Resolve activeScene strictly by ID against ALL scenes (so ?scene= works regardless of era/filter!)
  const activeScene: SceneItem | null = useMemo(() => {
    if (!activeSceneId) return null;
    return manifest.scenes.find((s) => s.id === activeSceneId) ?? null;
  }, [manifest.scenes, activeSceneId]);

  const navigableAvailable = useMemo(
    () => visibleScenes.filter((s) => s.status === 'available'),
    [visibleScenes],
  );
  const activeNavIdx = activeScene ? navigableAvailable.findIndex((s) => s.id === activeScene.id) : -1;

  const isScifiMode = eraFilter === 'sequel_v1' || eraFilter === 'sequel_v2';

  const openScene = (scene: SceneItem) => {
    setActiveSceneId(scene.id);
    updateUrl({ sceneId: scene.id });
  };

  const closeScene = () => {
    setActiveSceneId(null);
    updateUrl({ sceneId: null });
  };

  return (
    <div
      data-era-theme={isScifiMode ? 'scifi' : 'wuxia'}
      className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6"
    >
      {/* Header */}
      <header className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--era-accent)]">
              <Film className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>CINEMATIC SCENE GALLERY</span>
            </p>
            <h1 className="font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
              場景畫廊｜全紀元概念與劇情插畫
            </h1>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 tabular-nums text-[var(--fg-primary)]">
              已入庫實圖：<strong>{manifest.availableCount}</strong>
            </span>
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 tabular-nums text-[var(--fg-secondary)]">
              待繪製：<strong>{manifest.pendingCount}</strong>
            </span>
          </div>
        </div>
        <p className="max-w-3xl text-xs leading-relaxed text-[var(--fg-secondary)] sm:text-sm">
          前傳與正傳採墨色紙金視覺；後傳《未寄之海》與《無鎖極北》採冷峻工業科幻灰藍視覺。依右上角閱讀進度開關自動遮蔽尚未閱畢的劇情場景；直式概念原圖採完整置中裝裱，不強行裁切。
        </p>
      </header>

      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="場景紀元篩選">
          {FILTER_PILLS.map((pill) => {
            const active = eraFilter === pill.key;
            const count =
              pill.key === 'all' ? manifest.totalScenes : manifest.countsByEra[pill.key] ?? 0;
            return (
              <button
                key={pill.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setEraFilter(pill.key);
                  setVisibleCount(24);
                  updateUrl({ era: pill.key, sceneId: null });
                }}
                className={`transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                  active
                    ? pill.isScifi
                      ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span>{pill.label}</span>
                <span className="font-mono-id text-[0.68rem]">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-lg">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                const v = e.target.value;
                setSearchQuery(v);
                setVisibleCount(24);
                updateUrl({ q: v });
              }}
              placeholder="搜尋場景標題、卷冊、章節或 LOC_ ID…"
              aria-label="搜尋場景畫廊"
              className="min-h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-4 pl-10 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--border-strong)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-[var(--fg-secondary)]">
              <input
                type="checkbox"
                checked={includePending}
                onChange={(e) => setIncludePending(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-gold)]"
              />
              <span>顯示待繪製場次 ({manifest.pendingCount})</span>
            </label>
            {(eraFilter !== 'all' || searchQuery.trim()) && (
              <button
                type="button"
                onClick={() => {
                  setEraFilter('all');
                  setSearchQuery('');
                  setVisibleCount(24);
                  updateUrl({ era: 'all', q: '', sceneId: null });
                }}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 font-medium text-[var(--accent-gold)]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>重設</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Status */}
      <p aria-live="polite" className="text-xs text-[var(--fg-secondary)]">
        符合條件共 <strong className="tabular-nums text-[var(--fg-primary)]">{visibleScenes.length}</strong> 項（顯示前 {Math.min(visibleCount, visibleScenes.length)} 項）
      </p>

      {/* Grid */}
      {visibleScenes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-12 text-center text-sm text-[var(--fg-secondary)]">
          找不到符合條件的場景；可清除篩選條件或調整右上角閱讀進度。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleScenes.slice(0, visibleCount).map((scene, idx) => {
            const isSciFiCard = scene.theme === 'scifi';
            const locked =
              isTierLockedForLevel(level, scene.spoilerTier) &&
              !isRevealed(`scene-${scene.id}`);
            const isPortrait = scene.aspectOrientation === 'portrait';
            const roleBadge =
              scene.status === 'pending'
                ? { label: '待繪製', cls: 'bg-[#171a20]/90 text-[#f1ece2] border-white/25' }
                : scene.approvalStatus === 'approved_story_scene'
                  ? { label: '正式劇情場', cls: 'bg-[#0e1f19]/90 text-[#b7f7da] border-emerald-400/45' }
                  : { label: '地點概念參考', cls: 'bg-[#0d1a26]/90 text-[#bae0ff] border-sky-400/45' };

            return (
              <article
                key={scene.id}
                data-era-theme={scene.theme}
                className={`group flex flex-col overflow-hidden rounded-xl border bg-[var(--bg-surface)] transition-surface ${
                  isSciFiCard
                    ? 'border-[var(--scifi-border)] hover:border-[var(--scifi-border-strong)]'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#0b0e14]">
                  {locked ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--bg-elevated)] p-4 text-center">
                      <EyeOff className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                      <p className="text-xs font-medium text-[var(--fg-primary)]">
                        依閱讀進度遮蔽（需「{requiredLevelLabel(scene.spoilerTier)}」）
                      </p>
                      <button
                        type="button"
                        onClick={() => revealOnce(`scene-${scene.id}`)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--accent-gold)]"
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>單張揭開</span>
                      </button>
                    </div>
                  ) : scene.status === 'pending' || !scene.imagePath ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--bg-elevated)] p-4 text-center">
                      <ImageOff className="h-6 w-6 text-[var(--fg-muted)]" strokeWidth={1.5} aria-hidden="true" />
                      <p className="text-xs font-medium text-[var(--fg-secondary)]">待繪製電影概念場景</p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openScene(scene)}
                      aria-label={`放大檢視場景：${scene.title}`}
                      className="relative block h-full w-full"
                    >
                      <ResponsiveImage
                        src={scene.imagePath}
                        derivative={derivatives[scene.imagePath] ?? null}
                        alt={scene.title}
                        priority={idx === 0}
                        sizes="(max-width: 640px) 94vw, (max-width: 1024px) 46vw, 31vw"
                        className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
                          isPortrait ? 'object-contain bg-[#0b0e14] p-1' : 'object-cover object-center'
                        }`}
                      />
                      <span
                        className="absolute right-2 bottom-2 inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-black/65 text-white opacity-90"
                        aria-hidden="true"
                      >
                        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                    </button>
                  )}

                  <span
                    className={`absolute top-2 left-2 rounded border px-2 py-0.5 text-[0.65rem] font-medium backdrop-blur-xs ${roleBadge.cls}`}
                  >
                    {roleBadge.label}
                  </span>
                  {isPortrait && !locked && scene.status === 'available' && (
                    <span className="absolute top-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[0.62rem] text-[#e6edf3]">
                      直式原圖完整呈現
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
                  <div className="space-y-1">
                    <p
                      className={`text-[0.7rem] font-medium ${
                        isSciFiCard ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                      }`}
                    >
                      {scene.eraLabel}
                      {!locked && scene.chapter ? ` · ${scene.chapter}` : ''}
                    </p>
                    <h2 className="font-display text-base font-bold text-[var(--fg-primary)]">
                      {locked ? '（劇情場景標題已遮蔽）' : scene.title}
                    </h2>
                    {!locked && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                        {scene.caption}
                      </p>
                    )}
                  </div>

                  {!locked && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                      {scene.linkedId ? (
                        <Link
                          href={`/entry/${scene.linkedId}/`}
                          className={`inline-flex min-h-8 items-center gap-1 font-medium hover:underline underline-offset-4 ${
                            isSciFiCard ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'
                          }`}
                        >
                          <span>查看條目（{scene.linkedId}）</span>
                          <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">
                          {scene.volume ?? '獨立場景'}
                        </span>
                      )}
                      {scene.width && scene.height && (
                        <span className="font-mono-id text-[0.65rem] text-[var(--fg-muted)]">
                          {scene.width}×{scene.height}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {visibleScenes.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 24)}
            className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 text-sm font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
          >
            載入更多場景（剩餘 {visibleScenes.length - visibleCount} 項）
          </button>
        </div>
      )}

      {/* Full-Screen Native Dialog HD Lightbox */}
      <ImageLightbox
        open={Boolean(activeScene)}
        onClose={closeScene}
        title={
          activeScene
            ? isTierLockedForLevel(level, activeScene.spoilerTier) && !isRevealed(`scene-${activeScene.id}`)
              ? '劇情場景已依閱讀進度遮蔽'
              : activeScene.title
            : ''
        }
        subtitle={
          activeScene &&
          !(isTierLockedForLevel(level, activeScene.spoilerTier) && !isRevealed(`scene-${activeScene.id}`))
            ? [activeScene.volume, activeScene.chapter].filter(Boolean).join(' · ')
            : undefined
        }
        caption={
          activeScene &&
          !(isTierLockedForLevel(level, activeScene.spoilerTier) && !isRevealed(`scene-${activeScene.id}`))
            ? activeScene.caption
            : '請先點擊揭開或調高右上角閱讀進度，以檢視高清原圖。'
        }
        badges={activeScene ? [activeScene.eraLabel] : []}
        imagePath={
          activeScene &&
          !(isTierLockedForLevel(level, activeScene.spoilerTier) && !isRevealed(`scene-${activeScene.id}`))
            ? activeScene.imagePath
            : null
        }
        nativeWidth={activeScene?.width}
        nativeHeight={activeScene?.height}
        assetStatus={activeScene?.approvalStatus === 'approved_story_scene' ? 'CANON' : 'CANDIDATE'}
        allowDownload={activeScene?.approvalStatus === 'approved_story_scene'}
        downloadFilename={activeScene?.filename}
        theme={activeScene?.theme ?? 'wuxia'}
        hasPrev={activeNavIdx > 0}
        hasNext={activeNavIdx >= 0 && activeNavIdx < navigableAvailable.length - 1}
        onPrev={() => {
          if (activeNavIdx > 0) openScene(navigableAvailable[activeNavIdx - 1]);
        }}
        onNext={() => {
          if (activeNavIdx >= 0 && activeNavIdx < navigableAvailable.length - 1) {
            openScene(navigableAvailable[activeNavIdx + 1]);
          }
        }}
        footerAction={
          activeScene &&
          isTierLockedForLevel(level, activeScene.spoilerTier) &&
          !isRevealed(`scene-${activeScene.id}`) ? (
            <button
              type="button"
              onClick={() => revealOnce(`scene-${activeScene.id}`)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/30 bg-white/15 px-3.5 text-xs font-medium text-white hover:bg-white/25"
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>揭開此場景</span>
            </button>
          ) : activeScene?.linkedId ? (
            <Link
              href={`/entry/${activeScene.linkedId}/`}
              onClick={closeScene}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 text-xs font-medium text-white hover:bg-white/20"
            >
              <span>查看地點條目（{activeScene.linkedId}）</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : null
        }
      />
    </div>
  );
}
