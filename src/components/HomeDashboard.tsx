'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Network, EyeOff, BookMarked } from 'lucide-react';
import type { BookCover, EraCount, PillarMeta, TagCount, WikiCategoryKey, WikiEntry } from '@/lib/wiki-types';
import { WikiSearch } from './WikiSearch';
import { MonogramCard } from './MonogramCard';
import { PillarIcon, getPillarCssColor } from './PillarIcon';
import { useSpoilerShield } from './SpoilerProvider';
import { CoverGallery } from './CoverGallery';

interface HomeDashboardProps {
  totalEntries: number;
  pillars: PillarMeta[];
  eras: EraCount[];
  tags: TagCount[];
  covers: BookCover[];
  entries: WikiEntry[];
}

export function HomeDashboard({ totalEntries, pillars, eras, tags, covers, entries }: HomeDashboardProps) {
  const { shouldMaskStatus } = useSpoilerShield();
  const [selectedCategory, setSelectedCategory] = useState<WikiCategoryKey | 'all'>('all');
  const [selectedEra, setSelectedEra] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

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

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (selectedEra !== 'all' && !entry.era.includes(selectedEra)) return false;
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
  };

  const extraPillars = pillars.filter((p) => !p.isCorePillar);
  const corePillars = pillars.filter((p) => p.isCorePillar);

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
            收錄正傳、前傳、外傳《雨城》與後傳《未寄之海》公開正史檔案，檢索人物傳略、神獸形態與太玄星圖脈絡。
          </p>

          <div className="mx-auto mt-6 max-w-2xl">
            <WikiSearch entries={searchEntries} onQueryChange={setSearchQuery} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
            <Link
              href="/graph/"
              className="transition-surface inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
            >
              <Network className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>探索互動關聯圖譜</span>
            </Link>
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
              onClick={() => setSelectedCategory('all')}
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
                onClick={() => setSelectedCategory(active ? 'all' : pillar.key)}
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
                  onClick={() => setSelectedCategory(active ? 'all' : pillar.key)}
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

      {/* Era & Tag Filter Pills */}
      <section aria-label="時期與標籤篩選" className="space-y-4 border-y border-[var(--border-subtle)] py-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-[var(--fg-secondary)]">紀元時期</span>
          <button
            type="button"
            onClick={() => setSelectedEra('all')}
            aria-pressed={selectedEra === 'all'}
            className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium ${
              selectedEra === 'all'
                ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
            }`}
          >
            <span>全部時期</span>
            <span className="tabular-nums text-xs">{totalEntries}</span>
          </button>
          {eras.map((item) => {
            const active = selectedEra === item.era;
            const empty = item.count === 0;
            return (
              <button
                key={item.era}
                type="button"
                onClick={() => setSelectedEra(active ? 'all' : item.era)}
                aria-pressed={active}
                className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : empty
                      ? 'border-[var(--border-subtle)] bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg-secondary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <span>{item.era}</span>
                <span className="tabular-nums text-xs">{item.count}</span>
              </button>
            );
          })}
        </div>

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
      <section aria-labelledby="entries-heading" className="pt-8">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="entries-heading" className="font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
            典籍索引
          </h2>
          <p className="tabular-nums text-sm text-[var(--fg-secondary)]">
            顯示 {filteredEntries.length} ／ {totalEntries} 筆條目
          </p>
        </div>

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

      <CoverGallery covers={covers} />
    </div>
  );
}
