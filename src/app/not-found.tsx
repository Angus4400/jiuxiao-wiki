import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] font-display text-3xl font-bold text-[var(--accent-gold)]">
        缺
      </div>
      <h1 className="mt-6 font-display text-2xl font-bold text-[var(--fg-primary)]">
        此條目尚未收錄
      </h1>
      <p className="mt-3 text-base leading-relaxed text-[var(--fg-secondary)]">
        您欲查閱的條目目前不在公開正史知識庫中，或仍屬於待補建檔項目。
      </p>
      <Link
        href="/"
        className="transition-surface mt-8 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-5 text-sm font-medium text-[var(--accent-gold)] hover:opacity-90"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>返回萬世藏經閣</span>
      </Link>
    </div>
  );
}
