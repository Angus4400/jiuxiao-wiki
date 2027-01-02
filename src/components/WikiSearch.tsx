'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, X, ArrowRight, EyeOff } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/asset-url';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';
import {
  getSearchKindLabel,
  searchAndRankItems,
  type SearchIndexItem,
  type SearchIndexManifest,
} from '@/lib/search-utils';

let cachedIndexPromise: Promise<SearchIndexItem[]> | null = null;

function loadSearchIndex(): Promise<SearchIndexItem[]> {
  if (!cachedIndexPromise) {
    const url = resolveAssetUrl('/data/search-index.json');
    cachedIndexPromise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SearchIndexManifest>;
      })
      .then((data) => data.items ?? [])
      .catch(() => {
        cachedIndexPromise = null;
        return [];
      });
  }
  return cachedIndexPromise;
}

interface WikiSearchProps {
  placeholder?: string;
  initialQuery?: string;
  onQueryChange?: (q: string) => void;
  className?: string;
}

export function WikiSearch({
  placeholder = '搜尋人物、代號（如 XT-001、DEEP-07）、卷冊、章節、場景…',
  initialQuery = '',
  onQueryChange,
  className = '',
}: WikiSearchProps) {
  const router = useRouter();
  const { level } = useSpoilerShield();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<SearchIndexItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [composing, setComposing] = useState(false);

  // Sync controlled clear / external updates
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const ensureLoaded = () => {
    if (items.length > 0 || loading) return;
    setLoading(true);
    loadSearchIndex().then((loaded) => {
      setItems(loaded);
      setLoading(false);
    });
  };

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const allMatches = useMemo(() => {
    if (!query.trim()) return [];
    return searchAndRankItems(items, { query, level });
  }, [items, query, level]);

  const suggestions = useMemo(() => allMatches.slice(0, 8), [allMatches]);

  const goFullResults = (q: string) => {
    const clean = q.trim();
    setOpen(false);
    if (clean) router.push(`/codex/?q=${encodeURIComponent(clean)}`);
    else router.push('/codex/');
  };

  const handleChange = (next: string) => {
    setQuery(next);
    setActiveIndex(-1);
    onQueryChange?.(next);
    if (next.trim()) {
      ensureLoaded();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (composing) return;
          if (activeIndex >= 0 && suggestions[activeIndex]) {
            setOpen(false);
            router.push(suggestions[activeIndex].href);
          } else {
            goFullResults(query);
          }
        }}
        className="relative flex items-center"
      >
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--fg-muted)]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => {
            ensureLoaded();
            if (query.trim()) setOpen(true);
          }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onKeyDown={(e) => {
            if (composing || e.nativeEvent.isComposing) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((i) => Math.max(i - 1, -1));
            } else if (e.key === 'Escape') {
              setOpen(false);
              setActiveIndex(-1);
            }
          }}
          placeholder={placeholder}
          role="combobox"
          aria-autocomplete="list"
          aria-label="搜尋全站百科條目、卷冊、章節與場景"
          aria-expanded={open && Boolean(query.trim())}
          aria-controls="wiki-search-suggestions"
          autoComplete="off"
          className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pr-20 pl-10 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30"
        />
        <div className="absolute right-1.5 flex items-center gap-1">
          {query && (
            <button
              type="button"
              onClick={() => {
                handleChange('');
                inputRef.current?.focus();
              }}
              aria-label="清除搜尋文字"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          <button
            type="submit"
            className="inline-flex min-h-9 items-center rounded-lg bg-[var(--accent-gold-soft)] px-3 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
          >
            搜尋
          </button>
        </div>
      </form>

      {/* Dropdown Suggestions (max 8 + Full Results link) */}
      {open && query.trim() && (
        <div
          id="wiki-search-suggestions"
          className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
        >
          <div aria-live="polite" className="border-b border-[var(--border-subtle)] px-3.5 py-2 text-[0.7rem] text-[var(--fg-muted)]">
            {loading ? '正在載入全站索引…' : `找到 ${allMatches.length} 筆公開結果（依目前劇透設定篩選）`}
          </div>

          {!loading && suggestions.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[var(--fg-secondary)]">
              <p>找不到符合「{query}」的內容。</p>
              <p className="mt-1 text-[var(--fg-muted)]">若搜尋後期人物或章節，請檢查右上角劇透防護級別。</p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {suggestions.map((item, idx) => {
                const locked = isTierLockedForLevel(level, item.spoilerTier);
                const active = idx === activeIndex;
                return (
                  <li key={`${item.kind}-${item.id}`}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'bg-[var(--accent-gold-soft)]'
                          : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[0.65rem] font-medium text-[var(--accent-gold)]">
                            {getSearchKindLabel(item.kind)}
                          </span>
                          <span className="truncate text-sm font-medium text-[var(--fg-primary)]">
                            {locked && item.kind !== 'entry' && item.kind !== 'volume' ? '（劇情遮蔽項目）' : item.title}
                          </span>
                          {locked && (
                            <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--fg-muted)]" strokeWidth={1.75} aria-label="依劇透設定遮蔽" />
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--fg-secondary)]">
                          {locked ? `代號：${item.id}` : item.subtitle}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {allMatches.length > 0 && (
            <button
              type="button"
              onClick={() => goFullResults(query)}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
            >
              <span>查看全部 {allMatches.length} 筆結果（萬世圖鑑）</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
