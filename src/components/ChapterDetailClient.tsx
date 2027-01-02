'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Film, ImageOff, Maximize2 } from 'lucide-react';
import type {
  ChapterRosterItem,
  ImageDerivativeRecord,
  SceneItem,
  VolumeRoster,
} from '@/lib/wiki-types';
import type { EntryCardDTO } from '@/lib/wiki-dto';
import { ResponsiveImage } from './ResponsiveImage';
import { ImageLightbox } from './ImageLightbox';
import { SpoilerVeil } from './SpoilerVeil';
import { BookmarkButton } from './BookmarkButton';
import { MonogramCard } from './MonogramCard';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';

interface ChapterDetailClientProps {
  volume: VolumeRoster;
  chapter: ChapterRosterItem;
  primaryScene: SceneItem | null;
  alternateScenes: SceneItem[];
  linkedEntries: EntryCardDTO[];
  derivatives: Record<string, ImageDerivativeRecord>;
}

export function ChapterDetailClient({
  volume,
  chapter,
  primaryScene,
  alternateScenes,
  linkedEntries,
  derivatives,
}: ChapterDetailClientProps) {
  const { level } = useSpoilerShield();
  const [activeLightboxScene, setActiveLightboxScene] = useState<SceneItem | null>(null);

  const isScifi = volume.series === 'sequel';
  const accentText = isScifi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]';
  const accentBorder = isScifi ? 'border-[var(--scifi-border-strong)]' : 'border-[var(--border-strong)]';
  const accentSoft = isScifi ? 'bg-[var(--scifi-accent-soft)]' : 'bg-[var(--accent-gold-soft)]';
  const seriesLabel = volume.series === 'prequel' ? '前傳區' : volume.series === 'main' ? '正傳區' : '後傳區';
  const locked = isTierLockedForLevel(level, chapter.spoilerTier);

  return (
    <div data-era-theme={isScifi ? 'scifi' : 'wuxia'} className="mx-auto max-w-[1080px] space-y-8 px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <nav aria-label="麵包屑導覽" className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-secondary)]">
        <Link href="/" className="hover:text-[var(--accent-gold)]">首頁</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${volume.series}/`} className="hover:text-[var(--accent-gold)]">{seriesLabel}</Link>
        <span aria-hidden="true">/</span>
        <Link href={volume.href} className="hover:text-[var(--accent-gold)]">{volume.volumeLabel}《{volume.title}》</Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--fg-primary)]">{chapter.chapterLabel}</span>
      </nav>

      {/* Heading */}
      <header className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded border px-2.5 py-0.5 text-xs font-medium ${accentBorder} ${accentSoft} ${accentText}`}>
              {volume.volumeLabel}《{volume.title}》
            </span>
            <span className="font-mono-id text-xs text-[var(--fg-muted)]">{chapter.chapterId}</span>
          </div>
          <BookmarkButton
            id={chapter.chapterId}
            title={locked ? `${volume.volumeLabel} ${chapter.chapterLabel}` : `${volume.volumeLabel} ${chapter.chapterLabel}〈${chapter.chapterTitle}〉`}
            href={chapter.href}
            kind="chapter"
            era={seriesLabel}
            trackLastRead
          />
        </div>

        <h1 className="font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
          {chapter.chapterLabel}　{locked ? '（章名已依閱讀進度遮蔽）' : `〈${chapter.chapterTitle}〉`}
        </h1>

        <p className="text-xs text-[var(--fg-secondary)]">
          場景狀態：
          <span className="ml-1 font-medium text-[var(--fg-primary)]">
            {chapter.sceneStatus === 'approved_story_scene'
              ? '已公開正式代表劇情場景'
              : chapter.sceneStatus === 'location_reference'
                ? '僅具地點概念參考（尚無專屬章節圖）'
                : '待繪製代表性電影場景（不以無關地點圖冒充）'}
          </span>
        </p>
      </header>

      {/* Primary Scene */}
      <section aria-label="本章代表性電影場景" className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--fg-primary)]">
          <Film className={`h-4 w-4 ${accentText}`} strokeWidth={1.75} aria-hidden="true" />
          <span>代表性電影場景</span>
        </h2>

        <SpoilerVeil tier={chapter.spoilerTier} revealKey={`ch-${chapter.chapterId}`} label={`本章代表場景含${seriesLabel}劇情，已暫時收合`}>
          {primaryScene && primaryScene.imagePath ? (
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="relative aspect-video w-full overflow-hidden bg-[#0b0e14]">
                <ResponsiveImage
                  src={primaryScene.imagePath}
                  derivative={derivatives[primaryScene.imagePath] ?? null}
                  alt={primaryScene.title}
                  priority
                  sizes="(max-width: 1080px) 96vw, 1024px"
                  className={`h-full w-full ${
                    primaryScene.aspectOrientation === 'portrait' ? 'object-contain' : 'object-cover'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setActiveLightboxScene(primaryScene)}
                  className="transition-surface absolute right-3 bottom-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/25 bg-black/70 px-3 text-xs font-medium text-white backdrop-blur-xs hover:bg-black/85"
                >
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>高清放大檢視</span>
                </button>
              </div>
              <div className="space-y-1.5 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[0.7rem] font-medium text-emerald-700 dark:text-emerald-300">
                    正式劇情場
                  </span>
                  {chapter.sharedSceneFromChapterId && (
                    <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[0.7rem] text-sky-700 dark:text-sky-300">
                      跨章共用（源自 {chapter.sharedSceneFromChapterId}）
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--fg-primary)]">{primaryScene.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--fg-secondary)]">{primaryScene.caption}</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-14 text-center">
              <ImageOff className="h-8 w-8 text-[var(--fg-muted)]" strokeWidth={1.5} aria-hidden="true" />
              <p className="font-display text-base font-bold text-[var(--fg-primary)]">
                本章代表場景待繪製
              </p>
              <p className="max-w-md text-xs leading-relaxed text-[var(--fg-secondary)]">
                正史章節名已納入索引；待正式核准之電影概念圖完成後，系統將透過增量同步自動綁定，不以其他章節或未核准候選圖冒充。
              </p>
            </div>
          )}

          {alternateScenes.length > 0 && (
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-bold text-[var(--fg-primary)]">變體與補充場景</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {alternateScenes.map((altScene) => (
                  <button
                    key={altScene.id}
                    type="button"
                    onClick={() => setActiveLightboxScene(altScene)}
                    className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left hover:border-[var(--border-strong)]"
                  >
                    {altScene.imagePath && (
                      <div className="aspect-video w-full bg-[#0b0e14]">
                        <ResponsiveImage
                          src={altScene.imagePath}
                          derivative={derivatives[altScene.imagePath] ?? null}
                          alt={altScene.title}
                          sizes="(max-width: 640px) 94vw, 48vw"
                          className={`h-full w-full ${altScene.aspectOrientation === 'portrait' ? 'object-contain' : 'object-cover'}`}
                        />
                      </div>
                    )}
                    <p className="p-3 text-xs font-medium text-[var(--fg-primary)]">{altScene.title}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </SpoilerVeil>
      </section>

      {/* Linked Canon Entries */}
      {linkedEntries.length > 0 && (
        <section aria-label="本章關聯正史條目" className="space-y-3">
          <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
            關聯正史條目
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {linkedEntries.map((e) => (
              <Link
                key={e.id}
                href={`/entry/${e.id}/`}
                className="transition-surface flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 hover:border-[var(--border-strong)]"
              >
                <MonogramCard
                  id={e.id}
                  name={e.name}
                  monogram={e.monogram}
                  category={e.category}
                  group={e.group}
                  imagePath={e.imagePath}
                  assetStatus={e.assetStatus}
                  derivative={e.imagePath ? derivatives[e.imagePath] ?? null : null}
                  spoilerLocked={locked}
                  variant="card"
                />
                <div className="min-w-0">
                  <p className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">{e.id}</p>
                  <p className="font-display text-sm font-bold text-[var(--fg-primary)]">{e.name}</p>
                  <p className="truncate text-xs text-[var(--fg-secondary)]">{e.group}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Prev / Next Navigation */}
      <nav aria-label="章節上下篇導覽" className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5">
        <div className="flex flex-wrap gap-2">
          {chapter.prevHref && (
            <Link
              href={chapter.prevHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>上一篇</span>
            </Link>
          )}
          {chapter.nextHref && (
            <Link
              href={chapter.nextHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <span>下一篇</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
        <Link href={volume.href} className={`inline-flex min-h-11 items-center text-xs font-medium ${accentText} hover:underline underline-offset-4`}>
          返回 {volume.volumeLabel}《{volume.title}》目錄
        </Link>
      </nav>

      <ImageLightbox
        open={Boolean(activeLightboxScene)}
        onClose={() => setActiveLightboxScene(null)}
        title={activeLightboxScene?.title ?? ''}
        subtitle={activeLightboxScene?.chapter}
        caption={activeLightboxScene?.caption}
        badges={activeLightboxScene ? [activeLightboxScene.eraLabel] : []}
        imagePath={activeLightboxScene?.imagePath ?? null}
        nativeWidth={activeLightboxScene?.width}
        nativeHeight={activeLightboxScene?.height}
        assetStatus={activeLightboxScene?.approvalStatus === 'approved_story_scene' ? 'CANON' : 'CANDIDATE'}
        allowDownload={activeLightboxScene?.approvalStatus === 'approved_story_scene'}
        downloadFilename={activeLightboxScene?.filename}
        theme={isScifi ? 'scifi' : 'wuxia'}
      />
    </div>
  );
}
