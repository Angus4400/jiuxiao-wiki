'use client';

import { useEffect, useCallback } from 'react';
import { Sun, Moon } from 'lucide-react';

const STORAGE_KEY = 'color-scheme';

function getSystemScheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredScheme(): 'light' | 'dark' | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applyMetaScheme(scheme: 'light' | 'dark' | null): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', scheme ?? 'light dark');
  }
}

export function ThemeToggle() {
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        const val = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
        applyMetaScheme(val);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleToggle = useCallback(() => {
    const system = getSystemScheme();
    const stored = getStoredScheme();
    const rendered = stored ?? system;
    const target: 'light' | 'dark' = rendered === 'dark' ? 'light' : 'dark';

    if (target === system) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
      applyMetaScheme(null);
    } else {
      try {
        window.localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Ignore storage error
      }
      applyMetaScheme(target);
    }
  }, []);

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="theme-toggle transition-surface inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
      aria-label="切換深色玄墨或淺色宣紙主題"
      title="切換閱讀主題（玄墨星圖／宣紙古籍）"
    >
      <span className="icon-sun items-center justify-center" aria-hidden="true">
        <Sun className="h-4.5 w-4.5 text-[var(--accent-gold)]" strokeWidth={1.75} />
      </span>
      <span className="icon-moon items-center justify-center" aria-hidden="true">
        <Moon className="h-4.5 w-4.5 text-[var(--accent-gold)]" strokeWidth={1.75} />
      </span>
    </button>
  );
}
