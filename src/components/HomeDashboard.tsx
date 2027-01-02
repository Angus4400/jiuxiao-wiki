'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clock,
  Film,
  Network,
  RotateCcw,
  ScrollText,
  Sparkles,
  Swords,
} from 'lucide-react';
import type {
  ArtifactVisual,
  BookEdition,
  ImageDerivativeRecord,
  PillarMeta,
  TagCount,
} from '@/lib/wiki-types';
import type { EntryCardDTO } from '@/lib/wiki-dto';
import {
  type CategoryFilterKey,
  type GlobalEraFilterKey,
  GLOBAL_ERA_OPTIONS,
  getCategoryDescriptor,
  getCategoryQueryValue,
  matchesCategoryFilter,
  matchesGlobalEraFilter,
  resolveCategoryQueryParam,
  resolveEraQueryParam,
} from '@/lib/wiki-constants';
import { WikiSearch } from './WikiSearch';
import { MonogramCard } from './MonogramCard';
import { PillarIcon, getPillarCssColor } from './PillarIcon';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';
import { CoverGallery } from './CoverGallery';
import { ArtifactGallery } from './ArtifactGallery';
import { ReaderShelf } from './ReaderShelf';

interface HomeDashboardProps {
  totalEntries: number;
  pillars: PillarMeta[];
  tags: TagCount[];
  editions: BookEdition[];
  artifacts: ArtifactVisual[];
  entries: EntryCardDTO[];
  derivatives: Record<string, ImageDerivativeRecord>;
  coverage: {
    totalVolumes: number;
    totalChapters: number;
    publishedPrimaryChapters: number;
    bySeries: Record<
      'prequel' | 'main' | 'sequel',
      { volumes: number; chapters: number; coveredPrimary: number; missing: number }
    >;
    availableScenesCount: number;
  };
}

export function HomeDashboard({
  totalEntries,
  pillars,
  tags,
  editions,
  artifacts,
  entries,
  derivatives,
  coverage,
}: HomeDashboardProps) {
  const { level, shouldMaskStatus } = useSpoilerShield();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterKey>('all');
  const [selectedEra, setSelectedEra] = useState<GlobalEraFilterKey>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const entriesSectionRef = useRef<HTMLElement>(null);

  const scrollToEntries = useCallback(() => {
    window.requestAnimationFrame(() => {
      const target = entriesSectionRef.current;
      if (!target) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  }, []);

  const syncFilterUrl = useCallback(
    (
      nextCategory: CategoryFilterKey,
      nextEra: GlobalEraFilterKey,
      nextTag: string | null,
      nextQ: string,
    ) => {
      const url = new URL(window.location.href);
      if (nextCategory === 'all') url.searchParams.delete('category');
      else url.searchParams.set('category', getCategoryQueryValue(nextCategory));
      if (nextEra === 'all') url.searchParams.delete('era');
      else url.searchParams.set('era', nextEra);
      if (!nextTag) url.searchParams.delete('tag');
      else url.searchParams.set('tag', nextTag);
      if (!nextQ.trim()) url.searchParams.delete('q');
      else url.searchParams.set('q', nextQ.trim());
      const qs = url.searchParams.toString();
      window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`);
    },
    [],
  );

  // FIX: Preserves era, tag, and searchQuery when switching category!
  const selectCategory = useCallback(
    (nextRaw: string, options?: { scroll?: boolean; updateUrl?: boolean }) => {
      const next = resolveCategoryQueryParam(nextRaw);
      setSelectedCategory(next);
      setVisibleCount(24);
      if (options?.updateUrl !== false) {
        syncFilterUrl(next, selectedEra, selectedTag, searchQuery);
      }
      if (options?.scroll && next !== 'all') {
        scrollToEntries();
      }
    },
    [scrollToEntries, syncFilterUrl, selectedEra, selectedTag, searchQuery],
  );

  const selectEra = useCallback(
    (nextEra: GlobalEraFilterKey) => {
      setSelectedEra(nextEra);
      setVisibleCount(24);
      syncFilterUrl(selectedCategory, nextEra, selectedTag, searchQuery);
    },
    [selectedCategory, selectedTag, searchQuery, syncFilterUrl],
  );

  // Sync URL query params once on mount and on browser back/forward (NO auto-scroll on era switch)
  useEffect(() => {
    const applyFromUrl = (shouldScroll: boolean) => {
      const params = new URLSearchParams(window.location.search);
      const catParam = params.get('category');
      const eraParam = params.get('era');
      const tagParam = params.get('tag');
      const qParam = params.get('q') ?? '';
      const resolvedCat = catParam ? resolveCategoryQueryParam(catParam) : 'all';
      const resolvedEra = eraParam ? resolveEraQueryParam(eraParam) : 'all';
      setSelectedCategory(resolvedCat);
      setSelectedEra(resolvedEra);
      setSelectedTag(tagParam || null);
      setSearchQuery(qParam);
      if (shouldScroll && catParam) {
        scrollToEntries();
      }
    };

    applyFromUrl(true);
    const onPopState = () => applyFromUrl(false);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const topTags = useMemo(() => tags.slice(0, 14), [tags]);

  const globalEraCounts = useMemo(() => {
    const counts: Record<GlobalEraFilterKey, number> = {
      all: entries.length,
      prequel: 0,
      main: 0,
      sequel: 0,
    };
    for (const e of entries) {
      if (matchesGlobalEraFilter(e.era, 'prequel')) counts.prequel++;
      if (matchesGlobalEraFilter(e.era, 'main')) counts.main++;
      if (matchesGlobalEraFilter(e.era, 'sequel')) counts.sequel++;
    }
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (!matchesCategoryFilter(entry, selectedCategory)) return false;
      if (!matchesGlobalEraFilter(entry.era, selectedEra)) return false;
      if (selectedTag && !entry.tags.includes(selectedTag)) return false;
      if (q) {
        const locked = isTierLockedForLevel(level, entry.spoilerTier);
        const hay = [
          entry.id,
          entry.name,
          ...(locked ? [] : entry.aliases),
          entry.codename ?? '',
          entry.englishName ?? '',
          entry.modelCode ?? '',
          entry.faction ?? '',
          ...entry.tags,
          locked ? entry.safeSummary : entry.summary,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedCategory, selectedEra, selectedTag, searchQuery, level]);

  const hasFilters =
    selectedCategory !== 'all' || selectedEra !== 'all' || Boolean(selectedTag) || Boolean(searchQuery.trim());

  const clearAllFilters = () => {
    setSelectedCategory('all');
    setSelectedEra('all');
    setSelectedTag(null);
    setSearchQuery('');
    setVisibleCount(24);
    syncFilterUrl('all', 'all', null, '');
  };

  const activeDesc = getCategoryDescriptor(selectedCategory);

  return (
    <div className="mx-auto max-w-[1440px] space-y-12 px-4 py-7 sm:px-6 sm:py-10">
      {/* Compact Hero + Search */}
      <section className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-8 text-center sm:px-8 sm:py-10">
        <div className="mx-auto max-w-3xl space-y-3">
          <p className="font-mono-id text-xs tracking-widest text-[var(--accent-gold)]">
            WHEN HEAVEN FALLS SILENT
          </p>
          <h1 className="font-display text-3xl font-bold tracking-wide text-[var(--fg-primary)] sm:text-5xl">
            《九霄劍錄》萬世百科全書
          </h1>
          <p className="text-sm leading-relaxed text-[var(--fg-secondary)] sm:text-base">
            收錄 <span className="font-bold text-[var(--fg-primary)] tabular-nums">{coverage.totalVolumes}</span> 冊正史卷冊、
            <span className="font-bold text-[var(--fg-primary)] tabular-nums">{coverage.totalChapters}</span> 章定稿章名、
            <span className="font-bold text-[var(--fg-primary)] tabular-nums">{totalEntries}</span> 筆典籍條目與{' '}
            <span className="font-bold text-[var(--fg-primary)] tabular-nums">{coverage.availableScenesCount}</span> 張已入庫場景。
          </p>
        </div>

        <div className="mx-auto max-w-2xl">
          <WikiSearch
            initialQuery={searchQuery}
            onQueryChange={(q) => {
              setSearchQuery(q);
              setVisibleCount(24);
            }}
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--fg-muted)]">
            <Link href="/codex/" className="inline-flex min-h-8 items-center gap-1 hover:text-[var(--accent-gold)] hover:underline underline-offset-4">
              萬世圖鑑全結果頁 →
            </Link>
            <Link href="/timeline/" className="inline-flex min-h-8 items-center gap-1 hover:text-[var(--accent-gold)] hover:underline underline-offset-4">
              <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>正史年表</span>
            </Link>
            <Link href="/graph/" className="inline-flex min-h-8 items-center gap-1 hover:text-[var(--accent-gold)] hover:underline underline-offset-4">
              <Network className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>關係圖譜</span>
            </Link>
            <Link href="/scenes/" className="inline-flex min-h-8 items-center gap-1 hover:text-[var(--accent-gold)] hover:underline underline-offset-4">
              <Film className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>場景畫廊</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Collapsible Local Reader Bookmarks & Last Read */}
      <ReaderShelf />

      {/* Equal Trilogy Portal (前傳 / 正傳 / 後傳 — equal visual weight) */}
      <section aria-label="三部曲平級入口" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          href="/prequel/"
          className="group transition-surface flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-gold)]">
                <ScrollText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>前傳區</span>
              </span>
              <span className="font-mono-id text-xs text-[var(--fg-muted)]">
                {coverage.bySeries.prequel.volumes} 冊 · {coverage.bySeries.prequel.chapters} 章
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--fg-primary)]">
              卷零《雨城》至卷十《無名之雨》
            </h2>
            <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
              太玄紀元、諸神黃昏、帝君之死與無名之雨。墨色宣紙美學；完整十一冊四面書衣與章節索引。
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs font-medium text-[var(--accent-gold)]">
            <span>進入前傳區</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/main/"
          className="group transition-surface flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-gold)]">
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>正傳區</span>
              </span>
              <span className="font-mono-id text-xs text-[var(--fg-muted)]">
                {coverage.bySeries.main.volumes} 冊 · {coverage.bySeries.main.chapters} 章
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--fg-primary)]">
              《九霄劍錄》卷一至卷九
            </h2>
            <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
              從《江湖初逢》到《人間問天》。正傳六俠、九大神獸、九大 ASI 與已公開 {coverage.bySeries.main.coveredPrimary} 章電影場景。
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs font-medium text-[var(--accent-gold)]">
            <span>進入正傳區</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/sequel/"
          className="group transition-surface flex flex-col justify-between gap-4 rounded-2xl border border-[var(--scifi-border)] bg-[var(--scifi-surface)] p-5 hover:border-[var(--scifi-border-strong)]"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--scifi-accent)]">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>後傳區</span>
              </span>
              <span className="font-mono-id text-xs text-[var(--scifi-secondary)]">
                {coverage.bySeries.sequel.volumes} 冊 · {coverage.bySeries.sequel.chapters} 章
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--scifi-fg)]">
              《未寄之海》與《無鎖極北》
            </h2>
            <p className="text-xs leading-relaxed text-[var(--scifi-secondary)]">
              冷峻工業科幻美學；卷一 28 章與卷二 26 章正史索引（已配 {coverage.bySeries.sequel.coveredPrimary} 章場景）。
              <span className="ml-1 inline-block rounded border border-[var(--scifi-border)] px-1.5 py-0.5 text-[0.65rem]">
                卷三《平行白晝》創作中
              </span>
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--scifi-border)] pt-3 text-xs font-medium text-[var(--scifi-accent)]">
            <span>進入後傳區</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
          </div>
        </Link>
      </section>

      {/* Unified 22-Volume A5 Bookshelf */}
      <CoverGallery editions={editions} derivatives={derivatives} />

      {/* Segmented Pillar Encyclopedia Explorer */}
      <section ref={entriesSectionRef} aria-label="萬世典籍分類總覽" className="space-y-5 scroll-mt-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
              萬世圖鑑分類總覽
            </h2>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              切換分類時保留當前紀元與標籤條件；完整跨類搜尋請前往
              <Link href="/codex/" className="ml-1 text-[var(--accent-gold)] underline underline-offset-4">
                萬世圖鑑全結果頁
              </Link>
              。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="全球紀元篩選">
            {GLOBAL_ERA_OPTIONS.map((opt) => {
              const active = selectedEra === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectEra(opt.key)}
                  className={`transition-surface inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${
                    active
                      ? opt.key === 'sequel'
                        ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono-id text-[0.68rem] text-[var(--fg-secondary)]">
                    {globalEraCounts[opt.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pillar Chips */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="十二大百科分類">
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => selectCategory('all')}
            className={`transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
              selectedCategory === 'all'
                ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
            }`}
          >
            <span>全部分類</span>
            <span className="font-mono-id text-[0.68rem] text-[var(--fg-secondary)]">{totalEntries}</span>
          </button>

          {pillars.map((p) => {
            const active = selectedCategory === p.key;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={active}
                onClick={() => selectCategory(p.key)}
                className={`transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--fg-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span style={{ color: getPillarCssColor(p.key) }}>
                  <PillarIcon category={p.key} className="h-3.5 w-3.5" />
                </span>
                <span>{p.shortLabel}</span>
                <span className="font-mono-id text-[0.68rem] text-[var(--fg-secondary)]">{p.count}</span>
              </button>
            );
          })}
        </div>

        {/* Popular Tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          {topTags.map((t) => {
            const active = selectedTag === t.tag;
            return (
              <button
                key={t.tag}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  const nextTag = active ? null : t.tag;
                  setSelectedTag(nextTag);
                  setVisibleCount(24);
                  syncFilterUrl(selectedCategory, selectedEra, nextTag, searchQuery);
                }}
                className={`transition-surface inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-[0.7rem] ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span>#{t.tag}</span>
              </button>
            );
          })}
          {hasFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>清除篩選</span>
            </button>
          )}
        </div>

        {/* Active Status */}
        <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-secondary)]">
          <span>
            {activeDesc.label}：符合條件共 <strong className="tabular-nums text-[var(--fg-primary)]">{filteredEntries.length}</strong> 筆
            （目前顯示 {Math.min(visibleCount, filteredEntries.length)} 筆）
          </span>
        </div>

        {/* Slim Paginated Entry Grid */}
        {filteredEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-12 text-center">
            <p className="font-display text-base font-bold text-[var(--fg-primary)]">無符合篩選條件的條目</p>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">可嘗試清除部分篩選，或前往萬世圖鑑全站搜尋。</p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-4 text-xs font-medium text-[var(--accent-gold)]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>重設全部條件</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEntries.slice(0, visibleCount).map((entry) => {
              const locked = isTierLockedForLevel(level, entry.spoilerTier);
              const imageLocked = locked || isTierLockedForLevel(level, entry.imageSpoilerTier ?? 'safe');
              const maskStatus = shouldMaskStatus(entry.era);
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
                      <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[0.65rem] text-[var(--fg-secondary)]">
                        {entry.group}
                      </span>
                      {entry.assetStatus === 'CANDIDATE' && (
                        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[0.62rem] text-amber-800 dark:text-amber-300">
                          私人庫候選
                        </span>
                      )}
                      {entry.assetStatus === 'LEGACY' && (
                        <span className="rounded border border-zinc-500/40 bg-zinc-500/10 px-1.5 py-0.5 text-[0.62rem] text-zinc-700 dark:text-zinc-300">
                          封存
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-[var(--fg-primary)]">
                      {entry.name}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                      {locked ? entry.safeSummary : entry.summary}
                    </p>
                    {!maskStatus && entry.status && (
                      <p className="mt-1 truncate text-[0.68rem] text-[var(--fg-muted)]">
                        狀態：{entry.status}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {filteredEntries.length > visibleCount && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 24)}
              className="transition-surface inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 text-sm font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
            >
              載入更多條目（剩餘 {filteredEntries.length - visibleCount} 筆）
            </button>
          </div>
        )}
      </section>

      {/* Collapsible Weapon & Relic Gallery (prevents heavy initial page load!) */}
      {artifacts.length > 0 && (
        <details className="wiki-accordion rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <summary className="flex min-h-12 items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Swords className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <div className="text-left">
                <h2 className="font-display text-lg font-bold text-[var(--fg-primary)] sm:text-xl">
                  神兵與核心器物圖鑑（{artifacts.length} 件）
                </h2>
                <p className="text-xs text-[var(--fg-secondary)]">展開檢視六俠兵刃、太玄重器與前傳遺物</p>
              </div>
            </div>
            <ChevronDown className="accordion-chevron h-5 w-5 shrink-0 text-[var(--fg-secondary)]" strokeWidth={1.75} aria-hidden="true" />
          </summary>
          <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
            <ArtifactGallery artifacts={artifacts} />
          </div>
        </details>
      )}
    </div>
  );
}
