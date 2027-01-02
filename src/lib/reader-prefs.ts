'use client';

export interface BookmarkItem {
  id: string;
  title: string;
  href: string;
  era?: string;
  kind: 'entry' | 'volume' | 'chapter' | 'scene';
  savedAt: string;
}

export interface LastReadRecord {
  title: string;
  href: string;
  era?: string;
  kind: 'entry' | 'volume' | 'chapter';
  updatedAt: string;
}

const BOOKMARKS_KEY = 'jiuxiao-local-bookmarks';
const LAST_READ_KEY = 'jiuxiao-last-read';
const MAX_BOOKMARKS = 60;

export function getBookmarks(): BookmarkItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isBookmarked(id: string): boolean {
  return getBookmarks().some((b) => b.id === id);
}

export function toggleBookmark(item: Omit<BookmarkItem, 'savedAt'>): BookmarkItem[] {
  const existing = getBookmarks();
  const found = existing.some((b) => b.id === item.id);
  const next = found
    ? existing.filter((b) => b.id !== item.id)
    : [{ ...item, savedAt: new Date().toISOString() }, ...existing].slice(0, MAX_BOOKMARKS);
  try {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('jiuxiao:reader-prefs-changed'));
  } catch {
    // ignore private browsing quota errors
  }
  return next;
}

export function clearBookmarks(): void {
  try {
    window.localStorage.removeItem(BOOKMARKS_KEY);
    window.dispatchEvent(new CustomEvent('jiuxiao:reader-prefs-changed'));
  } catch {
    // ignore
  }
}

export function getLastRead(): LastReadRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_READ_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.href === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function recordLastRead(rec: Omit<LastReadRecord, 'updatedAt'>): void {
  try {
    const payload: LastReadRecord = { ...rec, updatedAt: new Date().toISOString() };
    window.localStorage.setItem(LAST_READ_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('jiuxiao:reader-prefs-changed'));
  } catch {
    // ignore
  }
}

export function clearLastRead(): void {
  try {
    window.localStorage.removeItem(LAST_READ_KEY);
    window.dispatchEvent(new CustomEvent('jiuxiao:reader-prefs-changed'));
  } catch {
    // ignore
  }
}

export function clearAllReaderPrefs(): void {
  clearBookmarks();
  clearLastRead();
}
