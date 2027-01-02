'use client';

import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { isBookmarked, recordLastRead, toggleBookmark, type BookmarkItem } from '@/lib/reader-prefs';

interface BookmarkButtonProps {
  id: string;
  title: string;
  href: string;
  kind: BookmarkItem['kind'];
  era?: string;
  trackLastRead?: boolean;
  className?: string;
}

export function BookmarkButton({
  id,
  title,
  href,
  kind,
  era,
  trackLastRead = false,
  className = '',
}: BookmarkButtonProps) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(isBookmarked(id));
    if (trackLastRead && kind !== 'scene') {
      recordLastRead({ title, href, era, kind });
    }
    const sync = () => setSaved(isBookmarked(id));
    window.addEventListener('jiuxiao:reader-prefs-changed', sync);
    return () => window.removeEventListener('jiuxiao:reader-prefs-changed', sync);
  }, [id, title, href, era, kind, trackLastRead]);

  return (
    <button
      type="button"
      onClick={() => {
        const next = toggleBookmark({ id, title, href, kind, era });
        setSaved(next.some((b) => b.id === id));
      }}
      aria-pressed={saved}
      className={`transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
        saved
          ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]'
      } ${className}`}
    >
      {saved ? (
        <BookmarkCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Bookmark className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{saved ? '已收藏於本機' : '本機收藏'}</span>
    </button>
  );
}
