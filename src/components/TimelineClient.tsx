'use client';

import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import type { BookEdition } from '@/lib/wiki-types';
import type { EntryCardDTO } from '@/lib/wiki-dto';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';

interface TimelineClientProps {
  chronicleEntries: EntryCardDTO[];
  editions: BookEdition[];
}

export function TimelineClient({ chronicleEntries, editions }: TimelineClientProps) {
  const { level } = useSpoilerShield();

  const grouped = [
    {
      key: 'prequel' as const,
      label: '前傳書系（卷零–卷十）',
      note: '精確紀年未於全卷逐一標註者統一列為年代未明（UNKNOWN），不臆造年份。',
      items: editions.filter((e) => e.series === 'prequel'),
    },
    {
      key: 'main' as const,
      label: '正傳書系（卷一–卷九）',
      note: '依最終定稿卷序排列。',
      items: editions.filter((e) => e.series === 'main'),
    },
    {
      key: 'sequel' as const,
      label: '後傳書系（卷一–卷二）',
      note: '卷三《平行白晝》創作中，不列劇情節點。',
      items: editions.filter((e) => e.series === 'sequel'),
    },
  ];

  return (
    <div className="mx-auto max-w-[1100px] space-y-10 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-gold)]">
          <Clock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>VERIFIED CANON TIMELINE</span>
        </p>
        <h1 className="font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
          正史年表與三部曲時序
        </h1>
        <p className="max-w-2xl text-sm text-[var(--fg-secondary)]">
          僅收錄已核實之紀元典籍與正式卷冊順序；凡原典未載明確紀年者，誠實標示為 <span className="font-mono-id">年代未明（UNKNOWN）</span>。
        </p>
      </header>

      {/* Era Entries */}
      <section aria-label="已核實紀元典籍" className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[var(--fg-primary)]">
          紀元總覽（{chronicleEntries.length} 筆）
        </h2>
        <ol className="relative space-y-4 border-l-2 border-[var(--border-strong)] pl-5">
          {chronicleEntries.map((entry) => {
            const locked = isTierLockedForLevel(level, entry.spoilerTier);
            return (
              <li key={entry.id} className="relative">
                <span
                  className="absolute top-2 -left-[27px] h-3 w-3 rounded-full border-2 border-[var(--accent-gold)] bg-[var(--bg-canvas)]"
                  aria-hidden="true"
                />
                <Link
                  href={`/entry/${entry.id}/`}
                  className="transition-surface block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-id text-[var(--accent-gold)]">{entry.id}</span>
                      <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--fg-muted)]">
                        {entry.era.length > 0 ? entry.era.join(' · ') : '年代未明（UNKNOWN）'}
                      </span>
                    </div>
                    <span className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">年代未明（UNKNOWN）</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--fg-primary)]">
                    {entry.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {locked ? entry.safeSummary : entry.summary}
                  </p>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Series Reading Sequence */}
      <section aria-label="三部曲卷冊序列" className="space-y-8">
        <h2 className="font-display text-xl font-bold text-[var(--fg-primary)]">
          三部曲 22 冊時序序列
        </h2>
        {grouped.map((g) => (
          <div key={g.key} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className={`font-display text-lg font-bold ${g.key === 'sequel' ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'}`}>
                {g.label}
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">{g.note}</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((ed) => (
                <Link
                  key={ed.volumeId}
                  href={`/${ed.series}/${ed.volumeSlug}/`}
                  className="transition-surface flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <p className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">
                      {ed.volumeLabel} · 共 {ed.chapterCount} 章
                    </p>
                    <p className="mt-0.5 font-display text-sm font-bold text-[var(--fg-primary)]">
                      《{ed.title}》
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
