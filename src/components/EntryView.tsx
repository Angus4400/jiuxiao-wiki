'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, EyeOff, Film, Images, Link2, Lock, Maximize2, Network, Swords } from 'lucide-react';
import type {
  ArtifactVisual,
  ImageDerivativeRecord,
  SceneItem,
  WikiCategoryKey,
  WikiEntry,
} from '@/lib/wiki-types';
import type { LocalGraphDTO } from '@/lib/wiki-dto';
import { EntryInfobox } from './EntryInfobox';
import { HastRenderer } from './HastRenderer';
import { SpoilerVeil } from './SpoilerVeil';
import { LocalMiniGraph } from './LocalMiniGraph';
import { PillarIcon, getPillarCssColor } from './PillarIcon';
import { getCategoryQueryValue } from '@/lib/wiki-constants';
import { ResponsiveImage } from './ResponsiveImage';
import { ImageLightbox } from './ImageLightbox';
import { BookmarkButton } from './BookmarkButton';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';
import type { EntrySummaryLite } from './WikiLinkChip';

interface EntryViewProps {
  entry: Omit<WikiEntry, 'plainText'>;
  siblings: Array<{ id: string; name: string; seat?: number }>;
  entryMap: Record<string, EntrySummaryLite>;
  graph: LocalGraphDTO;
  authorMode: boolean;
  relatedArtifacts?: ArtifactVisual[];
  relatedScenes?: SceneItem[];
  derivatives?: Record<string, ImageDerivativeRecord>;
}

export function EntryView({
  entry,
  siblings,
  entryMap,
  graph,
  authorMode,
  relatedArtifacts = [],
  relatedScenes = [],
  derivatives = {},
}: EntryViewProps) {
  const { level } = useSpoilerShield();
  const [galleryLightbox, setGalleryLightbox] = useState<{
    title: string;
    caption?: string;
    imagePath: string;
    allowDownload: boolean;
    badge: string;
  } | null>(null);

  const accent = getPillarCssColor(entry.category);
  const isScifi = entry.era.some((e) => e.includes('後傳'));
  const badgeFallback =
    entry.assetStatus === 'CANDIDATE'
      ? '造型候選留存私人庫／待作者核准'
      : entry.assetStatus === 'LEGACY'
        ? '歷史封存舊圖'
        : entry.assetStatus === 'LOCATION_REFERENCE'
          ? '核定場景參考'
          : '造型延伸圖鑑';

  return (
    <div data-era-theme={isScifi ? 'scifi' : 'wuxia'} className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Breadcrumb */}
      <nav aria-label="麵包屑導覽" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-[var(--fg-secondary)] sm:text-sm">
        <Link href="/" className="inline-flex min-h-9 items-center gap-1 rounded-md pr-1 hover:text-[var(--accent-gold)]">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>首頁</span>
        </Link>
        <span aria-hidden="true" className="text-[var(--fg-muted)]">/</span>
        <Link
          href={`/?category=${getCategoryQueryValue(entry.category)}`}
          style={{ color: accent }}
          className="font-medium underline-offset-4 hover:underline"
        >
          {entry.group}
        </Link>
        <span aria-hidden="true" className="text-[var(--fg-muted)]">/</span>
        <span className="font-medium text-[var(--fg-primary)]">{entry.name}</span>
      </nav>

      {/* Single-mount responsive 3-column layout (zero duplicate EntryInfobox or LocalMiniGraph!) */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[230px_minmax(0,1fr)_320px]">
        {/* Left Rail: TOC & Pillar Index (Desktop) */}
        <aside aria-label="條目導覽與同組索引" className="hidden xl:block">
          <div className="sticky top-24 space-y-6">
            {entry.sections.length > 0 && (
              <nav aria-label="本篇目錄" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="mb-3 font-display text-sm font-bold text-[var(--fg-primary)]">本篇目錄</p>
                <ul className="space-y-1.5 text-sm">
                  {entry.sections.map((sec) => (
                    <li key={sec.id}>
                      <a href={`#${sec.id}`} className="block rounded px-2 py-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]">
                        {sec.title}
                      </a>
                    </li>
                  ))}
                  {entry.gallery && entry.gallery.length > 0 && (
                    <li>
                      <a href="#extended-gallery" className="block rounded px-2 py-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]">
                        延伸圖鑑（{entry.gallery.length}）
                      </a>
                    </li>
                  )}
                  <li>
                    <a href="#backlinks-section" className="block rounded px-2 py-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]">
                      反向連結（{entry.backlinks.length}）
                    </a>
                  </li>
                </ul>
              </nav>
            )}

            <nav aria-label={`${entry.group}條目索引`} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="mb-3 inline-flex items-center gap-1.5 font-display text-sm font-bold" style={{ color: accent }}>
                <PillarIcon category={entry.category} className="h-4 w-4" />
                <span>{entry.group}</span>
              </p>
              <ul className="max-h-[420px] space-y-1 overflow-y-auto text-sm">
                {siblings.map((sib) => {
                  const isCurrent = sib.id === entry.id;
                  return (
                    <li key={sib.id}>
                      <Link
                        href={`/entry/${sib.id}/`}
                        prefetch={false}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-surface ${
                          isCurrent
                            ? 'bg-[var(--accent-gold-soft)] font-medium text-[var(--accent-gold)]'
                            : 'text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
                        }`}
                      >
                        <span className="truncate">{sib.name}</span>
                        {sib.seat !== undefined && (
                          <span className="tabular-nums text-xs text-[var(--fg-muted)]">{sib.seat}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        </aside>

        {/* Right Rail (single mount! Appears FIRST on mobile, col 3 on xl desktop) */}
        <div className="order-1 xl:order-3">
          <div className="space-y-5 xl:sticky xl:top-24">
            <EntryInfobox entry={entry} derivatives={derivatives} />
            <LocalMiniGraph centerId={entry.id} centerName={entry.name} graph={graph} />
          </div>
        </div>

        {/* Center Article */}
        <article className="order-2 min-w-0">
          <header className="mb-6 border-b border-[var(--border-subtle)] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono-id rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--fg-secondary)]">
                  {entry.id}
                </span>
                <span className="inline-flex items-center gap-1 font-medium" style={{ color: accent }}>
                  <PillarIcon category={entry.category} className="h-3.5 w-3.5" />
                  <span>{entry.group}</span>
                </span>
                {entry.era.map((era) => (
                  <span key={era} className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--fg-secondary)]">
                    {era}
                  </span>
                ))}
                {entry.artStatus && (
                  <span
                    className={
                      entry.assetStatus === 'LEGACY'
                        ? 'rounded border border-slate-500/40 bg-slate-500/10 px-2 py-0.5 font-medium text-[var(--fg-secondary)]'
                        : 'rounded border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-2 py-0.5 font-medium text-[var(--accent-gold)]'
                    }
                  >
                    {entry.artStatus}
                  </span>
                )}
              </div>
              <BookmarkButton
                id={entry.id}
                title={entry.name}
                href={`/entry/${entry.id}/`}
                kind="entry"
                era={entry.era[0]}
                trackLastRead
              />
            </div>

            <h1 className="mt-3 font-display text-[clamp(1.9rem,1.5rem+1.6vw,2.75rem)] font-black leading-tight text-[var(--fg-primary)]">
              {entry.name}
            </h1>

            {(entry.aliases.length > 0 || entry.codename || entry.englishName || entry.modelCode) && (
              <p className="mt-2 text-sm text-[var(--fg-secondary)]">
                {[
                  entry.codename ? `代號 ${entry.codename}` : null,
                  entry.modelCode ? `型號 ${entry.modelCode}` : null,
                  entry.englishName ?? null,
                  entry.aliases.length > 0 ? `別稱：${entry.aliases.join('、')}` : null,
                ]
                  .filter(Boolean)
                  .join('　')}
              </p>
            )}

            {entry.epigraph && (
              <blockquote className="mt-4 border-l-2 border-[var(--accent-gold)] pl-4 font-display text-base leading-relaxed text-[var(--fg-secondary)] sm:text-lg">
                {entry.epigraph}
              </blockquote>
            )}
          </header>

          {/* Public Sections */}
          <div className="space-y-8">
            {entry.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="mb-3 border-b border-[var(--border-subtle)] pb-2 font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
                  {section.title}
                </h2>
                <SpoilerVeil
                  tier={section.spoilerTier}
                  revealKey={`entry-${entry.id}-${section.id}`}
                  label={
                    section.spoilerTier === 'endgame'
                      ? `「${section.title}」含終卷或不可撤銷紅線劇透`
                      : section.spoilerTier === 'sequel'
                        ? `「${section.title}」含後傳劇情細節`
                        : section.spoilerTier === 'main'
                          ? `「${section.title}」含正傳核心劇情資訊`
                          : `「${section.title}」含前傳劇情資訊`
                  }
                >
                  <div className="wiki-prose">
                    <HastRenderer nodes={section.children} entryMap={entryMap} />
                  </div>
                </SpoilerVeil>
              </section>
            ))}
          </div>

          {/* Inline Extended Gallery (accurate role/status labels, NO hardcoded candidate badge) */}
          {entry.gallery && entry.gallery.length > 0 && (
            <section
              id="extended-gallery"
              aria-labelledby="extended-gallery-heading"
              className="mt-10 scroll-mt-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <h2 id="extended-gallery-heading" className="inline-flex items-center gap-2 font-display text-lg font-bold text-[var(--fg-primary)] sm:text-xl">
                  <Images className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>延伸形態與造型圖鑑</span>
                </h2>
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg-secondary)]">
                  {entry.artStatus ?? badgeFallback}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {entry.gallery.map((img) => {
                  const roleBadge = img.roleLabel ?? badgeFallback;
                  return (
                    <figure key={img.filename} className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                      <div className="relative bg-[var(--bg-canvas)]">
                        <ResponsiveImage
                          src={img.imagePath}
                          derivative={derivatives[img.imagePath] ?? null}
                          alt={`${img.title}（${roleBadge}）`}
                          sizes="(max-width: 768px) 94vw, 380px"
                          className="h-auto max-h-[460px] w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryLightbox({
                              title: img.title,
                              caption: img.caption,
                              imagePath: img.imagePath,
                              allowDownload:
                                entry.assetStatus === 'CANON' ||
                                entry.assetStatus === 'LOCATION_REFERENCE',
                              badge: roleBadge,
                            })
                          }
                          aria-label={`放大檢視「${img.title}」`}
                          className="transition-surface absolute top-2 right-2 inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:text-[var(--accent-gold)]"
                        >
                          <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>放大</span>
                        </button>
                      </div>
                      <figcaption className="flex flex-1 flex-col gap-1.5 border-t border-[var(--border-subtle)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[var(--fg-primary)]">{img.title}</span>
                          <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[0.7rem] text-[var(--fg-secondary)]">
                            {roleBadge}
                          </span>
                        </div>
                        {img.caption && <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">{img.caption}</p>}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          )}

          {/* Author Private Mode Section */}
          {authorMode && entry.privateSections && entry.privateSections.length > 0 && (
            <section aria-label="作者私密區" className="mt-10 rounded-xl border border-[var(--private-crimson)] bg-[var(--private-bg)] p-5">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-[var(--private-crimson)] px-2.5 py-0.5 text-xs font-bold text-[var(--private-crimson)]">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>作者私密區</span>
                </span>
              </div>
              <div className="space-y-5">
                {entry.privateSections.map((psec) => (
                  <div key={psec.id}>
                    <h3 className="mb-2 font-display text-lg font-bold text-[var(--fg-primary)]">{psec.title}</h3>
                    <div className="wiki-prose">
                      <HastRenderer nodes={psec.children} entryMap={entryMap} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related Weapons & Artifacts */}
          {relatedArtifacts.length > 0 && (
            <section aria-labelledby="related-artifacts-heading" className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="related-artifacts-heading" className="inline-flex items-center gap-2 font-display text-base font-bold text-[var(--fg-primary)] sm:text-lg">
                  <Swords className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>隨身佩兵／核心信物圖鑑</span>
                </h2>
                <Link href="/codex/?category=artifact" className="text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline">
                  瀏覽完整器物圖鑑
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedArtifacts.map((item) => (
                  <div key={item.id} className="flex items-start gap-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryLightbox({
                          title: item.title,
                          caption: item.caption,
                          imagePath: item.imagePath,
                          allowDownload: true,
                          badge: item.groupLabel,
                        })
                      }
                      aria-label={`放大檢視「${item.title}」`}
                      className="group relative aspect-square w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                    >
                      <ResponsiveImage
                        src={item.imagePath}
                        derivative={derivatives[item.imagePath] ?? null}
                        alt={`${item.title}（${item.ownerLabel}）器物圖鑑`}
                        sizes="80px"
                        className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                      />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <h3 className="font-display text-sm font-bold text-[var(--fg-primary)]">{item.title}</h3>
                        <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[0.7rem] text-[var(--fg-secondary)]">{item.eraLabel}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">{item.caption}</p>
                      {item.linkedEntryId && item.linkedEntryId !== entry.id && (
                        <Link href={`/entry/${item.linkedEntryId}/`} prefetch={false} className="text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline">
                          查看器物詳情（{item.linkedEntryId}）
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related Cinematic Scenes (SHIELDED by SpoilerProvider!) */}
          {relatedScenes.length > 0 && (
            <section aria-labelledby="related-scenes-heading" className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="related-scenes-heading" className="inline-flex items-center gap-2 font-display text-base font-bold text-[var(--fg-primary)] sm:text-lg">
                  <Film className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>關聯電影場景畫廊（{relatedScenes.length}）</span>
                </h2>
                <Link href="/scenes/" className="text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline">
                  瀏覽完整場景畫廊
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedScenes.map((scene) => {
                  if (!scene.imagePath) return null;
                  const locked = isTierLockedForLevel(level, scene.spoilerTier);
                  const isSciFiScene = scene.theme === 'scifi';
                  return (
                    <Link
                      key={scene.id}
                      href={`/scenes/?era=${scene.era}&scene=${encodeURIComponent(scene.id)}`}
                      className={`transition-surface group flex flex-col overflow-hidden rounded-lg border bg-[var(--bg-canvas)] ${
                        isSciFiScene
                          ? 'border-[var(--scifi-border)] hover:border-[var(--scifi-border-strong)]'
                          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-[#0b0e14]">
                        {locked ? (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[var(--bg-elevated)] p-3 text-center text-xs text-[var(--fg-secondary)]">
                            <EyeOff className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                            <span>場景畫面已依閱讀進度遮蔽</span>
                          </div>
                        ) : (
                          <ResponsiveImage
                            src={scene.imagePath}
                            derivative={derivatives[scene.imagePath] ?? null}
                            alt={`${scene.title}（${scene.eraLabel}）`}
                            sizes="(max-width: 640px) 94vw, 380px"
                            className={`h-full w-full ${
                              scene.aspectOrientation === 'portrait' ? 'object-contain' : 'object-cover'
                            } transition-transform duration-300 group-hover:scale-[1.03]`}
                          />
                        )}
                      </div>
                      <div className="space-y-0.5 p-3">
                        <p className={`text-[0.7rem] font-medium ${isSciFiScene ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'}`}>
                          {[scene.eraLabel, locked ? '章節已遮蔽' : scene.chapter].filter(Boolean).join(' · ')}
                        </p>
                        <p className="truncate font-display text-sm font-bold text-[var(--fg-primary)]">
                          {locked ? '（劇情場景已遮蔽）' : scene.title}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Sources Metadata */}
          {entry.sources.length > 0 && (
            <section aria-label="正史出處依據" className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h2 className="mb-2 font-display text-sm font-bold text-[var(--fg-primary)]">正史出處依據</h2>
              <ul className="space-y-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
                {entry.sources.map((src) => (
                  <li key={src}>{src}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Backlinks */}
          <section id="backlinks-section" aria-labelledby="backlinks-heading" className="mt-10 scroll-mt-24 border-t border-[var(--border-subtle)] pt-8">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 id="backlinks-heading" className="inline-flex items-center gap-2 font-display text-xl font-bold text-[var(--fg-primary)]">
                <Link2 className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                <span>反向連結（誰提到此條目）</span>
              </h2>
              <Link href={`/graph/?focus=${encodeURIComponent(entry.id)}`} className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline">
                <Network className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>圖譜檢視</span>
              </Link>
            </div>

            {entry.backlinks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 text-sm text-[var(--fg-muted)]">
                目前尚無其他公開條目透過雙括號連結直接引用「{entry.name}」。
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {entry.backlinks.map((bl) => {
                  const blColor = getPillarCssColor(bl.sourceCategory as WikiCategoryKey);
                  return (
                    <Link
                      key={bl.sourceId}
                      href={`/entry/${bl.sourceId}/`}
                      prefetch={false}
                      className="transition-surface flex flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-[var(--fg-primary)]">{bl.sourceName}</span>
                        <span className="font-mono-id text-xs" style={{ color: blColor }}>{bl.sourceId}</span>
                      </div>
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--fg-secondary)]">{bl.snippet}</p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </article>
      </div>

      <ImageLightbox
        open={Boolean(galleryLightbox)}
        onClose={() => setGalleryLightbox(null)}
        title={galleryLightbox?.title ?? ''}
        caption={galleryLightbox?.caption}
        badges={galleryLightbox ? [galleryLightbox.badge] : []}
        imagePath={galleryLightbox?.imagePath ?? null}
        assetStatus={galleryLightbox?.allowDownload ? 'CANON' : 'CANDIDATE'}
        allowDownload={Boolean(galleryLightbox?.allowDownload)}
        downloadFilename={galleryLightbox?.imagePath.split('/').pop()}
        theme={isScifi ? 'scifi' : 'wuxia'}
      />
    </div>
  );
}
