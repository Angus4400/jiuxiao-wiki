'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Network, BookOpen, ShieldCheck, ShieldAlert, Eye } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { SPOILER_OPTIONS, useSpoilerShield } from './SpoilerProvider';
import type { SpoilerLevel } from '@/lib/wiki-types';

function SpoilerIcon({ value, className }: { value: SpoilerLevel; className?: string }) {
  if (value === 'spoiler-free') return <ShieldCheck className={className} strokeWidth={1.75} aria-hidden="true" />;
  if (value === 'prequel-read') return <ShieldAlert className={className} strokeWidth={1.75} aria-hidden="true" />;
  return <Eye className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function SiteHeader({ authorMode = false }: { authorMode?: boolean }) {
  const pathname = usePathname();
  const { level, setLevel } = useSpoilerShield();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHome = pathname === '/' || pathname === '';
  const isGraph = pathname.startsWith('/graph');

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md pr-2 text-[var(--fg-primary)] transition-surface hover:opacity-90"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-display text-base font-bold text-[var(--accent-gold)]"
            aria-hidden="true"
          >
            霄
          </span>
          <div className="min-w-0">
            <div className="truncate font-display text-base font-bold leading-tight sm:text-lg">
              《九霄劍錄》
            </div>
            <div className="truncate text-xs leading-tight text-[var(--fg-secondary)]">
              萬世百科全書
            </div>
          </div>
          {authorMode && (
            <span
              className="ml-1 hidden shrink-0 rounded border border-[var(--private-crimson)] bg-[var(--private-bg)] px-2 py-0.5 text-xs font-medium text-[var(--private-crimson)] sm:inline-block"
              title="本地環境已啟用 NEXT_PUBLIC_AUTHOR_MODE=true"
            >
              作者私密模式
            </span>
          )}
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="主導覽列" className="hidden items-center gap-1 md:flex">
          <Link
            href="/"
            className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium ${
              isHome
                ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                : 'text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
            }`}
            aria-current={isHome ? 'page' : undefined}
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>藏經總覽</span>
          </Link>
          <Link
            href="/graph/"
            className={`transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium ${
              isGraph
                ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                : 'text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
            }`}
            aria-current={isGraph ? 'page' : undefined}
          >
            <Network className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>互動圖譜</span>
          </Link>
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {/* Desktop Spoiler Shield Segmented Control */}
          <div
            role="group"
            aria-label="劇透分級開關"
            className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 lg:flex"
          >
            {SPOILER_OPTIONS.map((opt) => {
              const active = level === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLevel(opt.value)}
                  title={opt.hint}
                  aria-pressed={active}
                  className={`transition-surface inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] ring-1 ring-[var(--border-strong)]'
                      : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  <SpoilerIcon value={opt.value} className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <ThemeToggle />

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="transition-surface inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)] lg:hidden"
            aria-label={mobileMenuOpen ? '關閉導覽與劇透設定' : '開啟導覽與劇透設定'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-header-panel"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Collapsible Panel */}
      {mobileMenuOpen && (
        <div
          id="mobile-header-panel"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-4">
            <nav aria-label="行動版主導覽" className="grid grid-cols-2 gap-2 md:hidden">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium ${
                  isHome
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] text-[var(--fg-primary)]'
                }`}
              >
                <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>藏經總覽</span>
              </Link>
              <Link
                href="/graph/"
                onClick={() => setMobileMenuOpen(false)}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium ${
                  isGraph
                    ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-subtle)] text-[var(--fg-primary)]'
                }`}
              >
                <Network className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>互動圖譜</span>
              </Link>
            </nav>

            <div>
              <p className="mb-2 text-xs font-medium text-[var(--fg-secondary)]">
                劇透分級開關（儲存於本機瀏覽器）
              </p>
              <div role="group" aria-label="行動版劇透分級" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SPOILER_OPTIONS.map((opt) => {
                  const active = level === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLevel(opt.value)}
                      aria-pressed={active}
                      className={`transition-surface flex min-h-11 items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
                        active
                          ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-primary)]'
                      }`}
                    >
                      <SpoilerIcon value={opt.value} className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="min-w-0">
                        <span className="block font-medium leading-snug">{opt.label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-[var(--fg-secondary)]">
                          {opt.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
