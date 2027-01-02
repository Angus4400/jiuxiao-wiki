'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, EyeOff, Film } from 'lucide-react';
import type {
  BookEdition,
  ImageDerivativeRecord,
  SceneItem,
  VolumeRoster,
} from '@/lib/wiki-types';
import { ResponsiveImage } from './ResponsiveImage';
import { ImageLightbox, type LightboxSurfaceTab } from './ImageLightbox';
import { BookmarkButton } from './BookmarkButton';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';

interface VolumeDetailClientProps {
  volume: VolumeRoster;
  edition: BookEdition | null;
  volumeScenes: SceneItem[];
  derivatives: Record<string, ImageDerivativeRecord>;
}

export function VolumeDetailClient({
  volume,
  edition,
  volumeScenes,
  derivatives,
}: VolumeDetailClientProps) {
  const { level } = useSpoilerShield();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [surfaceKey, setSurfaceKey] = useState('front');
  const [chapterFilter, setChapterFilter] = useState<'all' | 'covered' | 'missing'>('all');

  const isScifi = volume.series === 'sequel';
  const accentText = isScifi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]';
  const accentBorder = isScifi ? 'border-[var(--scifi-border-strong)]' : 'border-[var(--border-strong)]';
  const accentSoft = isScifi ? 'bg-[var(--scifi-accent-soft)]' : 'bg-[var(--accent-gold-soft)]';
  const seriesLabel = volume.series === 'prequel' ? '前傳區' : volume.series === 'main' ? '正傳區' : '後傳區';
  const seriesHref = `/${volume.series}/`;

  const surfaces: LightboxSurfaceTab[] = edition
    ? [
        { key: 'front', label: '封面', imagePath: edition.coverFront.imagePath, width: edition.coverFront.width, height: edition.coverFront.height, statusLabel: edition.coverFront.statusLabel },
        { key: 'spine', label: '書脊', imagePath: edition.coverSpine.imagePath, width: edition.coverSpine.width, height: edition.coverSpine.height, statusLabel: edition.coverSpine.statusLabel, aspectHint: edition.spineRatio },
        { key: 'back', label: '封底', imagePath: edition.coverBack.imagePath, width: edition.coverBack.width, height: edition.coverBack.height, statusLabel: edition.coverBack.statusLabel },
        { key: 'fullWrap', label: '全展書衣', imagePath: edition.coverFullWrap.imagePath, width: edition.coverFullWrap.width, height: edition.coverFullWrap.height, statusLabel: edition.coverFullWrap.statusLabel },
      ]
    : [];

  const shownChapters = volume.chapters.filter((ch) => {
    if (chapterFilter === 'covered') return ch.sceneStatus === 'approved_story_scene';
    if (chapterFilter === 'missing') return ch.sceneStatus === 'missing';
    return true;
  });

  return (
    <div data-era-theme={isScifi ? 'scifi' : 'wuxia'} className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <nav aria-label="麵包屑導覽" className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-secondary)]">
        <Link href="/" className="hover:text-[var(--accent-gold)]">首頁</Link>
        <span aria-hidden="true">/</span>
        <Link href={seriesHref} className={isScifi ? 'hover:text-[var(--scifi-accent)]' : 'hover:text-[var(--accent-gold)]'}>{seriesLabel}</Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--fg-primary)]">{volume.volumeLabel}《{volume.title}》</span>
      </nav>

      {/* Volume Hero + 4-Surface Preview Trigger */}
      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7 md:grid-cols-[220px_1fr]">
        <div className="mx-auto w-full max-w-[220px]">
          <button
            type="button"
            onClick={() => {
              setSurfaceKey('front');
              setLightboxOpen(true);
            }}
            aria-label={`開啟 ${volume.volumeLabel}《${volume.title}》四面書衣檢視`}
            className="block aspect-[7/10] w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-lg"
          >
            {edition?.coverFront.imagePath ? (
              <ResponsiveImage
                src={edition.coverFront.imagePath}
                derivative={derivatives[edition.coverFront.imagePath] ?? null}
                alt={`${volume.volumeLabel}《${volume.title}》正式封面`}
                priority
                sizes="220px"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-xs text-[var(--fg-muted)]">待補正式封面</div>
            )}
          </button>

          {edition && (
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {surfaces.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setSurfaceKey(s.key);
                    setLightboxOpen(true);
                  }}
                  className="transition-surface inline-flex min-h-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]"
                >
                  <span>{s.label}</span>
                  {!s.imagePath && <span className="ml-1 text-[0.62rem] text-amber-600 dark:text-amber-300">缺</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded border px-2.5 py-0.5 text-xs font-medium ${accentBorder} ${accentSoft} ${accentText}`}>
                {volume.volumeLabel}
              </span>
              {edition && (
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono-id text-[0.7rem] text-[var(--fg-secondary)]">
                  版本：{edition.sourceVersion}
                </span>
              )}
              <BookmarkButton
                id={volume.volumeId}
                title={`${volume.volumeLabel}《${volume.title}》`}
                href={volume.href}
                kind="volume"
                era={seriesLabel}
                trackLastRead
              />
            </div>

            <div>
              <h1 className="font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
                《{volume.title}》
              </h1>
              {volume.englishTitle && (
                <p className={`mt-1 text-sm font-medium ${accentText}`}>{volume.englishTitle}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">總章數</p>
                <p className="font-display text-lg font-bold tabular-nums">{volume.chapterCount}</p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">已配劇情主圖</p>
                <p className={`font-display text-lg font-bold tabular-nums ${accentText}`}>{volume.coveredCount}</p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">獨立主圖數</p>
                <p className="font-display text-lg font-bold tabular-nums">{volume.uniqueSceneCount}</p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-[0.7rem] text-[var(--fg-muted)]">待繪製章節</p>
                <p className="font-display text-lg font-bold tabular-nums">{volume.missingCount}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex flex-wrap gap-2">
              {volume.prevHref && (
                <Link
                  href={volume.prevHref}
                  className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>上一卷</span>
                </Link>
              )}
              {volume.nextHref && (
                <Link
                  href={volume.nextHref}
                  className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                >
                  <span>下一卷</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
            <Link href={seriesHref} className={`inline-flex min-h-10 items-center gap-1 text-xs font-medium ${accentText} hover:underline underline-offset-4`}>
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>返回{seriesLabel}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Chapter List */}
      <section aria-label="章節目錄" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-xl font-bold text-[var(--fg-primary)]">
            全卷章節目錄（{volume.chapterCount} 章）
          </h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="章節圖檔狀態篩選">
            {[
              { k: 'all' as const, label: `全部 (${volume.chapterCount})` },
              { k: 'covered' as const, label: `已配劇情圖 (${volume.coveredCount})` },
              { k: 'missing' as const, label: `待繪製 (${volume.missingCount})` },
            ].map((t) => (
              <button
                key={t.k}
                type="button"
                aria-pressed={chapterFilter === t.k}
                onClick={() => setChapterFilter(t.k)}
                className={`transition-surface inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium ${
                  chapterFilter === t.k
                    ? `${accentBorder} ${accentSoft} ${accentText}`
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {shownChapters.map((ch) => {
            const locked = isTierLockedForLevel(level, ch.spoilerTier);
            return (
              <Link
                key={ch.chapterId}
                href={ch.href}
                className="transition-surface flex min-h-14 flex-col justify-between gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-id text-xs text-[var(--fg-muted)]">{ch.chapterLabel}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[0.65rem] font-medium ${
                      ch.sceneStatus === 'approved_story_scene'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : ch.sceneStatus === 'location_reference'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'bg-[var(--bg-elevated)] text-[var(--fg-muted)]'
                    }`}
                  >
                    {ch.sceneStatus === 'approved_story_scene'
                      ? '已配主圖'
                      : ch.sceneStatus === 'location_reference'
                        ? '地點參考'
                        : '待繪製'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {locked && <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />}
                  <span className="font-display text-sm font-bold text-[var(--fg-primary)]">
                    {locked ? '依閱讀進度遮蔽章名' : `〈${ch.chapterTitle}〉`}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Volume Available Scenes */}
      {volumeScenes.length > 0 && (
        <section aria-label="本卷已入庫場景" className="space-y-3">
          <div className="flex items-center gap-2">
            <Film className={`h-4 w-4 ${accentText}`} strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
              本卷已入庫概念場景（{volumeScenes.length} 張）
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {volumeScenes.map((s) => {
              const locked = isTierLockedForLevel(level, s.spoilerTier);
              return (
                <Link
                  key={s.id}
                  href={`/scenes/?era=${s.era}&scene=${encodeURIComponent(s.id)}`}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                >
                  <div className="aspect-video w-full overflow-hidden bg-[var(--bg-elevated)]">
                    {locked || !s.imagePath ? (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--fg-muted)]">
                        {locked ? '依閱讀進度遮蔽' : '待繪製'}
                      </div>
                    ) : (
                      <ResponsiveImage
                        src={s.imagePath}
                        derivative={derivatives[s.imagePath] ?? null}
                        alt={s.title}
                        sizes="(max-width: 640px) 94vw, 31vw"
                        className={`h-full w-full ${s.aspectOrientation === 'portrait' ? 'object-contain bg-[#0b0e14]' : 'object-cover'}`}
                      />
                    )}
                  </div>
                  <p className="p-3 text-xs font-medium text-[var(--fg-primary)]">
                    {locked ? '（場景標題已遮蔽）' : s.title}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <ImageLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={`${volume.volumeLabel}《${volume.title}》`}
        subtitle={edition ? `版本：${edition.sourceVersion}` : undefined}
        imagePath={null}
        surfaces={surfaces}
        activeSurfaceKey={surfaceKey}
        onSurfaceChange={setSurfaceKey}
        assetStatus="CANON"
        allowDownload
        downloadFilename={`${volume.volumeId}_${surfaceKey}.webp`}
        theme={isScifi ? 'scifi' : 'wuxia'}
      />
    </div>
  );
}
