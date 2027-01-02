'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, EyeOff, RotateCcw, Search } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/asset-url';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';
import {
  getSearchKindLabel,
  searchAndRankItems,
  type SearchIndexItem,
  type SearchIndexManifest,
} from '@/lib/search-utils';

const KIND_TABS = [
  { key: 'all', label: '全部' },
  { key: 'entry', label: '典籍條目' },
  { key: 'volume', label: '卷冊' },
  { key: 'chapter', label: '章節' },
  { key: 'scene', label: '場景' },
  { key: 'artifact', label: '圖鑑' },
];

const ERA_TABS = [
  { key: 'all', label: '全部時代' },
  { key: '前傳', label: '前傳' },
  { key: '正傳', label: '正傳' },
  { key: '後傳', label: '後傳' },
];

export function CodexSearchClient() {
  const { level } = useSpoilerShield();
  const [items, setItems] = useState<SearchIndexItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [eraFilter, setEraFilter] = useState('all');
  const [volumeFilter, setVolumeFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [visibleCount, setVisibleCount] = useState(40);

  // Load search index on mount
  useEffect(() => {
    const url = resolveAssetUrl('/data/search-index.json');
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SearchIndexManifest>;
      })
      .then((data) => {
        setItems(data.items ?? []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : '無法載入搜尋索引');
        setLoading(false);
      });
  }, []);

  // Sync URL query params on mount & popstate
  useEffect(() => {
    const syncFromUrl = () => {
      const p = new URLSearchParams(window.location.search);
      setQuery(p.get('q') ?? '');
      setKindFilter(p.get('category') ?? 'all');
      setEraFilter(p.get('era') ?? 'all');
      setVolumeFilter(p.get('volume') ?? 'all');
      setTagFilter(p.get('tag') ?? '');
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const pushParams = (next: { q?: string; category?: string; era?: string; volume?: string; tag?: string }) => {
    const url = new URL(window.location.href);
    const setOrDel = (k: string, v: string | undefined, defVal = 'all') => {
      if (!v || v === defVal) url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    };
    setOrDel('q', next.q ?? query, '');
    setOrDel('category', next.category ?? kindFilter);
    setOrDel('era', next.era ?? eraFilter);
    setOrDel('volume', next.volume ?? volumeFilter);
    setOrDel('tag', next.tag ?? tagFilter, '');
    const qs = url.searchParams.toString();
    window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}`);
  };

  const results = useMemo(() => {
    return searchAndRankItems(items, {
      query,
      level,
      era: eraFilter,
      category: kindFilter,
      volumeId: volumeFilter,
      tag: tagFilter || undefined,
    });
  }, [items, query, level, eraFilter, kindFilter, volumeFilter, tagFilter]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    kindFilter !== 'all' ||
    eraFilter !== 'all' ||
    volumeFilter !== 'all' ||
    Boolean(tagFilter);

  const clearAll = () => {
    setQuery('');
    setKindFilter('all');
    setEraFilter('all');
    setVolumeFilter('all');
    setTagFilter('');
    setVisibleCount(40);
    pushParams({ q: '', category: 'all', era: 'all', volume: 'all', tag: '' });
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <h1 className="font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
          萬世圖鑑｜統一全站搜尋
        </h1>
        <p className="max-w-3xl text-sm text-[var(--fg-secondary)]">
          一次檢索人物、神獸、ASI、機關生命、勢力、地點、神兵、22 冊卷名、534 章正史章名與已核准場景。支援全半形與連字號正規化（如 <span className="font-mono-id">DEEP-07</span> / <span className="font-mono-id">deep07</span>、<span className="font-mono-id">XT-001</span>）。搜尋結果嚴格遵守右上角劇透防護級別。
        </p>
      </header>

      {/* Search Form */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              const v = e.target.value;
              setQuery(v);
              setVisibleCount(40);
              pushParams({ q: v });
            }}
            placeholder="輸入關鍵字、代號、別名、卷名或章名…"
            aria-label="全站統一搜尋關鍵字"
            className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="資料類型篩選">
            {KIND_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={kindFilter === t.key}
                onClick={() => {
                  setKindFilter(t.key);
                  setVisibleCount(40);
                  pushParams({ category: t.key });
                }}
                className={`transition-surface inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium ${
                  kindFilter === t.key
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="時代篩選">
            {ERA_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={eraFilter === t.key}
                onClick={() => {
                  setEraFilter(t.key);
                  setVisibleCount(40);
                  pushParams({ era: t.key });
                }}
                className={`transition-surface inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium ${
                  eraFilter === t.key
                    ? t.key === '後傳'
                      ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <div aria-live="polite" className="text-[var(--fg-secondary)]">
            {loading
              ? '正在載入全站索引…'
              : error
                ? `載入失敗：${error}`
                : `共找到 ${results.length} 筆結果（依目前劇透級別篩選）`}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 font-medium text-[var(--accent-gold)] hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>清除全部</span>
            </button>
          )}
        </div>
      </div>

      {/* Results List */}
      {!loading && !error && results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-12 text-center">
          <p className="font-display text-base font-bold text-[var(--fg-primary)]">找不到相符項目</p>
          <p className="mt-2 text-xs text-[var(--fg-secondary)]">
            建議改用較短關鍵字、標準 ID（如 <span className="font-mono-id">CHAR_091</span>、<span className="font-mono-id">LOC_037</span>），或於右上角確認閱讀進度開關。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {results.slice(0, visibleCount).map((item) => {
            const locked = isTierLockedForLevel(level, item.spoilerTier);
            return (
              <Link
                key={`${item.kind}-${item.id}`}
                href={item.href}
                className="transition-surface flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[0.65rem] font-medium text-[var(--accent-gold)]">
                      {getSearchKindLabel(item.kind)}
                    </span>
                    <span className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">{item.id}</span>
                    {item.era.slice(0, 2).map((er) => (
                      <span key={er} className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[0.65rem] text-[var(--fg-secondary)]">
                        {er}
                      </span>
                    ))}
                    {locked && (
                      <span className="inline-flex items-center gap-1 text-[0.65rem] text-[var(--fg-muted)]">
                        <EyeOff className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>已遮蔽</span>
                      </span>
                    )}
                  </div>
                  <h2 className="truncate font-display text-sm font-bold text-[var(--fg-primary)] sm:text-base">
                    {locked && item.kind !== 'entry' && item.kind !== 'volume' ? '（劇情遮蔽項目）' : item.title}
                  </h2>
                  <p className="truncate text-xs text-[var(--fg-secondary)]">
                    {locked && item.kind !== 'entry' ? '請於右上角切換閱讀進度後檢視詳情' : item.subtitle}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      )}

      {results.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 40)}
            className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 text-sm font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
          >
            載入更多結果（剩餘 {results.length - visibleCount} 筆）
          </button>
        </div>
      )}
    </div>
  );
}
