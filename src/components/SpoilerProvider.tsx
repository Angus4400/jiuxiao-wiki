'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import type { SpoilerLevel, SpoilerTier } from '@/lib/wiki-types';

const STORAGE_KEY = 'jiuxiao-reader-progress';
const LEGACY_LEVEL_KEY = 'jiuxiao-spoiler-level';
const LEGACY_SEQUEL_KEY = 'jiuxiao-sequel-spoiler-shield';

interface SpoilerContextValue {
  level: SpoilerLevel;
  setLevel: (next: SpoilerLevel) => void;
  shouldBlurTier: (tier: SpoilerTier) => boolean;
  isTierLocked: (tier: SpoilerTier) => boolean;
  shouldMaskStatus: (entryEras?: string[]) => boolean;
  revealOnce: (key: string) => void;
  isRevealed: (key: string) => boolean;
  resetReveals: () => void;
  hydrated: boolean;
}

const SpoilerContext = createContext<SpoilerContextValue>({
  level: 'spoiler-free',
  setLevel: () => {},
  shouldBlurTier: (tier) => tier !== 'safe',
  isTierLocked: (tier) => tier !== 'safe',
  shouldMaskStatus: () => true,
  revealOnce: () => {},
  isRevealed: () => false,
  resetReveals: () => {},
  hydrated: false,
});

function isValidLevel(v: string | null | undefined): v is SpoilerLevel {
  return (
    v === 'spoiler-free' ||
    v === 'prequel-read' ||
    v === 'main-read' ||
    v === 'full-canon'
  );
}

function readInitialLevel(): SpoilerLevel {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      if (isValidLevel(raw)) return raw;
      try {
        const parsed = JSON.parse(raw) as { level?: string };
        if (isValidLevel(parsed?.level)) return parsed.level;
      } catch {
        // Ignore malformed JSON
      }
    }
    // One-time migration from legacy keys
    const legacyLevel = window.localStorage.getItem(LEGACY_LEVEL_KEY);
    const legacySequel = window.localStorage.getItem(LEGACY_SEQUEL_KEY);
    if (isValidLevel(legacyLevel)) {
      if (legacyLevel === 'full-canon' && legacySequel === 'true') {
        return 'main-read';
      }
      return legacyLevel;
    }
  } catch {
    // Ignore storage access errors in private browsing contexts
  }
  return 'spoiler-free';
}

export function isTierLockedForLevel(level: SpoilerLevel, tier: SpoilerTier): boolean {
  if (tier === 'safe') return false;
  if (level === 'full-canon') return false;
  if (level === 'main-read') return tier === 'sequel' || tier === 'endgame';
  if (level === 'prequel-read') return tier === 'main' || tier === 'sequel' || tier === 'endgame';
  // spoiler-free locks prequel, main, sequel, and endgame
  return true;
}

export function SpoilerProvider({ children }: { children: ReactNode }) {
  const [level, setLevelState] = useState<SpoilerLevel>('spoiler-free');
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const migrated = readInitialLevel();
    setLevelState(migrated);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ level: migrated, v: 2 }));
      window.localStorage.removeItem(LEGACY_LEVEL_KEY);
      window.localStorage.removeItem(LEGACY_SEQUEL_KEY);
    } catch {
      // Ignore storage access errors
    }
    setHydrated(true);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as { level?: string };
          if (isValidLevel(parsed?.level)) {
            setLevelState(parsed.level);
            return;
          }
        } catch {
          if (isValidLevel(event.newValue)) setLevelState(event.newValue);
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setLevel = useCallback((next: SpoilerLevel) => {
    setLevelState(next);
    setRevealedKeys(new Set());
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ level: next, v: 2 }));
    } catch {
      // Persist gracefully if allowed
    }
  }, []);

  const isTierLocked = useCallback(
    (tier: SpoilerTier): boolean => isTierLockedForLevel(level, tier),
    [level],
  );

  const shouldMaskStatus = useCallback(
    (entryEras?: string[]): boolean => {
      if (level === 'full-canon') return false;
      if (level === 'spoiler-free') return true;
      const eras = entryEras ?? [];
      if (level === 'prequel-read') {
        const hasOnlyPrequel =
          eras.length > 0 &&
          eras.every((e) => e.includes('前傳') || e.includes('太玄') || e.includes('古世'));
        return !hasOnlyPrequel;
      }
      // main-read: mask sequel-only or unknown-era endgame status
      if (eras.some((e) => e.includes('後傳'))) return true;
      return false;
    },
    [level],
  );

  const revealOnce = useCallback((key: string) => {
    setRevealedKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const isRevealed = useCallback(
    (key: string): boolean => revealedKeys.has(key),
    [revealedKeys],
  );

  const resetReveals = useCallback(() => {
    setRevealedKeys(new Set());
  }, []);

  const value = useMemo<SpoilerContextValue>(
    () => ({
      level,
      setLevel,
      shouldBlurTier: isTierLocked,
      isTierLocked,
      shouldMaskStatus,
      revealOnce,
      isRevealed,
      resetReveals,
      hydrated,
    }),
    [level, setLevel, isTierLocked, shouldMaskStatus, revealOnce, isRevealed, resetReveals, hydrated],
  );

  return <SpoilerContext.Provider value={value}>{children}</SpoilerContext.Provider>;
}

export function useSpoilerShield(): SpoilerContextValue {
  return useContext(SpoilerContext);
}

export const SPOILER_OPTIONS: Array<{
  value: SpoilerLevel;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  {
    value: 'spoiler-free',
    label: '無劇透入門',
    shortLabel: '無劇透',
    hint: '預設：收合前傳、正傳、後傳及終卷劇情與狀態劇透',
  },
  {
    value: 'prequel-read',
    label: '前傳已閱',
    shortLabel: '前傳已閱',
    hint: '開放前傳卷零至卷十，繼續收合正傳、後傳與終卷劇透',
  },
  {
    value: 'main-read',
    label: '正傳已閱',
    shortLabel: '正傳已閱',
    hint: '開放前傳及正傳卷一至卷九，繼續收合後傳與終卷劇透',
  },
  {
    value: 'full-canon',
    label: '全卷開放',
    shortLabel: '全卷開放',
    hint: '完整顯示所有公開核准正史（仍排除任何作者私有內容）',
  },
];

export function requiredLevelLabel(tier: SpoilerTier): string {
  switch (tier) {
    case 'prequel':
      return '前傳已閱';
    case 'main':
      return '正傳已閱';
    case 'sequel':
      return '全卷開放（後傳）';
    case 'endgame':
      return '全卷開放（終卷）';
    default:
      return '無劇透入門';
  }
}
