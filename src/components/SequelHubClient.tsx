'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Eye,
  EyeOff,
  Film,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { SceneItem, WikiEntry } from '@/lib/wiki-types';
import {
  SEQUEL_CHARACTERS,
  SEQUEL_LOCATIONS,
  SEQUEL_VOL3_BADGE,
  SEQUEL_VOLUMES,
  type SequelCharacterShowcase,
  type SequelVolumeData,
} from '@/lib/sequel-data';
import { MonogramCard } from './MonogramCard';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const SEQUEL_SHIELD_STORAGE_KEY = 'jiuxiao-sequel-spoiler-shield';

function resolveAssetSrc(imagePath: string): string {
  const raw = imagePath.startsWith('/') ? `${BASE_PATH}${imagePath}` : imagePath;
  return encodeURI(raw);
}

interface SequelHubClientProps {
  entriesById: Record<string, WikiEntry>;
  scenesByLinkedId: Record<string, SceneItem[]>;
}

const CHAR_GROUP_TITLES: Record<SequelCharacterShowcase['group'], { title: string; desc: string }> = {
  core: {
    title: '核心主角團',
    desc: '純血肉刑警與三層原型機序列，直面雲幕與深海的真痛抉擇',
  },
  witness: {
    title: '千年跨紀元見證者',
    desc: '橫越太玄與當世而來的火靈、守界者、自治城主與極北古戰神',
  },
  ensemble: {
    title: '關鍵人物群像',
    desc: '新海聯合董事會、市政合規署、老碼頭工會與遠古十席',
  },
};

export function SequelHubClient({ entriesById, scenesByLinkedId }: SequelHubClientProps) {
  // Default enabled (`true`) to shield deep plot reveals for readers who finished Main Story
  const [shieldOn, setShieldOn] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [brokenCoverIds, setBrokenCoverIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SEQUEL_SHIELD_STORAGE_KEY);
      if (saved === 'off') setShieldOn(false);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const toggleShield = () => {
    setShieldOn((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SEQUEL_SHIELD_STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore storage failures
      }
      if (next) setRevealedIds(new Set());
      return next;
    });
  };

  const revealKey = (key: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const isShielded = (key: string) => shieldOn && !revealedIds.has(key);

  const renderVolumeCard = (vol: SequelVolumeData) => {
    const coverBroken = brokenCoverIds.has(vol.id);
    const overviewKey = `vol-overview-${vol.id}`;
    const overviewShielded = isShielded(overviewKey);

    return (
      <article
        key={vol.id}
        className="flex flex-col overflow-hidden rounded-2xl border border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)]"
      >
        <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-[200px_minmax(0,1fr)] sm:p-6">
          {/* Official Cover */}
          <div className="mx-auto w-48 shrink-0 sm:mx-0 sm:w-full">
            <div className="relative aspect-[7/10] w-full overflow-hidden rounded-xl border border-[var(--scifi-border-strong)] bg-[var(--scifi-elevated)] shadow-lg">
              {!coverBroken ? (
                <img
                  src={resolveAssetSrc(vol.coverPath)}
                  alt={`${vol.volumeLabel}${vol.title}（${vol.englishTitle}）官方封面`}
                  className="h-full w-full object-contain"
                  loading="eager"
                  decoding="async"
                  onError={() =>
                    setBrokenCoverIds((prev) => {
                      const next = new Set(prev);
                      next.add(vol.id);
                      return next;
                    })
                  }
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                  <BookOpen className="h-8 w-8 text-[var(--scifi-accent)]" strokeWidth={1.5} aria-hidden="true" />
                  <p className="mt-2 font-display text-base font-bold text-[var(--scifi-fg)]">{vol.title}</p>
                  <p className="text-xs text-[var(--scifi-secondary)]">{vol.englishTitle}</p>
                </div>
              )}
            </div>
          </div>

          {/* Volume Info */}
          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-2.5 py-0.5 font-medium text-[var(--scifi-accent)]">
                  {vol.volumeLabel}
                </span>
                <span className="rounded-md border border-[var(--scifi-border)] bg-[var(--scifi-elevated)] px-2.5 py-0.5 text-[var(--scifi-secondary)]">
                  {vol.statusBadge}
                </span>
              </div>

              <div>
                <h2 className="font-display text-2xl font-black leading-tight text-[var(--scifi-fg)] sm:text-3xl">
                  {vol.title}
                </h2>
                <p className="mt-0.5 font-mono-id text-xs tracking-wider text-[var(--scifi-secondary)]">
                  {vol.englishTitle}
                </p>
              </div>

              <p className="text-sm leading-relaxed text-[var(--scifi-secondary)]">{vol.premise}</p>

              {/* Spoiler-shielded climax summary */}
              <div className="rounded-xl border border-[var(--scifi-border)] bg-[var(--scifi-elevated)] p-3.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--scifi-accent)]">核心主線與終局脈絡</span>
                  {overviewShielded && (
                    <button
                      type="button"
                      onClick={() => revealKey(overviewKey)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)] px-2 py-0.5 text-xs font-medium text-[var(--scifi-accent)] hover:bg-[var(--scifi-accent-soft)]"
                    >
                      <Eye className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>點擊揭開</span>
                    </button>
                  )}
                </div>
                {overviewShielded ? (
                  <p className="flex items-center gap-2 text-xs text-[var(--scifi-secondary)]">
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--scifi-accent)]" strokeWidth={1.75} aria-hidden="true" />
                    <span>防劇透模式已開啟：核心真相與終局情節已遮蔽，點擊右側即可展開。</span>
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed text-[var(--scifi-fg)] sm:text-sm">
                    {vol.spoilerSummary}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/scenes/?era=${vol.sceneGalleryEra}`}
                className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-4 text-xs font-medium text-[var(--scifi-accent)] hover:opacity-90"
              >
                <Film className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>瀏覽{vol.volumeLabel}場景畫廊</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Highlight Chapter Pills for Vol. 2 */}
        {vol.id === 'sequel_v2' && (
          <div className="border-t border-[var(--scifi-border)] px-5 py-3 sm:px-6">
            <p className="mb-2 text-xs font-medium text-[var(--scifi-secondary)]">代表章節錨點</p>
            <div className="flex flex-wrap gap-1.5">
              {vol.chapters
                .filter((ch) => ch.highlight)
                .map((ch) => {
                  const chShielded = ch.spoiler && isShielded(`ch-${vol.id}-${ch.number}`);
                  return (
                    <button
                      key={ch.number}
                      type="button"
                      onClick={() => {
                        if (chShielded) revealKey(`ch-${vol.id}-${ch.number}`);
                      }}
                      className={`rounded-md border px-2.5 py-1 text-xs ${
                        chShielded
                          ? 'border-[var(--scifi-border)] bg-[var(--scifi-elevated)] text-[var(--scifi-secondary)] hover:border-[var(--scifi-border-strong)]'
                          : 'border-[var(--scifi-border)] bg-[var(--scifi-bg)] text-[var(--scifi-fg)]'
                      }`}
                      title={chShielded ? '點擊揭開含劇透章名' : undefined}
                    >
                      第 {ch.number} 章 {chShielded ? '〈•••〉' : `〈${ch.title}〉`}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Expandable Full Chapter Index (native <details>, no headings inside <summary>) */}
        <details className="wiki-accordion border-t border-[var(--scifi-border)]">
          <summary className="min-h-12 justify-between px-5 py-3 text-sm font-medium text-[var(--scifi-fg)] hover:bg-[var(--scifi-elevated)] sm:px-6">
            <span className="inline-flex items-center gap-2">
              <ChevronDown
                className="accordion-chevron h-4 w-4 text-[var(--scifi-accent)]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>展開完整 {vol.chapterCount} 章目錄</span>
            </span>
            <span className="tabular-nums text-xs text-[var(--scifi-secondary)]">
              {vol.chapterCount} 章
            </span>
          </summary>
          <div className="border-t border-[var(--scifi-border)] bg-[var(--scifi-bg)]/50 p-4 sm:p-6">
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {vol.chapters.map((ch) => {
                const chKey = `ch-${vol.id}-${ch.number}`;
                const chShielded = Boolean(ch.spoiler) && isShielded(chKey);
                return (
                  <li
                    key={ch.number}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--scifi-border)] bg-[var(--scifi-surface)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono-id mr-1.5 text-[var(--scifi-accent)]">
                        {ch.number}
                      </span>
                      {chShielded ? (
                        <button
                          type="button"
                          onClick={() => revealKey(chKey)}
                          className="inline-flex items-center gap-1 text-[var(--scifi-secondary)] underline decoration-dotted underline-offset-4 hover:text-[var(--scifi-fg)]"
                        >
                          <EyeOff className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>劇透章名（點擊揭開）</span>
                        </button>
                      ) : (
                        <span className="font-medium text-[var(--scifi-fg)]">〈{ch.title}〉</span>
                      )}
                    </div>
                    {ch.sceneFile && (
                      <Link
                        href={`/scenes/?era=${vol.sceneGalleryEra}&q=${encodeURIComponent(
                          ch.sceneFile.replace(/_concept\.png$/i, ''),
                        )}`}
                        className="shrink-0 text-[0.7rem] text-[var(--scifi-accent)] hover:underline"
                        title="查看對應概念場景"
                      >
                        場景
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </details>
      </article>
    );
  };

  return (
    <div
      data-era-theme="scifi"
      className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10"
    >
      {/* Hero & Spoiler Shield Control */}
      <header className="rounded-2xl border border-[var(--scifi-border-strong)] bg-[var(--scifi-surface)] p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] px-3 py-1 text-xs font-medium text-[var(--scifi-accent)]">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>後傳紀元專區・Cold Industrial Sci-Fi</span>
            </div>
            <h1 className="font-display text-[clamp(1.85rem,1.4rem+1.8vw,2.75rem)] font-black leading-tight text-[var(--scifi-fg)]">
              後傳專區｜未寄之海 &amp; 無鎖極北
            </h1>
            <p className="text-sm leading-relaxed text-[var(--scifi-secondary)] sm:text-base">
              收錄定稿卷一《未寄之海》（Undelivered）與卷二《無鎖極北》（Unchained North）之卷目導覽、核心人物檔案與關鍵場景索引。
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={toggleShield}
              aria-pressed={shieldOn}
              className={`transition-surface inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium ${
                shieldOn
                  ? 'border-[var(--scifi-border-strong)] bg-[var(--scifi-accent-soft)] text-[var(--scifi-accent)]'
                  : 'border-[var(--scifi-border)] bg-[var(--scifi-elevated)] text-[var(--scifi-fg)]'
              }`}
            >
              {shieldOn ? (
                <>
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>防劇透模式：已開啟</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>防劇透模式：已關閉（全開放）</span>
                </>
              )}
            </button>
            <p className="text-xs text-[var(--scifi-secondary)]">
              預設遮蔽卷一／卷二後段真相，可隨時切換或逐項揭開
            </p>
          </div>
        </div>
      </header>

      {/* Volumes */}
      <section aria-labelledby="sequel-volumes-heading" className="mt-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="sequel-volumes-heading"
            className="font-display text-xl font-bold text-[var(--scifi-fg)] sm:text-2xl"
          >
            定稿卷冊與章節索引
          </h2>
          {/* Subtle spoiler-free Vol. 3 status badge */}
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scifi-border)] bg-[var(--scifi-elevated)] px-3 py-1 text-xs font-medium text-[var(--scifi-secondary)]"
            title={SEQUEL_VOL3_BADGE.note}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--scifi-accent)]" aria-hidden="true" />
            <span>{SEQUEL_VOL3_BADGE.label}</span>
          </span>
        </div>

        <div className="space-y-6">{SEQUEL_VOLUMES.map((vol) => renderVolumeCard(vol))}</div>
      </section>

      {/* Core Sequel Characters */}
      <section
        id="sequel-characters"
        aria-labelledby="sequel-characters-heading"
        className="mt-12 space-y-6 border-t border-[var(--scifi-border)] pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="sequel-characters-heading"
              className="inline-flex items-center gap-2 font-display text-xl font-bold text-[var(--scifi-fg)] sm:text-2xl"
            >
              <Users className="h-5 w-5 text-[var(--scifi-accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>後傳核心人物群像</span>
            </h2>
            <p className="mt-1 text-sm text-[var(--scifi-secondary)]">
              涵蓋核心主角團、跨紀元千年見證者與關鍵群像（點擊卡片直達百科詳情頁）。
            </p>
          </div>
          <Link
            href="/?category=all_characters&era=sequel"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--scifi-accent)] underline-offset-4 hover:underline"
          >
            <span>在藏經閣檢視全部後傳人物</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {(['core', 'witness', 'ensemble'] as const).map((groupKey) => {
          const meta = CHAR_GROUP_TITLES[groupKey];
          const members = SEQUEL_CHARACTERS.filter((c) => c.group === groupKey);
          return (
            <div key={groupKey} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[var(--scifi-fg)]">{meta.title}</h3>
                <span className="text-xs text-[var(--scifi-secondary)]">{meta.desc}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {members.map((item) => {
                  const entry = entriesById[item.id];
                  if (!entry) return null;
                  const noteKey = `char-note-${item.id}`;
                  const showSpoiler = item.spoilerNote && !isShielded(noteKey);
                  return (
                    <div
                      key={item.id}
                      className="transition-surface flex flex-col justify-between rounded-xl border border-[var(--scifi-border)] bg-[var(--scifi-surface)] p-4 hover:border-[var(--scifi-border-strong)]"
                    >
                      <Link
                        href={`/entry/${entry.id}/`}
                        prefetch={false}
                        className="group flex items-start gap-3.5"
                      >
                        <MonogramCard
                          id={entry.id}
                          name={entry.name}
                          monogram={entry.monogram}
                          category={entry.category}
                          group={entry.group}
                          imagePath={entry.imagePath}
                          variant="card"
                          fit="cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span className="font-mono-id text-[var(--scifi-secondary)]">{entry.id}</span>
                            <span className="font-medium text-[var(--scifi-accent)]">{item.roleLabel}</span>
                            {entry.assetStatus === 'CANDIDATE' && (
                              <span className="rounded border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-1.5 py-0.5 text-[0.68rem] font-medium text-[var(--accent-gold)]">
                                候選預覽・待批准
                              </span>
                            )}
                            {entry.assetStatus === 'LEGACY' && (
                              <span className="rounded border border-slate-500/40 bg-slate-500/10 px-1.5 py-0.5 text-[0.68rem] font-medium text-[var(--scifi-secondary)]">
                                歷史封存
                              </span>
                            )}
                          </div>
                          <h4 className="mt-1 font-display text-lg font-bold text-[var(--scifi-fg)] group-hover:text-[var(--scifi-accent)]">
                            {entry.name}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--scifi-secondary)]">
                            {item.note}
                          </p>
                        </div>
                      </Link>

                      {item.spoilerNote && (
                        <div className="mt-3 border-t border-[var(--scifi-border)] pt-2.5 text-xs">
                          {showSpoiler ? (
                            <p className="text-[var(--scifi-fg)]">{item.spoilerNote}</p>
                          ) : (
                            <button
                              type="button"
                              onClick={() => revealKey(noteKey)}
                              className="inline-flex items-center gap-1 text-[var(--scifi-accent)] hover:underline"
                            >
                              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                              <span>點擊揭開後段狀態備註</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* Core Sequel Locations */}
      <section
        id="sequel-locations"
        aria-labelledby="sequel-locations-heading"
        className="mt-12 space-y-6 border-t border-[var(--scifi-border)] pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="sequel-locations-heading"
              className="inline-flex items-center gap-2 font-display text-xl font-bold text-[var(--scifi-fg)] sm:text-2xl"
            >
              <MapPin className="h-5 w-5 text-[var(--scifi-accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>後傳關鍵地點檔案</span>
            </h2>
            <p className="mt-1 text-sm text-[var(--scifi-secondary)]">
              僅顯示已核實之地點主圖；缺圖地點保持誠實缺圖狀態，不以其他劇情圖冒充，點擊即可前往地點條目或寬銀幕畫廊。
            </p>
          </div>
          <Link
            href="/?category=location&era=sequel"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--scifi-accent)] underline-offset-4 hover:underline"
          >
            <span>檢視全部後傳地點</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SEQUEL_LOCATIONS.map((loc) => {
            const entry = entriesById[loc.id];
            const linkedScenes = scenesByLinkedId[loc.id] ?? [];
            // STRICT NON-IMPERSONATION: never use story-scene art to impersonate a MISSING location entry
            const coverSrc = entry?.imagePath ?? null;
            const isReviewLocation = loc.id === 'LOC_035' || loc.id === 'LOC_037';

            return (
              <article
                key={loc.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[var(--scifi-border)] bg-[var(--scifi-surface)]"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[var(--scifi-elevated)]">
                  {coverSrc ? (
                    <img
                      src={resolveAssetSrc(coverSrc)}
                      alt={`${loc.name} 正式環境圖`}
                      className="h-full w-full object-cover object-center"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center">
                      <MapPin className="h-5 w-5 text-[var(--scifi-accent)] opacity-75" strokeWidth={1.5} aria-hidden="true" />
                      <span className="font-mono-id text-[0.7rem] text-[var(--scifi-secondary)]">{loc.id}</span>
                      <span className="text-[0.7rem] text-[var(--scifi-secondary)] opacity-90">
                        {isReviewLocation ? '待作者確認主圖（畫廊已有候選）' : '正式環境圖待補（MISSING）'}
                      </span>
                    </div>
                  )}
                  <span className="absolute top-2 left-2 rounded border border-[var(--scifi-border-strong)] bg-[#0e1318]/80 px-2 py-0.5 text-[0.68rem] font-medium text-[#d8e8f5] backdrop-blur-sm">
                    {loc.era === 'sequel_v1' ? '卷一・未寄之海' : '卷二・無鎖極北'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <p className="font-mono-id text-xs text-[var(--scifi-secondary)]">{loc.id}</p>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[var(--scifi-fg)]">
                      {loc.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--scifi-secondary)]">
                      {entry?.summary ?? loc.sceneHint}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--scifi-border)] pt-2.5 text-xs">
                    {entry && (
                      <Link
                        href={`/entry/${entry.id}/`}
                        prefetch={false}
                        className="font-medium text-[var(--scifi-accent)] hover:underline"
                      >
                        查看地點條目
                      </Link>
                    )}
                    <Link
                      href={`/scenes/?era=${loc.era}&q=${encodeURIComponent(loc.id)}`}
                      className="ml-auto text-[var(--scifi-secondary)] hover:text-[var(--scifi-fg)] hover:underline"
                    >
                      場景畫廊 ({linkedScenes.length})
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
