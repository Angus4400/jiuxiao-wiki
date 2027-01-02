import Link from 'next/link';

export function SiteFooter({ totalEntries, generatedAt }: { totalEntries: number; generatedAt: string }) {
  const dateLabel = generatedAt.slice(0, 10);
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-8 text-sm text-[var(--fg-secondary)] lg:flex-row lg:items-center lg:justify-between lg:px-6">
        <div className="space-y-1.5">
          <p className="font-display font-bold text-[var(--fg-primary)]">
            《九霄劍錄》萬世百科全書 · When Heaven Falls Silent
          </p>
          <p className="max-w-2xl text-xs leading-relaxed text-[var(--fg-muted)]">
            正史典籍唯讀收錄：前傳（卷零《雨城》至卷十《無名之雨》）、正傳（卷一至卷九）、後傳卷一《未寄之海》（Undelivered）與卷二《無鎖極北》（Unchained North）。已排除任何作者私有備註與未定案草稿。
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 text-xs lg:items-end">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              首頁
            </Link>
            <Link href="/prequel/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              前傳區
            </Link>
            <Link href="/main/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              正傳區
            </Link>
            <Link href="/sequel/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--scifi-accent)] hover:underline">
              後傳區
            </Link>
            <Link href="/codex/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              萬世圖鑑
            </Link>
            <Link href="/scenes/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              場景畫廊
            </Link>
            <Link href="/graph/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              關係圖譜
            </Link>
            <Link href="/timeline/" className="min-h-8 inline-flex items-center text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline">
              正史年表
            </Link>
          </div>
          <span className="tabular-nums text-[var(--fg-muted)]">
            已收錄 {totalEntries} 筆公開條目（索引日期 {dateLabel}）
          </span>
        </div>
      </div>
    </footer>
  );
}
