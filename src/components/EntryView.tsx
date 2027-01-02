'use client';

import Link from 'next/link';
import { ArrowLeft, Film, Images, Link2, Lock, Maximize2, Network, Swords } from 'lucide-react';
import type { ArtifactVisual, GraphData, SceneItem, WikiCategoryKey, WikiEntry } from '@/lib/wiki-types';
import { EntryInfobox } from './EntryInfobox';
import { HastRenderer } from './HastRenderer';
import { SpoilerVeil } from './SpoilerVeil';
import { LocalMiniGraph } from './LocalMiniGraph';
import { PillarIcon, getPillarCssColor } from './PillarIcon';
import { getCategoryQueryValue } from '@/lib/wiki-constants';
import type { EntrySummaryLite } from './WikiLinkChip';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

function resolveAssetSrc(imagePath: string): string {
  const raw = imagePath.startsWith('/') ? `${BASE_PATH}${imagePath}` : imagePath;
  return encodeURI(raw);
}

interface EntryViewProps {
  entry: WikiEntry;
  siblings: Array<{ id: string; name: string; seat?: number }>;
  entryMap: Record<string, EntrySummaryLite>;
  graph: GraphData;
  authorMode: boolean;
  relatedArtifacts?: ArtifactVisual[];
  relatedScenes?: SceneItem[];
}

export function EntryView({
  entry,
  siblings,
  entryMap,
  graph,
  authorMode,
  relatedArtifacts = [],
  relatedScenes = [],
}: EntryViewProps) {
  const accent = getPillarCssColor(entry.category);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Breadcrumb */}
      <nav aria-label="麵包屑導覽" className="mb-5 flex flex-wrap items-center gap-2 text-sm text-[var(--fg-secondary)]">
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-md pr-2 text-[var(--fg-secondary)] hover:text-[var(--accent-gold)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>返回萬世藏經閣</span>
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

      {/* Desktop 3-Column Encyclopedia Layout / Mobile Single Column */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[240px_minmax(0,1fr)_320px]">
        {/* Left Rail: TOC & Pillar Index (Desktop only) */}
        <aside aria-label="條目導覽與同組索引" className="hidden xl:block">
          <div className="sticky top-24 space-y-6">
            {entry.sections.length > 0 && (
              <nav aria-label="本篇目錄" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="mb-3 font-display text-sm font-bold text-[var(--fg-primary)]">本篇目錄</p>
                <ul className="space-y-1.5 text-sm">
                  {entry.sections.map((sec) => (
                    <li key={sec.id}>
                      <a
                        href={`#${sec.id}`}
                        className="block rounded px-2 py-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
                      >
                        {sec.title}
                      </a>
                    </li>
                  ))}
                  {entry.gallery && entry.gallery.length > 0 && (
                    <li>
                      <a
                        href="#extended-gallery"
                        className="block rounded px-2 py-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
                      >
                        延伸圖鑑（{entry.gallery.length}）
                      </a>
                    </li>
                  )}
                  <li>
                    <a
                      href="#backlinks-section"
                      className="block rounded px-2 py-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
                    >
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
              <ul className="space-y-1 text-sm">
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

        {/* Center Article */}
        <article className="min-w-0">
          <header className="mb-6 border-b border-[var(--border-subtle)] pb-5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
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

          {/* Mobile collapsible Infobox */}
          <EntryInfobox entry={entry} mobileOnly />

          {/* Public Sections */}
          <div className="space-y-8">
            {entry.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="mb-3 border-b border-[var(--border-subtle)] pb-2 font-display text-xl font-bold text-[var(--fg-primary)] sm:text-2xl">
                  {section.title}
                </h2>
                <SpoilerVeil
                  tier={section.spoilerTier}
                  label={
                    section.spoilerTier === 'endgame'
                      ? `「${section.title}」含終卷或不可撤銷紅線劇透`
                      : `「${section.title}」含正傳核心劇情資訊`
                  }
                >
                  <div className="wiki-prose">
                    <HastRenderer nodes={section.children} entryMap={entryMap} />
                  </div>
                </SpoilerVeil>
              </section>
            ))}
          </div>

          {/* Inline Extended Gallery (e.g. 冷油影衛 M08 / M09 / M10) */}
          {entry.gallery && entry.gallery.length > 0 && (
            <section
              id="extended-gallery"
              aria-labelledby="extended-gallery-heading"
              className="mt-10 scroll-mt-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <h2
                  id="extended-gallery-heading"
                  className="inline-flex items-center gap-2 font-display text-lg font-bold text-[var(--fg-primary)] sm:text-xl"
                >
                  <Images className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>延伸圖鑑</span>
                </h2>
                <span className="rounded border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--accent-gold)]">
                  {entry.artStatus ?? '造型候選／待作者裁決'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {entry.gallery.map((img) => {
                  const src = resolveAssetSrc(img.imagePath);
                  const altText = `${img.title}（${entry.artStatus ?? '造型候選／待作者裁決'}）`;
                  return (
                    <figure
                      key={img.filename}
                      className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    >
                      <div className="relative bg-[var(--bg-canvas)]">
                        <img
                          src={src}
                          alt={altText}
                          className="h-auto max-h-[460px] w-full object-contain"
                          loading="lazy"
                          decoding="async"
                        />
                        <a
                          href={src}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`在新分頁開啟「${img.title}」高畫質原圖`}
                          title="檢視高畫質原圖"
                          className="transition-surface absolute top-2 right-2 inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/90 px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-gold)]"
                        >
                          <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>檢視原圖</span>
                        </a>
                      </div>
                      <figcaption className="flex flex-1 flex-col gap-1.5 border-t border-[var(--border-subtle)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[var(--fg-primary)]">
                            {img.title}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {img.roleLabel && (
                              <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[0.7rem] text-[var(--fg-secondary)]">
                                {img.roleLabel}
                              </span>
                            )}
                            <span className="rounded border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[0.7rem] font-medium text-[var(--accent-gold)]">
                              造型候選／待作者裁決
                            </span>
                          </div>
                        </div>
                        {img.caption && (
                          <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                            {img.caption}
                          </p>
                        )}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          )}

          {/* Author Private Mode Section (STRICTLY only rendered if NEXT_PUBLIC_AUTHOR_MODE=true at build time) */}
          {authorMode && entry.privateSections && entry.privateSections.length > 0 && (
            <section
              aria-label="作者私密區"
              className="mt-10 rounded-xl border border-[var(--private-crimson)] bg-[var(--private-bg)] p-5"
            >
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-[var(--private-crimson)] px-2.5 py-0.5 text-xs font-bold text-[var(--private-crimson)]">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>作者私密區</span>
                </span>
                <span className="text-xs text-[var(--fg-secondary)]">
                  此區塊僅於本地 NEXT_PUBLIC_AUTHOR_MODE=true 時呈現，公開建置絕不輸出。
                </span>
              </div>
              <div className="space-y-5">
                {entry.privateSections.map((psec) => (
                  <div key={psec.id}>
                    <h3 className="mb-2 font-display text-lg font-bold text-[var(--fg-primary)]">
                      {psec.title}
                    </h3>
                    <div className="wiki-prose">
                      <HastRenderer nodes={psec.children} entryMap={entryMap} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related Weapons & Artifacts Preview Cards */}
          {relatedArtifacts.length > 0 && (
            <section
              aria-labelledby="related-artifacts-heading"
              className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="related-artifacts-heading"
                  className="inline-flex items-center gap-2 font-display text-base font-bold text-[var(--fg-primary)] sm:text-lg"
                >
                  <Swords className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>隨身佩兵／核心信物圖鑑</span>
                </h2>
                <Link
                  href="/#artifact-gallery"
                  className="text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline"
                >
                  瀏覽完整器物圖鑑
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedArtifacts.map((item) => {
                  const src = resolveAssetSrc(item.imagePath);
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                    >
                      <a
                        href={src}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`在新分頁開啟「${item.title}」高畫質原圖`}
                        className="group relative aspect-square w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                      >
                        <img
                          src={src}
                          alt={`${item.title}（${item.ownerLabel}）官方器物定妝圖`}
                          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                          decoding="async"
                        />
                        <span
                          className="absolute right-1 bottom-1 inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--bg-surface)]/85 text-[var(--fg-primary)] opacity-80 group-hover:text-[var(--accent-gold)]"
                          aria-hidden="true"
                        >
                          <Maximize2 className="h-3 w-3" strokeWidth={1.75} />
                        </span>
                      </a>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <h3 className="font-display text-sm font-bold text-[var(--fg-primary)] sm:text-base">
                            {item.title}
                          </h3>
                          <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[0.7rem] text-[var(--fg-secondary)]">
                            {item.eraLabel}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                          {item.caption}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                          <a
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-[var(--fg-muted)] underline-offset-4 hover:text-[var(--accent-gold)] hover:underline"
                          >
                            檢視原圖
                          </a>
                          {item.linkedEntryId && item.linkedEntryId !== entry.id && (
                            <Link
                              href={`/entry/${item.linkedEntryId}/`}
                              prefetch={false}
                              className="font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline"
                            >
                              查看器物詳情（{item.linkedEntryId}）
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Related Cinematic Scenes Gallery Strip */}
          {relatedScenes.length > 0 && (
            <section
              aria-labelledby="related-scenes-heading"
              className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="related-scenes-heading"
                  className="inline-flex items-center gap-2 font-display text-base font-bold text-[var(--fg-primary)] sm:text-lg"
                >
                  <Film className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>關聯電影場景畫廊（{relatedScenes.length}）</span>
                </h2>
                <Link
                  href="/scenes/"
                  className="text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline"
                >
                  瀏覽完整場景畫廊
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedScenes.map((scene) => {
                  if (!scene.imagePath) return null;
                  const src = resolveAssetSrc(scene.imagePath);
                  const isSciFi = scene.theme === 'scifi';
                  return (
                    <Link
                      key={scene.id}
                      href={`/scenes/?era=${scene.era}&scene=${encodeURIComponent(scene.id)}`}
                      className={`transition-surface group flex flex-col overflow-hidden rounded-lg border bg-[var(--bg-canvas)] ${
                        isSciFi
                          ? 'border-[var(--scifi-border)] hover:border-[var(--scifi-border-strong)]'
                          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="aspect-video w-full overflow-hidden bg-black/20">
                        <img
                          src={src}
                          alt={`${scene.title}（${scene.eraLabel}）`}
                          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <div className="space-y-0.5 p-3">
                        <p className={`text-[0.7rem] font-medium ${isSciFi ? 'text-[var(--scifi-accent)]' : 'text-[var(--accent-gold)]'}`}>
                          {[scene.eraLabel, scene.chapter].filter(Boolean).join(' · ')}
                        </p>
                        <p className="truncate font-display text-sm font-bold text-[var(--fg-primary)]">
                          {scene.title}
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

          {/* Automatic Backlinks Section */}
          <section
            id="backlinks-section"
            aria-labelledby="backlinks-heading"
            className="mt-10 scroll-mt-24 border-t border-[var(--border-subtle)] pt-8"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 id="backlinks-heading" className="inline-flex items-center gap-2 font-display text-xl font-bold text-[var(--fg-primary)]">
                <Link2 className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
                <span>反向連結（誰提到此條目）</span>
              </h2>
              <Link
                href={`/graph/?focus=${encodeURIComponent(entry.id)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline"
              >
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
                        <span className="font-display text-base font-bold text-[var(--fg-primary)]">
                          {bl.sourceName}
                        </span>
                        <span className="font-mono-id text-xs" style={{ color: blColor }}>
                          {bl.sourceId}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                        {bl.snippet}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mobile Local Mini-Graph */}
          <div className="mt-8 xl:hidden">
            <LocalMiniGraph centerId={entry.id} centerName={entry.name} graph={graph} />
          </div>
        </article>

        {/* Right Rail: Infobox & Local Mini-Graph (Desktop only) */}
        <div className="hidden xl:block">
          <div className="sticky top-24 space-y-5">
            <EntryInfobox entry={entry} />
            <LocalMiniGraph centerId={entry.id} centerName={entry.name} graph={graph} />
          </div>
        </div>
      </div>
    </div>
  );
}
