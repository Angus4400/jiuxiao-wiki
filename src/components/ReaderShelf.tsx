'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Clock, Trash2, ChevronDown, ArrowRight } from 'lucide-react';
import {
  clearAllReaderPrefs,
  getBookmarks,
  getLastRead,
  type BookmarkItem,
  type LastReadRecord,
} from '@/lib/reader-prefs';

export function ReaderShelf() {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [lastRead, setLastRead] = useState<LastReadRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => {
      setBookmarks(getBookmarks());
      setLastRead(getLastRead());
    };
    sync();
    setHydrated(true);
    window.addEventListener('jiuxiao:reader-prefs-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('jiuxiao:reader-prefs-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (!hydrated || (!lastRead && bookmarks.length === 0)) {
    return null;
  }

  return (
    <details className="wiki-accordion rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
      <summary className="flex min-h-10 items-center justify-between gap-2 text-sm font-medium text-[var(--fg-primary)]">
        <span className="inline-flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>我的閱覽書籤（僅儲存於本機裝置）</span>
          <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-id text-[0.7rem] text-[var(--fg-secondary)]">
            {bookmarks.length}
          </span>
        </span>
        <ChevronDown className="accordion-chevron h-4 w-4 shrink-0 text-[var(--fg-secondary)]" strokeWidth={1.75} aria-hidden="true" />
      </summary>

      <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3">
        {lastRead && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[var(--fg-secondary)]">上次閱讀：</span>
              <Link href={lastRead.href} className="truncate font-medium text-[var(--fg-primary)] hover:text-[var(--accent-gold)] hover:underline underline-offset-4">
                {lastRead.title}
              </Link>
            </div>
            <Link href={lastRead.href} className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-[var(--accent-gold)]">
              <span>繼續</span>
              <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        )}

        {bookmarks.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {bookmarks.slice(0, 12).map((b) => (
              <Link
                key={b.id}
                href={b.href}
                className="transition-surface inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
              >
                <span className="font-mono-id text-[0.65rem] text-[var(--fg-muted)]">{b.kind === 'chapter' ? '章' : b.kind === 'volume' ? '卷' : '錄'}</span>
                <span>{b.title}</span>
              </Link>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => clearAllReaderPrefs()}
            className="inline-flex min-h-9 items-center gap-1 text-xs text-[var(--fg-muted)] hover:text-[var(--private-crimson)]"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>清除本機收藏與紀錄</span>
          </button>
        </div>
      </div>
    </details>
  );
}
