'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Network, EyeOff, BookMarked, Swords, Film, Sparkles, ArrowRight } from 'lucide-react';
import type { ArtifactVisual, BookCover, EraCount, PillarMeta, TagCount, WikiEntry } from '@/lib/wiki-types';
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
import { useSpoilerShield } from './SpoilerProvider';
import { CoverGallery } from './CoverGallery';
import { ArtifactGallery } from './ArtifactGallery';

interface HomeDashboardProps {
  totalEntries: number;
  pillars: PillarMeta[];
  eras: EraCount[];
  tags: TagCount[];
  covers: BookCover[];
  artifacts: ArtifactVisual[];
  entries: WikiEntry[];
}

export function HomeDashboard({
  totalEntries,
  pillars,
  eras,
  tags,
  covers,
  artifacts,
  entries,
}: HomeDashboardProps) {
  const { shouldMaskStatus } = useSpoilerShield();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterKey>('all');
  const [selectedEra, setSelectedEra] = useState<GlobalEraFilterKey>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const entriesSectionRef = useRef<HTMLElement>(null);

  const scrollToEntries = useCallback(() => {
    window.requestAnimationFrame(() => {
      const target = entriesSectionRef.current;
      if (!target) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  }, []);

  const syncFilterUrl = useCallback((nextCategory: CategoryFilterKey, nextEra: GlobalEraFilterKey) => {
    const url = new URL(window.location.href);
    if (nextCategory === 'all') {
      url.searchParams.delete('category');
    } else {
      url.searchParams.set('category', getCategoryQueryValue(nextCategory));
    }
    if (nextEra === 'all') {
      url.searchParams.delete('era');
    } else {
      url.searchParams.set('era', nextEra);
    }
    const qs = url.searchParams.toString();
    const nextUrl = `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, []);

  const selectCategory = useCallback(
    (nextRaw: string, options?: { scroll?: boolean; updateUrl?: boolean; preserveEra?: boolean }) => {
      const next = resolveCategoryQueryParam(nextRaw);
      const nextEra = options?.preserveEra ? selectedEra : next !== 'all' ? 'all' : selectedEra;
      setSelectedCategory(next);
      if (!options?.preserveEra && next !== 'all') {
        setSelectedEra('all');
        setSelectedTag(null);
        setSearchQuery('');
      }
      if (options?.updateUrl !== false) {
        syncFilterUrl(next, nextEra);
      }
      if (options?.scroll !== false && next !== 'all') {
        scrollToEntries();
      }
    },
    [scrollToEntries, syncFilterUrl, selectedEra],
  );

  const selectEra = useCallback(
    (nextEra: GlobalEraFilterKey) => {
      setSelectedEra(nextEra);
      syncFilterUrl(selectedCategory, nextEra);
    },
    [selectedCategory, syncFilterUrl],
  );

  // Sync URL ?category= and ?era= on initial load, browser back/forward, and SiteHeader quick-jump events
  useEffect(() => {
    const applyFromUrl = (shouldScroll: boolean) => {
      const params = new URLSearchParams(window.location.search);
      const catParam = params.get('category');
      const eraParam = params.get('era');
      const resolvedCat = catParam ? resolveCategoryQueryParam(catParam) : 'all';
      const resolvedEra = eraParam ? resolveEraQueryParam(eraParam) : 'all';
      setSelectedCategory(resolvedCat);
      setSelectedEra(resolvedEra);
      if (shouldScroll && (resolvedCat !== 'all' || resolvedEra !== 'all')) {
        scrollToEntries();
      }
    };

    applyFromUrl(true);

    const onPopState = () => applyFromUrl(true);
    const onCustomCategory = (ev: Event) => {
      const detail = (ev as CustomEvent<{ category?: string }>).detail;
      if (detail?.category) {
        selectCategory(detail.category, { scroll: true, updateUrl: true });
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('jiuxiao:select-category', onCustomCategory);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('jiuxiao:select-category', onCustomCategory);
    };
  }, [selectCategory, scrollToEntries]);

  const searchEntries = useMemo(
    () =>
      entries.map((e) => ({
        id: e.id,
        name: e.name,
        aliases: e.aliases,
        codename: e.codename,
        englishName: e.englishName,
        personaChineseName: e.personaChineseName,
        category: e.category,
        group: e.group,
        faction: e.faction,
        tags: e.tags,
        attributes: e.attributes,
        era: e.era,
        summary: e.summary,
        plainText: e.plainText,
      })),
    [entries],
  );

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

  // Retain unused eras prop read so TypeScript stays satisfied
  void eras;

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (!matchesCategoryFilter(entry, selectedCategory)) return false;
      if (!matchesGlobalEraFilter(entry.era, selectedEra)) return false;
      if (selectedTag && !entry.tags.includes(selectedTag) && !entry.attributes.includes(selectedTag)) return false;
      if (q) {
        const hay = [
          entry.id,
          entry.name,
          ...entry.aliases,
          entry.codename ?? '',
          entry.englishName ?? '',
          entry.personaChineseName ?? '',
          entry.faction ?? '',
          entry.subcategory ?? '',
          ...entry.tags,
          ...entry.attributes,
          entry.summary,
          entry.plainText,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedCategory, selectedEra, selectedTag, searchQuery]);

  const hasActiveFilter =
    selectedCategory !== 'all' || selectedEra !== 'all' || selectedTag !== null || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedEra('all');
    setSelectedTag(null);
    setSearchQuery('');
    syncFilterUrl('all', 'all');
  };

  const extraPillars = pillars.filter((p) => !p.isCorePillar);
  const corePillars = pillars.filter((p) => p.isCorePillar);

  const allCharacterCount = useMemo(
    () => entries.filter((e) => e.category === 'character' || e.category === 'featured_character').length,
    [entries],
  );
  const mainCharacterCount = useMemo(
    () => entries.filter((e) => e.category === 'character').length,
    [entries],
  );
  const featuredCharacterCount = useMemo(
    () => entries.filter((e) => e.category === 'featured_character').length,
    [entries],
  );

  const activeCategoryLabel =
    selectedCategory === 'all'
      ? null
      : selectedCategory === 'all_characters'
        ? '全部人物'
        : getCategoryDescriptor(selectedCategory).label;

  const showCharacterTabs =
    selectedCategory === 'character' ||
    selectedCategory === 'featured_character' ||
    selectedCategory === 'all_characters';

  return (
    <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
      {/* Hero — 萬世藏經閣 */}
      <section className="relative overflow-hidden py-10 sm:py-14 lg:py-16">
        {/* Decorative astronomical compass line art */}
        <svg
          className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]"
          viewBox="0 0 600 600"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="300" cy="300" r="260" stroke="var(--accent-gold)" strokeWidth="1" />
          <circle cx="300" cy="300" r="210" stroke="var(--accent-gold)" strokeWidth="0.7" strokeDasharray="4 8" />
          <circle cx="300" cy="300" r="145" stroke="var(--accent-gold)" strokeWidth="0.8" />
          <circle cx="300" cy="300" r="80" stroke="var(--accent-gold)" strokeWidth="0.6" strokeDasharray="2 6" />
          <line x1="20" y1="300" x2="580" y2="300" stroke="var(--accent-gold)" strokeWidth="0.6" />
          <line x1="300" y1="20" x2="300" y2="580" stroke="var(--accent-gold)" strokeWidth="0.6" />
          <line x1="116" y1="116" x2="484" y2="484" stroke="var(--accent-gold)" strokeWidth="0.5" />
          <line x1="484" y1="116" x2="116" y2="484" stroke="var(--accent-gold)" strokeWidth="0.5" />
        </svg>

        <div className="mx-auto max-w-3xl text-center">
          <h1 className="font-display text-[clamp(2rem,1.4rem+2.5vw,3.35rem)] font-black leading-[1.18] tracking-wide text-[var(--fg-primary)]">
            《九霄劍錄》萬世百科全書
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-[var(--fg-secondary)] sm:text-lg">
            收錄正傳、前傳、外傳《雨城》與後傳《未寄之海》（Undelivered）、《無鎖極北》（Unchained North）公開正史檔案，檢索人物傳略、神獸形態與電影概念場景。
          </p>

          <div className="mx-auto mt-6 max-w-2xl">
            <WikiSearch entries={searchEntries} onQueryChange={setSearchQuery} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
            <Link
              href="/scenes/"
              className="transition-surface inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-4 py-2 font-medium text-[var(--accent-gold)] hover:opacity-90"
            >
              <Film className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>場景畫廊</span>
            </Link>
            <Link
              href="/sequel/"
              className="transition-surface inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-4 py-2 font-medium text-[var(--scifi-accent)] hover:opacity-90"
            >
              <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>後傳專區</span>
            </Link>
            <Link
              href="/graph/"
              className="transition-surface inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
            >
              <Network className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <span>探索互動關聯圖譜</span>
            </Link>
            <a
              href="#artifact-gallery"
              className="transition-surface inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
            >
              <Swords className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <span>神兵器物圖鑑（{artifacts.length}）</span>
            </a>
            <a
              href="#cover-gallery"
              className="transition-surface inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
            >
              <BookMarked className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <span>書衣封面牆（{covers.length}）</span>
            </a>
            <span className="tabular-nums text-xs text-[var(--fg-muted)]">
              已核驗公開條目共 {totalEntries} 筆
            </span>
          </div>
        </div>
      </section>

      {/* Four Pillar Category Cards */}
      <section aria-labelledby="pillars-heading" className="pb-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pillars-heading" className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
            萬世藏經閣
          </h2>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-sm font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline"
            >
              顯示全部典籍
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {corePillars.map((pillar) => {
            const active = selectedCategory === pillar.key;
            const accent = getPillarCssColor(pillar.key);
            return (
              <button
                key={pillar.key}
                type="button"
                onClick={() => selectCategory(pillar.key, { scroll: true, updateUrl: true })}
                aria-pressed={active}
                className={`transition-surface group flex min-h-32 flex-col justify-between rounded-xl border p-4 text-left ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-sm'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    style={{ color: accent }}
                  >
                    <PillarIcon category={pillar.key} className="h-5 w-5" />
                  </span>
                  <span
                    className="font-display text-2xl font-bold tabular-nums"
                    style={{ color: accent }}
                  >
                    {pillar.count}
                  </span>
                </div>
                <div className="mt-3">
                  <div className="font-display text-lg font-bold text-[var(--fg-primary)]">
                    {pillar.label}
                  </div>
                  <p className="mt-1 text-sm leading-snug text-[var(--fg-secondary)]">
                    {pillar.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {extraPillars.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {extraPillars.map((pillar) => {
              const active = selectedCategory === pillar.key;
              const accent = getPillarCssColor(pillar.key);
              return (
                <button
                  key={pillar.key}
                  type="button"
                  onClick={() => selectCategory(pillar.key, { scroll: true, updateUrl: true })}
                  aria-pressed={active}
                  className={`transition-surface flex min-h-18 items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left ${
                    active
                      ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                      style={{ color: accent }}
                    >
                      <PillarIcon category={pillar.key} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-[var(--fg-primary)]">
                        {pillar.label}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--fg-secondary)]">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                  <span className="font-display text-2xl font-bold tabular-nums" style={{ color: accent }}>
                    {pillar.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Global 3-Era Switcher & Tag Filter Pills */}
      <section aria-label="紀元切換與標籤篩選" className="space-y-4 border-y border-[var(--border-subtle)] py-5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="全局紀元切換器">
          <span className="mr-1 text-sm font-medium text-[var(--fg-secondary)]">全局紀元</span>
          {GLOBAL_ERA_OPTIONS.map((item) => {
            const active = selectedEra === item.key;
            const isSeq = item.key === 'sequel';
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectEra(active && item.key !== 'all' ? 'all' : item.key)}
                aria-pressed={active}
                className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium ${
                  active
                    ? isSeq
                      ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : isSeq
                      ? 'border-[var(--scifi-border)] bg-[var(--bg-surface)] text-[var(--scifi-secondary)] hover:border-[var(--scifi-border-strong)] hover:text-[var(--scifi-accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span>{item.label}</span>
                <span className="tabular-nums text-xs">{globalEraCounts[item.key]}</span>
              </button>
            );
          })}
        </div>

        {selectedEra === 'sequel' && (
          <div
            data-era-theme="scifi"
            className="flex flex-col gap-3 rounded-xl border border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--scifi-fg)]">
                <Sparkles className="h-4 w-4 text-[var(--scifi-accent)]" strokeWidth={1.75} aria-hidden="true" />
                <span>後傳紀元｜《未寄之海》（Undelivered）&amp;《無鎖極北》（Unchained North）</span>
              </p>
              <p className="text-xs text-[var(--scifi-secondary)]">
                前往後傳專區檢視定稿雙卷章節目錄（內建防劇透模式）、核心人物群像與 16:9 工業科幻場景。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/sequel/"
                className="transition-surface inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-3.5 text-xs font-medium text-[var(--scifi-accent)] hover:opacity-90"
              >
                <span>進入後傳專區</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link
                href="/scenes/?era=sequel_v1"
                className="transition-surface inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--scifi-border)] bg-[var(--scifi-elevated)] px-3.5 text-xs font-medium text-[var(--scifi-fg)] hover:border-[var(--scifi-border-strong)]"
              >
                <Film className="h-3.5 w-3.5 text-[var(--scifi-accent)]" strokeWidth={1.75} aria-hidden="true" />
                <span>後傳場景畫廊</span>
              </Link>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-[var(--fg-secondary)]">檢索標籤</span>
          {topTags.map((t) => {
            const active = selectedTag === t.tag;
            return (
              <button
                key={t.tag}
                type="button"
                onClick={() => setSelectedTag(active ? null : t.tag)}
                aria-pressed={active}
                className={`transition-surface inline-flex min-h-9 items-center gap-1 rounded-md border px-3 text-xs font-medium ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span>{t.tag}</span>
                <span className="tabular-nums text-[var(--fg-muted)]">{t.count}</span>
              </button>
            );
          })}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="transition-surface inline-flex min-h-9 items-center gap-1 rounded-md px-3 text-xs font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>重設篩選</span>
            </button>
          )}
        </div>
      </section>

      {/* Entry Index Grid */}
      <section
        id="entries-list"
        ref={entriesSectionRef}
        aria-labelledby="entries-heading"
        className="scroll-mt-24 pt-8"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="entries-heading" className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
              {activeCategoryLabel ? `典籍索引 · ${activeCategoryLabel}` : '典籍索引'}
            </h2>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="transition-surface inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-3 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                <span>顯示全部條目</span>
              </button>
            )}
          </div>
          <p className="tabular-nums text-sm text-[var(--fg-secondary)]">
            顯示 {filteredEntries.length} ／ {totalEntries} 筆條目
          </p>
        </div>

        {showCharacterTabs && (
          <div
            role="tablist"
            aria-label="人物範圍快速切換"
            className="mb-4 inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
          >
            {(
              [
                { key: 'character', label: `正傳六俠（${mainCharacterCount}）` },
                { key: 'featured_character', label: `重點人物（${featuredCharacterCount}）` },
                { key: 'all_characters', label: `全部人物（${allCharacterCount}）` },
              ] as const
            ).map((tab) => {
              const active = selectedCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectCategory(tab.key, { scroll: false, updateUrl: true })}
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
        )}

        {filteredEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-12 text-center">
            <p className="font-display text-lg font-bold text-[var(--fg-primary)]">
              此篩選條件目前尚無收錄條目
            </p>
            <p className="mt-2 text-sm text-[var(--fg-secondary)]">
              外傳《雨城》及後傳《未寄之海》等獨立條目待日後自正史庫同步擴充。
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="transition-surface mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-4 text-sm font-medium text-[var(--accent-gold)]"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>瀏覽全部公開條目</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredEntries.map((entry) => {
              const accent = getPillarCssColor(entry.category);
              return (
                <Link
                  key={entry.id}
                  href={`/entry/${entry.id}/`}
                  prefetch={false}
                  className="transition-surface group flex min-w-0 flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                >
                  <div className="flex items-start gap-3.5">
                    <MonogramCard
                      id={entry.id}
                      name={entry.name}
                      monogram={entry.monogram}
                      category={entry.category}
                      group={entry.group}
                      imagePath={entry.imagePath}
                      variant="card"
                      fit={entry.imageFit === 'contain' ? 'contain' : 'cover'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono-id text-xs text-[var(--fg-muted)]">{entry.id}</span>
                        <span className="text-xs font-medium" style={{ color: accent }}>
                          {entry.group}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold leading-snug text-[var(--fg-primary)] group-hover:text-[var(--accent-gold)]">
                        {entry.name}
                      </h3>
                      {(entry.codename || entry.englishName || entry.modelCode) && (
                        <p className="mt-0.5 truncate font-mono-id text-xs text-[var(--fg-muted)]">
                          {entry.codename ?? entry.modelCode ?? entry.englishName}
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-[0.95rem] leading-relaxed text-[var(--fg-secondary)]">
                    {entry.summary}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {entry.era.map((e) => (
                        <span
                          key={e}
                          className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--fg-secondary)]"
                        >
                          {e}
                        </span>
                      ))}
                      {entry.assetStatus === 'LEGACY' ? (
                        <span className="rounded border border-slate-500/40 bg-slate-500/10 px-2 py-0.5 text-xs font-medium text-[var(--fg-secondary)]">
                          LEGACY／非現行正史
                        </span>
                      ) : entry.artStatus ? (
                        <span className="rounded border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-gold)]">
                          {entry.artStatus.includes('候選預覽') ? '候選預覽' : '造型候選'}
                        </span>
                      ) : null}
                    </div>
                    {entry.status && (
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--fg-muted)]">
                        {shouldMaskStatus ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>狀態已隱藏</span>
                          </>
                        ) : (
                          <span>{entry.status}</span>
                        )}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <ArtifactGallery artifacts={artifacts} />
      <CoverGallery covers={covers} />
    </div>
  );
}
