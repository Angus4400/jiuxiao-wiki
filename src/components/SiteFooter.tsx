import Link from 'next/link';

export function SiteFooter({ totalEntries, generatedAt }: { totalEntries: number; generatedAt: string }) {
  const dateLabel = generatedAt.slice(0, 10);
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-8 text-sm text-[var(--fg-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-display font-bold text-[var(--fg-primary)]">
            《九霄劍錄》萬世百科全書
          </p>
          <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
            正史典籍唯讀收錄範圍：正傳《九霄劍錄》、前傳、外傳《雨城》、後傳《未寄之海》（Undelivered）與《無鎖極北》（Unchained North）。已自動排除作者私密備註及未定案草稿。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="tabular-nums text-[var(--fg-muted)]">
            已收錄 {totalEntries} 筆公開條目（索引日期 {dateLabel}）
          </span>
          <Link href="/" className="text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
            藏經總覽
          </Link>
          <Link href="/scenes/" className="text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
            場景畫廊
          </Link>
          <Link href="/sequel/" className="text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--scifi-accent)] hover:underline">
            後傳專區
          </Link>
          <Link href="/graph/" className="text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
            互動圖譜
          </Link>
        </div>
      </div>
    </footer>
  );
}
