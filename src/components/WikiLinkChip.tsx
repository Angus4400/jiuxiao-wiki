'use client';

import { useState, useRef, useId, useEffect } from 'react';
import Link from 'next/link';
import { Info } from 'lucide-react';
import type { WikiCategoryKey } from '@/lib/wiki-types';
import { PillarIcon, getPillarCssColor } from './PillarIcon';

export interface EntrySummaryLite {
  id: string;
  name: string;
  category: string;
  group: string;
  summary: string;
  monogram: string;
  imagePath: string | null;
}

interface WikiLinkChipProps {
  targetId: string;
  label: string;
  target?: EntrySummaryLite;
}

export function WikiLinkChip({ targetId, label, target }: WikiLinkChipProps) {
  const [open, setOpen] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const tooltipId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsTouch(window.matchMedia('(hover: none)').matches);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  if (!target) {
    return (
      <span
        className="inline-flex items-baseline gap-1 rounded border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[0.92em] text-[var(--fg-secondary)]"
        title={`尚未收錄條目：${targetId}`}
      >
        <span>{label}</span>
        <span className="text-[0.75em] text-[var(--fg-muted)]">條目待補</span>
      </span>
    );
  }

  const accent = getPillarCssColor(target.category as WikiCategoryKey);

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpen(false), 120);
  };

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  return (
    <span
      ref={wrapperRef}
      className="relative inline-flex items-baseline gap-0.5"
      onMouseEnter={() => {
        if (isTouch) return;
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (isTouch) return;
        scheduleClose();
      }}
    >
      <Link
        href={`/entry/${target.id}/`}
        prefetch={false}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => {
          if (!isTouch) setOpen(true);
        }}
        onBlur={() => {
          if (!isTouch) scheduleClose();
        }}
        className="transition-surface inline font-medium text-[var(--accent-gold)] underline decoration-[var(--border-strong)] decoration-1 underline-offset-4 hover:decoration-[var(--accent-gold)]"
      >
        {label}
      </Link>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-controls={tooltipId}
        aria-label={`預覽 ${target.name} 簡介`}
        className="inline-flex h-5 w-5 shrink-0 translate-y-[2px] items-center justify-center rounded-full text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
      >
        <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          data-open="true"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          className="wiki-hovercard fixed inset-x-4 bottom-4 z-50 block rounded-xl p-3.5 text-left sm:absolute sm:inset-x-auto sm:bottom-full sm:left-0 sm:mb-2 sm:w-72"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: accent }}>
              <PillarIcon category={target.category as WikiCategoryKey} className="h-3.5 w-3.5" />
              <span>{target.group}</span>
            </span>
            <span className="font-mono-id text-[0.7rem] text-[var(--fg-muted)]">{target.id}</span>
          </span>
          <span className="mt-1 block font-display text-base font-bold leading-snug text-[var(--fg-primary)]">
            {target.name}
          </span>
          <span className="mt-1.5 block text-xs leading-relaxed text-[var(--fg-secondary)]">
            {target.summary}
          </span>
          <Link
            href={`/entry/${target.id}/`}
            onClick={() => setOpen(false)}
            className="mt-2.5 inline-flex min-h-8 items-center text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline sm:hidden"
          >
            前往條目詳情
          </Link>
        </span>
      )}
    </span>
  );
}
