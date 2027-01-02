import Link from 'next/link';
import { BookOpen, Compass, Film, Home, Library, ScrollText, Sparkles } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-20 text-center sm:px-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-display text-2xl font-bold text-[var(--accent-gold)]">
        404
      </div>
      <h1 className="mt-6 font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
        找不到此頁面
      </h1>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--fg-secondary)]">
        您造訪的網址可能已更動、輸入有誤，或該典籍尚未公開。請返回首頁或從以下入口繼續瀏覽《九霄劍錄》萬世百科全書。
      </p>

      <div className="mt-8 grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-3">
        <Link
          href="/"
          className="transition-surface flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-3 text-sm font-medium text-[var(--accent-gold)] hover:opacity-90"
        >
          <Home className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>首頁</span>
        </Link>
        <Link
          href="/prequel/"
          className="transition-surface flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <ScrollText className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>前傳區</span>
        </Link>
        <Link
          href="/main/"
          className="transition-surface flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <BookOpen className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>正傳區</span>
        </Link>
        <Link
          href="/sequel/"
          className="transition-surface flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--scifi-border)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--scifi-border-strong)]"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--scifi-accent)]" strokeWidth={1.75} aria-hidden="true" />
          <span>後傳區</span>
        </Link>
        <Link
          href="/codex/"
          className="transition-surface flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <Library className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>萬世圖鑑</span>
        </Link>
        <Link
          href="/scenes/"
          className="transition-surface flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <Film className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>場景畫廊</span>
        </Link>
      </div>

      <Link
        href="/graph/"
        className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] underline underline-offset-4 hover:text-[var(--accent-gold)]"
      >
        <Compass className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span>探索關係圖譜</span>
      </Link>
    </div>
  );
}
