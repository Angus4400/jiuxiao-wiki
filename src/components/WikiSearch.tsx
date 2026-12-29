'use client';

import { useMemo, useState, useRef, useEffect, useId, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import Fuse from 'fuse.js';
import { Search, X } from 'lucide-react';
import type { WikiEntry } from '@/lib/wiki-types';
import { PillarIcon, getPillarCssColor } from './PillarIcon';

interface SearchEntryLite {
  id: string;
  name: string;
  aliases: string[];
  codename?: string;
  englishName?: string;
  personaChineseName?: string;
  category: WikiEntry['category'];
  group: string;
  faction?: string;
  tags: string[];
  attributes: string[];
  era: string[];
  summary: string;
  plainText: string;
}

interface WikiSearchProps {
  entries: SearchEntryLite[];
  placeholder?: string;
  onQueryChange?: (q: string) => void;
  compact?: boolean;
}

export function WikiSearch({
  entries,
  placeholder = '搜尋角色、神獸、ASI、機關生命、別稱或關鍵詞…',
  onQueryChange,
  compact = false,
}: WikiSearchProps) {
  const router = useRouter();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const fuse = useMemo(() => {
    return new Fuse(entries, {
      includeScore: true,
      includeMatches: true,
      threshold: 0.35,
      ignoreLocation: true,
      minMatchCharLength: 1,
      keys: [
        { name: 'name', weight: 3.0 },
        { name: 'aliases', weight: 2.2 },
        { name: 'id', weight: 2.0 },
        { name: 'codename', weight: 1.8 },
        { name: 'englishName', weight: 1.6 },
        { name: 'personaChineseName', weight: 1.8 },
        { name: 'tags', weight: 1.5 },
        { name: 'attributes', weight: 1.3 },
        { name: 'faction', weight: 1.3 },
        { name: 'summary', weight: 1.2 },
        { name: 'plainText', weight: 0.7 },
      ],
    });
  }, [entries]);

  const results = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const fuseHits = fuse.search(trimmed, { limit: 8 });
    if (fuseHits.length > 0) {
      return fuseHits.map((hit) => hit.item);
    }
    // Strict substring fallback for Traditional Chinese phrases
    const lower = trimmed.toLowerCase();
    return entries
      .filter((e) => {
        const hay = [
          e.id,
          e.name,
          ...e.aliases,
          e.codename ?? '',
          e.englishName ?? '',
          e.personaChineseName ?? '',
          e.faction ?? '',
          ...e.tags,
          ...e.attributes,
          e.summary,
          e.plainText,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(lower);
      })
      .slice(0, 8);
  }, [fuse, query, entries]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleChange = (val: string) => {
    setQuery(val);
    setOpen(val.trim().length > 0);
    setActiveIndex(-1);
    onQueryChange?.(val);
  };

  const navigateTo = (id: string) => {
    setOpen(false);
    router.push(`/entry/${id}/`);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && e.key === 'ArrowDown' && results.length > 0) {
      setOpen(true);
      setActiveIndex(0);
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      navigateTo(results[activeIndex].id);
    }
  };

  const showDropdown = open && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative w-full">
      <label htmlFor={`${listboxId}-input`} className="sr-only">
        搜尋《九霄劍錄》萬世百科全書條目
      </label>
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-4 h-5 w-5 text-[var(--accent-gold)]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={`${listboxId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            showDropdown && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
          }
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => {
            if (query.trim().length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`transition-surface w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pr-12 pl-12 text-base text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent-gold)] focus:outline-none ${
            compact ? 'min-h-11 py-2.5' : 'min-h-13 py-3.5 shadow-sm'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              handleChange('');
              inputRef.current?.focus();
            }}
            className="absolute right-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
            aria-label="清除搜尋字詞"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="搜尋結果清單"
          className="absolute top-full right-0 left-0 z-30 mt-2 max-h-[min(65dvh,440px)] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-2xl"
        >
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-[var(--fg-secondary)]">
              找不到符合「<span className="font-medium text-[var(--fg-primary)]">{query}</span>」的公開正史條目。
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIndex;
              const accent = getPillarCssColor(item.category);
              return (
                <button
                  key={item.id}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  type="button"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => navigateTo(item.id)}
                  className={`transition-surface flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left ${
                    active ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    style={{ color: accent }}
                  >
                    <PillarIcon category={item.category} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-[var(--fg-primary)]">
                        {item.name}
                      </span>
                      <span className="font-mono-id text-xs text-[var(--fg-muted)]">{item.id}</span>
                      <span className="text-xs" style={{ color: accent }}>
                        {item.group}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-sm text-[var(--fg-secondary)]">
                      {item.summary}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
