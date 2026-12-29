'use client';

import { useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { SpoilerTier } from '@/lib/wiki-types';
import { useSpoilerShield } from './SpoilerProvider';

interface SpoilerVeilProps {
  tier: SpoilerTier;
  label?: string;
  inline?: boolean;
  children: ReactNode;
}

export function SpoilerVeil({ tier, label, inline = false, children }: SpoilerVeilProps) {
  const { shouldBlurTier } = useSpoilerShield();
  const [revealed, setRevealed] = useState(false);

  const locked = shouldBlurTier(tier) && !revealed;

  if (!locked) {
    return <>{children}</>;
  }

  const badgeText =
    label ?? (tier === 'endgame' ? '終卷關鍵劇透遮蔽' : tier === 'main' ? '正傳劇情劇透遮蔽' : '劇情遮蔽');

  if (inline) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1">
        <span className="inline-flex items-center gap-1 text-xs text-[var(--fg-secondary)]">
          <EyeOff className="h-3.5 w-3.5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>{badgeText}</span>
        </span>
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="text-xs font-medium text-[var(--accent-gold)] underline underline-offset-4 hover:opacity-85"
        >
          點擊揭開
        </button>
      </span>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
      <div className="spoiler-blur-text" aria-hidden="true">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[var(--bg-surface)]/80 px-4 text-center backdrop-blur-xs">
        <EyeOff className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-sm font-medium text-[var(--fg-primary)]">{badgeText}</p>
        <p className="max-w-sm text-xs text-[var(--fg-secondary)]">
          依目前頂部「劇透分級開關」設定，此段內容已暫時收合防雷。
        </p>
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
        >
          <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>點擊揭開此段內容</span>
        </button>
      </div>
    </div>
  );
}
