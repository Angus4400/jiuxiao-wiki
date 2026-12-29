'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { SpoilerLevel, SpoilerTier } from '@/lib/wiki-types';

const STORAGE_KEY = 'jiuxiao-spoiler-level';

interface SpoilerContextValue {
  level: SpoilerLevel;
  setLevel: (next: SpoilerLevel) => void;
  shouldBlurTier: (tier: SpoilerTier) => boolean;
  shouldMaskStatus: boolean;
  hydrated: boolean;
}

const SpoilerContext = createContext<SpoilerContextValue>({
  level: 'spoiler-free',
  setLevel: () => {},
  shouldBlurTier: () => false,
  shouldMaskStatus: true,
  hydrated: false,
});

function isValidLevel(v: string | null): v is SpoilerLevel {
  return v === 'spoiler-free' || v === 'prequel-read' || v === 'full-canon';
}

export function SpoilerProvider({ children }: { children: ReactNode }) {
  const [level, setLevelState] = useState<SpoilerLevel>('spoiler-free');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isValidLevel(saved)) {
        setLevelState(saved);
      }
    } catch {
      // Ignore storage access errors in private browsing contexts
    }
    setHydrated(true);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && isValidLevel(event.newValue)) {
        setLevelState(event.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setLevel = useCallback((next: SpoilerLevel) => {
    setLevelState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Persist gracefully if allowed
    }
  }, []);

  const shouldBlurTier = useCallback(
    (tier: SpoilerTier): boolean => {
      if (level === 'full-canon') return false;
      if (level === 'prequel-read') return tier === 'endgame';
      // spoiler-free
      return tier === 'main' || tier === 'endgame';
    },
    [level],
  );

  const shouldMaskStatus = level === 'spoiler-free';

  return (
    <SpoilerContext.Provider value={{ level, setLevel, shouldBlurTier, shouldMaskStatus, hydrated }}>
      {children}
    </SpoilerContext.Provider>
  );
}

export function useSpoilerShield(): SpoilerContextValue {
  return useContext(SpoilerContext);
}

export const SPOILER_OPTIONS: Array<{ value: SpoilerLevel; label: string; shortLabel: string; hint: string }> = [
  {
    value: 'spoiler-free',
    label: '無劇透入門',
    shortLabel: '無劇透',
    hint: '隱藏敏感狀態並模糊正傳與終卷關鍵劇情',
  },
  {
    value: 'prequel-read',
    label: '前傳已閱',
    shortLabel: '前傳已閱',
    hint: '開放前傳與基礎正史，模糊終卷與不可撤銷代價',
  },
  {
    value: 'full-canon',
    label: '全卷開放',
    shortLabel: '全卷開放',
    hint: '完整顯示所有公開正史內容（仍排除作者私密區）',
  },
];
