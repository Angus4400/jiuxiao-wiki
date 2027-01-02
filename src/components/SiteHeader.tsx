'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  X,
  Home,
  BookOpen,
  ScrollText,
  Sparkles,
  Library,
  Film,
  Network,
  Search,
  ShieldCheck,
  ShieldAlert,
  Shield,
  Eye,
  ChevronDown,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { SPOILER_OPTIONS, useSpoilerShield } from './SpoilerProvider';
import type { SpoilerLevel } from '@/lib/wiki-types';

const NAV_ITEMS = [
  { href: '/', label: '首頁', icon: Home, match: (p: string) => p === '/' || p === '' },
  { href: '/prequel/', label: '前傳區', icon: ScrollText, match: (p: string) => p.startsWith('/prequel') },
  { href: '/main/', label: '正傳區', icon: BookOpen, match: (p: string) => p.startsWith('/main') },
  { href: '/sequel/', label: '後傳區', icon: Sparkles, match: (p: string) => p.startsWith('/sequel'), isScifi: true },
  { href: '/codex/', label: '萬世圖鑑', icon: Library, match: (p: string) => p.startsWith('/codex') || p.startsWith('/entry') },
  { href: '/scenes/', label: '場景畫廊', icon: Film, match: (p: string) => p.startsWith('/scenes') },
  { href: '/graph/', label: '關係圖譜', icon: Network, match: (p: string) => p.startsWith('/graph') },
];

function SpoilerIcon({ value, className }: { value: SpoilerLevel; className?: string }) {
  if (value === 'spoiler-free') return <ShieldCheck className={className} strokeWidth={1.75} aria-hidden="true" />;
  if (value === 'prequel-read') return <ShieldAlert className={className} strokeWidth={1.75} aria-hidden="true" />;
  if (value === 'main-read') return <Shield className={className} strokeWidth={1.75} aria-hidden="true" />;
  return <Eye className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function SiteHeader({ authorMode = false }: { authorMode?: boolean }) {
  const pathname = usePathname() || '/';
  const { level, setLevel } = useSpoilerShield();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [spoilerMenuOpen, setSpoilerMenuOpen] = useState(false);
  const spoilerRef = useRef<HTMLDivElement>(null);

  const currentSpoiler = SPOILER_OPTIONS.find((o) => o.value === level) ?? SPOILER_OPTIONS[0];

  useEffect(() => {
    setMobileMenuOpen(false);
    setSpoilerMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!spoilerMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (spoilerRef.current && !spoilerRef.current.contains(e.target as Node)) {
        setSpoilerMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSpoilerMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [spoilerMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Brand */}
        <Link
          href="/"
          className="flex min-h-11 min-w-0 shrink-0 items-center gap-2 rounded-md pr-1 text-[var(--fg-primary)] transition-surface hover:opacity-90"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-display text-base font-bold text-[var(--accent-gold)]"
            aria-hidden="true"
          >
            霄
          </span>
          <div className="min-w-0">
            <div className="whitespace-nowrap font-display text-sm font-bold leading-tight sm:text-base">
              《九霄劍錄》
            </div>
            <div className="hidden truncate text-[0.68rem] leading-tight text-[var(--fg-secondary)] sm:block">
              萬世百科全書
            </div>
          </div>
          {authorMode && (
            <span className="ml-1 hidden shrink-0 rounded border border-[var(--private-crimson)] bg-[var(--private-bg)] px-1.5 py-0.5 text-[0.68rem] font-medium text-[var(--private-crimson)] xl:inline-block">
              本地預覽
            </span>
          )}
        </Link>

        {/* Desktop Equal 7-Item Nav */}
        <nav aria-label="主導覽列" className="hidden items-center gap-0.5 lg:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`transition-surface inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-sm font-medium whitespace-nowrap xl:px-3 ${
                  active
                    ? item.isScifi
                      ? 'bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                      : 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                    : item.isScifi
                      ? 'text-[var(--fg-secondary)] hover:bg-[var(--scifi-accent-soft)] hover:text-[var(--scifi-accent)]'
                      : 'text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Quick Global Search Link */}
          <Link
            href="/codex/"
            aria-label="前往萬世圖鑑全站搜尋"
            title="全站搜尋"
            className="transition-surface inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
          >
            <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>

          {/* Desktop 4-Level Spoiler Shield Dropdown */}
          <div ref={spoilerRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setSpoilerMenuOpen((o) => !o)}
              aria-expanded={spoilerMenuOpen}
              aria-haspopup="menu"
              aria-label={`閱讀進度與劇透防護：目前為${currentSpoiler.label}`}
              className="transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium whitespace-nowrap text-[var(--fg-primary)] hover:border-[var(--border-strong)] hover:text-[var(--accent-gold)]"
            >
              <SpoilerIcon value={level} className="h-4 w-4 text-[var(--accent-gold)]" />
              <span>{currentSpoiler.shortLabel}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${spoilerMenuOpen ? 'rotate-180' : ''}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            {spoilerMenuOpen && (
              <div
                role="menu"
                aria-label="劇透分級設定"
                className="absolute top-full right-0 z-50 mt-2 w-72 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 shadow-2xl"
              >
                <p className="px-2.5 pt-1 pb-2 text-xs font-medium text-[var(--fg-secondary)]">
                  閱讀進度（僅本機生效，預設無劇透）
                </p>
                <div className="space-y-1">
                  {SPOILER_OPTIONS.map((opt) => {
                    const active = level === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setLevel(opt.value);
                          setSpoilerMenuOpen(false);
                        }}
                        className={`transition-surface flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left ${
                          active
                            ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] ring-1 ring-[var(--border-strong)]'
                            : 'text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <SpoilerIcon value={opt.value} className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-xs font-bold">{opt.label}</span>
                          <span className="mt-0.5 block text-[0.7rem] leading-snug text-[var(--fg-secondary)]">
                            {opt.hint}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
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

      {/* Mobile Drawer — Identical 7-item nav order + 4-level Spoiler Shield */}
      {mobileMenuOpen && (
        <div
          id="mobile-header-panel"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-3 pb-5 lg:hidden"
        >
          <nav aria-label="手機主導覽" className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`transition-surface flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium ${
                    active
                      ? item.isScifi
                        ? 'bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                        : 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                      : 'text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
            <p className="mb-2 text-xs font-medium text-[var(--fg-secondary)]">
              全站防劇透閱讀進度（僅儲存於本機裝置）
            </p>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="手機劇透分級開關">
              {SPOILER_OPTIONS.map((opt) => {
                const active = level === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLevel(opt.value)}
                    className={`transition-surface flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium ${
                      active
                        ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                    }`}
                  >
                    <SpoilerIcon value={opt.value} className="h-3.5 w-3.5 shrink-0" />
                    <span>{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">{currentSpoiler.hint}</p>
          </div>
        </div>
      )}
    </header>
  );
}
