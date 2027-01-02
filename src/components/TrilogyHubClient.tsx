'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, ChevronDown, Film, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import type {
  BookEdition,
  ImageDerivativeRecord,
  SceneItem,
  VolumeRoster,
} from '@/lib/wiki-types';
import type { EntryCardDTO } from '@/lib/wiki-dto';
import { CoverGallery } from './CoverGallery';
import { MonogramCard } from './MonogramCard';
import { ResponsiveImage } from './ResponsiveImage';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';

interface TrilogyHubClientProps {
  series: 'prequel' | 'main' | 'sequel';
  title: string;
  englishSubtitle?: string;
  description: string;
  theme: 'wuxia' | 'scifi';
  editions: BookEdition[];
  volumes: VolumeRoster[];
  featuredEntries: EntryCardDTO[];
  scenes: SceneItem[];
  derivatives: Record<string, ImageDerivativeRecord>;
  totalChapters: number;
  coveredChapters: number;
  uniqueScenes: number;
  locationRefCount: number;
  missingChapters: number;
  heroCoverPath?: string | null;
}

const ASSET_BADGE: Record<string, { label: string; cls: string }> = {
  CANON: { label: '正式正史', cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  LOCATION_REFERENCE: { label: '場景參考', cls: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  CANDIDATE: { label: '候選（私人庫）', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300' },
  LEGACY: { label: '歷史封存', cls: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300' },
  NEEDS_REVIEW: { label: '待複核', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300' },
  MISSING: { label: '待補正式圖', cls: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300' },
};

export function TrilogyHubClient({
  series,
  title,
  englishSubtitle,
  description,
  theme,
  editions,
  volumes,
  featuredEntries,
  scenes,
  derivatives,
  totalChapters,
  coveredChapters,
  uniqueScenes,
  locationRefCount,
  missingChapters,
  heroCoverPath,
}: TrilogyHubClientProps) {
  const { level, shouldMaskStatus } = useSpoilerShield();
  const [entryFilter, setEntryFilter] = useState<'all' | 'char' | 'loc' | 'other'>('all');
  const [visibleCount, setVisibleCount] = useState(12);

  const isScifi = theme === 'scifi';
  const accentText = isScifi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]';
  const accentBorder = isScifi ? 'border-[var(--scifi-border-strong)]' : 'border-[var(--border-strong)]';
  const accentSoft = isScifi ? 'bg-[var(--scifi-accent-soft)]' : 'bg-[var(--accent-gold-soft)]';

  const chars = featuredEntries.filter(
    (e) => e.category === 'character' || e.category === 'featured_character',
  );
  const locs = featuredEntries.filter((e) => e.category === 'location');
  const others = featuredEntries.filter(
    (e) => e.category !== 'character' && e.category !== 'featured_character' && e.category !== 'location',
  );
  const shownEntries =
    entryFilter === 'char'
      ? chars
      : entryFilter === 'loc'
        ? locs
        : entryFilter === 'other'
          ? others
          : featuredEntries;

  const sceneEraParam =
    series === 'prequel' ? 'prequel' : series === 'main' ? 'main' : 'sequel_v1';

  return (
    <div
      data-era-theme={theme}
      className={`mx-auto max-w-[1440px] space-y-12 px-4 py-8 sm:px-6 sm:py-10 ${
        isScifi ? 'text-[var(--scifi-fg)]' : ''
      }`}
    >
      {/* Hero Banner */}
      <section
        className={`relative overflow-hidden rounded-2xl border p-5 sm:p-8 ${
          isScifi
            ? 'border-[var(--scifi-border)] bg-[var(--scifi-surface)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_220px]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${accentBorder} ${accentSoft} ${accentText}`}>
                {isScifi ? (
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{series === 'prequel' ? '前傳書系' : series === 'main' ? '正傳書系' : '後傳書系'}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs text-[var(--fg-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>已連動全站防劇透開關</span>
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl font-bold tracking-wide text-[var(--fg-primary)] sm:text-4xl">
                {title}
              </h1>
              {englishSubtitle && (
                <p className={`mt-1 text-sm font-medium ${accentText}`}>{englishSubtitle}</p>
              )}
            </div>

            <p className="max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)] sm:text-base">
              {description}
            </p>

            {/* Honest Coverage Stats */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">收錄卷冊</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[var(--fg-primary)]">
                  {volumes.length} 冊
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">正史章節總數</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[var(--fg-primary)]">
                  {totalChapters} 章
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">已公開劇情主圖</p>
                <p className={`mt-0.5 font-display text-xl font-bold tabular-nums ${accentText}`}>
                  {coveredChapters} / {totalChapters}
                </p>
                <p className="text-[0.65rem] text-[var(--fg-muted)]">獨立主圖 {uniqueScenes} 張</p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">待繪製／地點參考</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[var(--fg-primary)]">
                  {missingChapters}
                </p>
                <p className="text-[0.65rem] text-[var(--fg-muted)]">地點參考 {locationRefCount} 處</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href={`/scenes/?era=${sceneEraParam}`}
                className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-4 text-sm font-medium ${accentBorder} ${accentSoft} ${accentText} hover:opacity-90`}
              >
                <Film className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>瀏覽本書系場景</span>
              </Link>
              <Link
                href={`/codex/?era=${encodeURIComponent(series === 'prequel' ? '前傳' : series === 'main' ? '正傳' : '後傳')}`}
                className="transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <Layers className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>篩選本書系條目</span>
              </Link>
            </div>
          </div>

          {/* Single LCP Hero Cover */}
          {heroCoverPath && (
            <div className="mx-auto hidden aspect-[7/10] w-full max-w-[210px] overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-lg lg:block">
              <ResponsiveImage
                src={heroCoverPath}
                derivative={derivatives[heroCoverPath] ?? null}
                alt={`${title}代表封面`}
                priority
                sizes="210px"
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      </section>

      {/* Sequel Vol 3 Spoiler-Free Status Badge (STRICT BOUNDARY) */}
      {series === 'sequel' && (
        <section aria-label="卷三狀態" className="rounded-xl border border-dashed border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="rounded-md border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--scifi-accent)]">
                卷三《平行白晝》（Parallel Daylight）創作中
              </span>
              <span className="text-xs text-[var(--scifi-secondary)]">
                此處僅保留進度狀態徽章，不含任何章節摘要、人物動向或劇透內容。
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Unified A5 Bookshelf for This Series */}
      <CoverGallery
        editions={editions}
        derivatives={derivatives}
        initialFilter={series}
        hideFilterBar
        title={`${series === 'prequel' ? '前傳' : series === 'main' ? '正傳' : '後傳'}卷冊書架（共 ${editions.length} 冊）`}
      />

      {/* Expandable Volume & Chapter Directories */}
      <section aria-label="卷冊與章節總目錄" className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
            卷冊章節總目錄
          </h2>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            每卷皆具獨立網址，展開即可瀏覽已鎖定正史章名與代表電影場景狀態；無劇透模式下將自動收合後期章名。
          </p>
        </div>

        <div className="space-y-3">
          {volumes.map((v) => (
            <div
              key={v.volumeId}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <details className="wiki-accordion group">
                <summary className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ChevronDown className="accordion-chevron h-4 w-4 shrink-0 text-[var(--fg-secondary)]" strokeWidth={1.75} aria-hidden="true" />
                    <span className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${accentBorder} ${accentSoft} ${accentText}`}>
                      {v.volumeLabel}
                    </span>
                    <span className="font-display text-base font-bold text-[var(--fg-primary)]">
                      《{v.title}》
                    </span>
                    {v.englishTitle && (
                      <span className="hidden text-xs text-[var(--fg-muted)] sm:inline">
                        {v.englishTitle}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[var(--fg-secondary)]">
                    <span className="tabular-nums">共 {v.chapterCount} 章</span>
                    <span className="tabular-nums">
                      已配主圖 {v.coveredCount} / {v.chapterCount}
                    </span>
                  </div>
                </summary>

                <div className="border-t border-[var(--border-subtle)] px-4 py-4 sm:px-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[var(--fg-secondary)]">
                      點擊任一章節檢視對應場景與正史連結：
                    </span>
                    <Link
                      href={v.href}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${accentBorder} ${accentSoft} ${accentText} hover:opacity-90`}
                    >
                      <span>前往卷冊獨立頁</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {v.chapters.map((ch) => {
                      const locked = isTierLockedForLevel(level, ch.spoilerTier);
                      return (
                        <Link
                          key={ch.chapterId}
                          href={ch.href}
                          className="transition-surface flex min-h-11 items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs hover:border-[var(--border-strong)]"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">
                              {ch.chapterLabel}
                            </span>
                            <span className="ml-2 font-medium text-[var(--fg-primary)]">
                              {locked ? '（依閱讀進度遮蔽）' : `〈${ch.chapterTitle}〉`}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[0.65rem] ${
                              ch.sceneStatus === 'approved_story_scene'
                                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : ch.sceneStatus === 'location_reference'
                                  ? 'bg-sky-500/15 text-sky-800 dark:text-sky-300'
                                  : 'bg-[var(--bg-elevated)] text-[var(--fg-secondary)]'
                            }`}
                          >
                            {ch.sceneStatus === 'approved_story_scene'
                              ? '已配圖'
                              : ch.sceneStatus === 'location_reference'
                                ? '參考'
                                : '待繪'}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </details>
            </div>
          ))}
        </div>
      </section>

      {/* Related Characters, Locations & Canon Entries */}
      <section aria-label="書系人物與地點檔案" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
              相關人物、地點與勢力檔案（{featuredEntries.length} 筆）
            </h2>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              資產狀態由權威清單即時驅動；未核准候選圖僅留存私人庫，公開站不掛載任何候選或退役圖檔，絕不以無關劇情圖冒充。
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="檔案篩選">
            {[
              { k: 'all' as const, label: `全部 (${featuredEntries.length})` },
              { k: 'char' as const, label: `人物 (${chars.length})` },
              { k: 'loc' as const, label: `地點 (${locs.length})` },
              ...(others.length > 0 ? [{ k: 'other' as const, label: `其他 (${others.length})` }] : []),
            ].map((t) => (
              <button
                key={t.k}
                type="button"
                aria-pressed={entryFilter === t.k}
                onClick={() => {
                  setEntryFilter(t.k);
                  setVisibleCount(12);
                }}
                className={`transition-surface inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium ${
                  entryFilter === t.k
                    ? `${accentBorder} ${accentSoft} ${accentText}`
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shownEntries.slice(0, visibleCount).map((entry) => {
            const locked = isTierLockedForLevel(level, entry.spoilerTier);
            const imageLocked = locked || isTierLockedForLevel(level, entry.imageSpoilerTier ?? 'safe');
            const maskStatus = shouldMaskStatus(entry.era);
            const badge = ASSET_BADGE[entry.assetStatus] ?? ASSET_BADGE.MISSING;
            return (
              <Link
                key={entry.id}
                href={`/entry/${entry.id}/`}
                className="transition-surface flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)]"
              >
                <MonogramCard
                  id={entry.id}
                  name={entry.name}
                  monogram={entry.monogram}
                  category={entry.category}
                  group={entry.group}
                  imagePath={entry.imagePath}
                  assetStatus={entry.assetStatus}
                  derivative={entry.imagePath ? derivatives[entry.imagePath] ?? null : null}
                  palette={entry.palette}
                  fit={entry.imageFit}
                  spoilerLocked={imageLocked}
                  variant="card"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">{entry.id}</span>
                    <span className={`rounded border px-1.5 py-0.5 text-[0.65rem] font-medium ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[var(--fg-primary)]">
                    {entry.name}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {locked ? entry.safeSummary : entry.summary}
                  </p>
                  {!maskStatus && entry.status && (
                    <p className="mt-1 text-[0.7rem] text-[var(--fg-muted)]">狀態：{entry.status}</p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>

        {shownEntries.length > visibleCount && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 18)}
              className={`transition-surface inline-flex min-h-11 items-center rounded-lg border px-5 text-sm font-medium ${accentBorder} ${accentSoft} ${accentText} hover:opacity-90`}
            >
              載入更多（剩餘 {shownEntries.length - visibleCount} 筆）
            </button>
          </div>
        )}
      </section>

      {/* Featured Approved Scenes Preview */}
      {scenes.length > 0 && (
        <section aria-label="精選概念場景" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
              精選已入庫場景（顯示 {Math.min(6, scenes.length)} / {scenes.length}）
            </h2>
            <Link href={`/scenes/?era=${sceneEraParam}`} className={`inline-flex min-h-10 items-center gap-1 text-xs font-medium ${accentText} hover:underline underline-offset-4`}>
              <span>前往場景畫廊</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {scenes.slice(0, 6).map((s) => {
              const locked = isTierLockedForLevel(level, s.spoilerTier);
              return (
                <Link
                  key={s.id}
                  href={`/scenes/?era=${s.era}&scene=${encodeURIComponent(s.id)}`}
                  className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-surface hover:border-[var(--border-strong)]"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[var(--bg-elevated)]">
                    {locked || !s.imagePath ? (
                      <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[var(--fg-secondary)]">
                        {locked ? '依閱讀進度遮蔽此場景畫面' : '待繪製場景'}
                      </div>
                    ) : (
                      <ResponsiveImage
                        src={s.imagePath}
                        derivative={derivatives[s.imagePath] ?? null}
                        alt={s.title}
                        sizes="(max-width: 640px) 94vw, (max-width: 1024px) 46vw, 31vw"
                        className={`h-full w-full ${
                          s.aspectOrientation === 'portrait' ? 'object-contain bg-[#0b0e14]' : 'object-cover'
                        } transition-transform duration-300 group-hover:scale-[1.03]`}
                      />
                    )}
                  </div>
                  <div className="p-3.5">
                    <p className="text-[0.7rem] text-[var(--fg-muted)]">
                      {s.volume ?? s.eraLabel}
                      {s.chapter ? `・${locked ? '章節已遮蔽' : s.chapter}` : ''}
                    </p>
                    <h3 className="mt-1 font-display text-sm font-bold text-[var(--fg-primary)]">
                      {locked ? '（劇情場景已遮蔽）' : s.title}
                    </h3>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
