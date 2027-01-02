'use client';

import { useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { SpoilerTier } from '@/lib/wiki-types';
import { requiredLevelLabel, useSpoilerShield } from './SpoilerProvider';

interface SpoilerVeilProps {
  tier: SpoilerTier;
  label?: string;
  inline?: boolean;
  revealKey?: string;
  children: ReactNode;
}

export function SpoilerVeil({
  tier,
  label,
  inline = false,
  revealKey,
  children,
}: SpoilerVeilProps) {
  const { isTierLocked, revealOnce, isRevealed } = useSpoilerShield();
  const [localRevealed, setLocalRevealed] = useState(false);

  const unlockedOnce = revealKey ? isRevealed(revealKey) : localRevealed;
  const locked = isTierLocked(tier) && !unlockedOnce;

  if (!locked) {
    return <>{children}</>;
  }

  const handleReveal = () => {
    if (revealKey) revealOnce(revealKey);
    else setLocalRevealed(true);
  };

  const reqLabel = requiredLevelLabel(tier);
  const badgeText =
    label ??
    (tier === 'endgame'
      ? '終卷關鍵劇情已收合'
      : tier === 'sequel'
        ? '後傳劇情已收合'
        : tier === 'main'
          ? '正傳劇情已收合'
          : '前傳劇情已收合');

  // IMPORTANT: When locked, do NOT render {children} into hidden/blurred DOM or aria tree.
  if (inline) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
        <span className="inline-flex items-center gap-1 text-xs text-[var(--fg-secondary)]">
          <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
          <span>{badgeText}（需「{reqLabel}」）</span>
        </span>
        <button
          type="button"
          onClick={handleReveal}
          className="inline-flex min-h-8 items-center text-xs font-medium text-[var(--accent-gold)] underline underline-offset-4 hover:opacity-85"
        >
          點擊揭開
        </button>
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-7 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <EyeOff className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-[var(--fg-primary)]">{badgeText}</p>
        <p className="max-w-md text-xs leading-relaxed text-[var(--fg-secondary)]">
          此段內容涉及較後閱讀進度（建議設為「{reqLabel}」）。已於本機閱覽偏好暫時隱藏，未載入正文文字至畫面。
        </p>
      </div>
      <button
        type="button"
        onClick={handleReveal}
        className="transition-surface inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
      >
        <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>點擊揭開此段內容</span>
      </button>
    </div>
  );
}
