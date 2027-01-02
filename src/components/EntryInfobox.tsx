'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { ImageDerivativeRecord, WikiEntry } from '@/lib/wiki-types';
import { MonogramCard } from './MonogramCard';
import { PillarIcon, getPillarCssColor } from './PillarIcon';
import { isTierLockedForLevel, requiredLevelLabel, useSpoilerShield } from './SpoilerProvider';
import { ImageLightbox } from './ImageLightbox';

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 border-t border-[var(--border-subtle)] py-2.5 text-sm">
      <dt className="text-[var(--fg-muted)]">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-[var(--fg-primary)]">{value}</dd>
    </div>
  );
}

interface EntryInfoboxProps {
  entry: Omit<WikiEntry, 'plainText'>;
  derivatives?: Record<string, ImageDerivativeRecord>;
}

export function EntryInfobox({ entry, derivatives = {} }: EntryInfoboxProps) {
  const { level, shouldMaskStatus } = useSpoilerShield();
  const [statusRevealed, setStatusRevealed] = useState(false);
  const [imageRevealed, setImageRevealed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [artView, setArtView] = useState<'portrait' | 'storycard'>(
    entry.imagePath ? 'portrait' : 'storycard',
  );
  const accent = getPillarCssColor(entry.category);

  const maskStatus = shouldMaskStatus(entry.era);
  const imageTier = entry.imageSpoilerTier ?? 'safe';
  const imageLocked =
    Boolean(entry.imagePath || entry.storycardPath) &&
    isTierLockedForLevel(level, imageTier) &&
    !imageRevealed;
  const lowerImg = (entry.imagePath ?? '').toLowerCase();
  const isLegacyArt = entry.assetStatus === 'LEGACY';
  const isCandidateArt = !isLegacyArt && entry.assetStatus === 'CANDIDATE';
  const isLocRef = entry.assetStatus === 'LOCATION_REFERENCE';

  const primaryLabel = isLegacyArt
    ? '歷史圖檔（LEGACY）'
    : isCandidateArt
      ? '待核准造型（私人庫）'
      : isLocRef
        ? '核定場景參考'
        : lowerImg.includes('_emblem.')
          ? '勢力徽記'
          : lowerImg.includes('_item.')
            ? '器物原圖'
            : lowerImg.includes('_concept.')
              ? entry.category === 'chronicle'
                ? '時代概念圖'
                : '概念原圖'
              : entry.category === 'location'
                ? '場景原圖'
                : entry.category === 'polity'
                  ? '勢力徽記'
                  : entry.category === 'item'
                    ? '神兵原圖'
                    : entry.category === 'martial_art'
                      ? '武學圖譜'
                      : entry.category === 'chronicle'
                        ? '時代概念圖'
                        : entry.category === 'myriad_life'
                          ? '萬靈圖鑑'
                          : entry.category === 'construct'
                            ? '造物原圖'
                            : '定妝原圖';

  const storycardTabLabel = isCandidateArt ? '候選人物志' : '故事圖鑑卡';
  const hasBothImages = Boolean(
    entry.imagePath && entry.storycardPath && entry.imagePath !== entry.storycardPath && !imageLocked,
  );
  const activeImagePath = imageLocked
    ? null
    : artView === 'storycard' && entry.storycardPath
      ? entry.storycardPath
      : entry.imagePath ?? entry.storycardPath;
  const activeIsStorycard =
    Boolean(activeImagePath) &&
    activeImagePath === entry.storycardPath &&
    (artView === 'storycard' || !hasBothImages);
  const activeFit: 'cover' | 'contain' =
    entry.imageFit === 'contain' || activeIsStorycard ? 'contain' : 'cover';

  const activeDerivative = activeImagePath ? derivatives[activeImagePath] ?? null : null;

  return (
    <aside
      aria-label="條目資料卡"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
    >
      <div className="space-y-4">
        {hasBothImages && (
          <div
            role="tablist"
            aria-label={`切換${primaryLabel}與${storycardTabLabel}`}
            className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={artView === 'portrait'}
              onClick={() => setArtView('portrait')}
              className={`transition-surface min-h-10 rounded-md px-2.5 text-xs font-medium ${
                artView === 'portrait'
                  ? 'border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'border border-transparent text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
              }`}
            >
              {primaryLabel}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={artView === 'storycard'}
              onClick={() => setArtView('storycard')}
              className={`transition-surface min-h-10 rounded-md px-2.5 text-xs font-medium ${
                artView === 'storycard'
                  ? 'border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'border border-transparent text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]'
              }`}
            >
              {storycardTabLabel}
            </button>
          </div>
        )}

        <MonogramCard
          id={entry.id}
          name={entry.name}
          monogram={entry.monogram}
          category={entry.category}
          group={entry.group}
          imagePath={activeImagePath}
          assetStatus={entry.assetStatus}
          derivative={activeDerivative}
          palette={entry.palette}
          variant="infobox"
          fit={activeFit}
          spoilerLocked={imageLocked}
          priority
          showZoomLink={Boolean(activeImagePath) && !imageLocked}
          onZoomClick={() => setLightboxOpen(true)}
        />

        {imageLocked && (
          <button
            type="button"
            onClick={() => setImageRevealed(true)}
            className="transition-surface inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>點擊揭開圖像（需「{requiredLevelLabel(imageTier)}」進度）</span>
          </button>
        )}

        {(entry.artStatus || (entry.entryCanonStatus === 'CANON' && isCandidateArt)) && (
          <div
            role="note"
            className={
              isLegacyArt
                ? 'rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-center text-xs font-medium text-[var(--fg-secondary)]'
                : 'rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-3 py-2 text-center text-xs font-medium text-[var(--accent-gold)]'
            }
          >
            {isLegacyArt
              ? `歷史封存｜${entry.artStatus}`
              : isCandidateArt
                ? `正史條目｜${entry.artStatus ?? '造型候選留存私人庫／待作者核准'}`
                : `資產標註｜${entry.artStatus}`}
          </div>
        )}

        {entry.sharedAssetWith && entry.sharedAssetWith.length > 0 && (
          <p className="text-center text-[0.7rem] text-[var(--fg-muted)]">
            共用資產：<span className="font-mono-id">{entry.assetId ?? '單檔共用'}</span>（同 {entry.sharedAssetWith.join('、')}）
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: accent }}>
            <PillarIcon category={entry.category} className="h-4 w-4" />
            <span>{entry.group}</span>
          </span>
          <span className="font-mono-id text-xs text-[var(--fg-muted)]">{entry.id}</span>
        </div>

        <dl className="divide-y-0">
          {entry.seat !== undefined && <InfoRow label="席位" value={`第 ${entry.seat} 席`} />}
          {entry.subcategory && <InfoRow label="子類別" value={entry.subcategory} />}
          {entry.canonIndex && <InfoRow label="萬靈編號" value={<span className="font-mono-id">{entry.canonIndex}</span>} />}
          {entry.codename && <InfoRow label="系統代號" value={<span className="font-mono-id">{entry.codename}</span>} />}
          {entry.modelCode && <InfoRow label="型號編號" value={<span className="font-mono-id">{entry.modelCode}</span>} />}
          {entry.englishName && <InfoRow label="英文譯名" value={entry.englishName} />}
          {entry.aliases.length > 0 && <InfoRow label="別稱" value={entry.aliases.join('、')} />}
          {entry.personaChineseName && <InfoRow label="人格定名" value={entry.personaChineseName} />}
          {entry.candidateHumanName && <InfoRow label="候選人名" value={entry.candidateHumanName} />}
          {entry.era.length > 0 && (
            <InfoRow
              label="所屬時期"
              value={
                <div className="flex flex-wrap gap-1.5">
                  {entry.era.map((e) => (
                    <span key={e} className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--fg-primary)]">
                      {e}
                    </span>
                  ))}
                </div>
              }
            />
          )}
          {entry.faction && <InfoRow label="勢力出身" value={entry.faction} />}
          {entry.region && <InfoRow label="所屬區域" value={entry.region} />}
          {entry.domain && <InfoRow label="職司領域" value={entry.domain} />}
          {entry.mechType && <InfoRow label="機關類別" value={entry.mechType} />}
          {entry.core && <InfoRow label="核心構造" value={entry.core} />}
          {entry.theme && <InfoRow label="核心主題" value={entry.theme} />}
          {entry.attributes.length > 0 && <InfoRow label="屬性" value={entry.attributes.join('、')} />}
          {entry.firstAppearance && <InfoRow label="初登場" value={entry.firstAppearance} />}
          {entry.status && (
            <InfoRow
              label="當前狀態"
              value={
                maskStatus && !statusRevealed ? (
                  <button
                    type="button"
                    onClick={() => setStatusRevealed(true)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--accent-gold)] hover:bg-[var(--accent-gold-soft)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>劇透隱藏（點擊揭開）</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{entry.status}</span>
                    {maskStatus && (
                      <button
                        type="button"
                        onClick={() => setStatusRevealed(false)}
                        className="inline-flex min-h-8 min-w-8 items-center justify-center text-xs text-[var(--fg-muted)] hover:text-[var(--fg-primary)]"
                        aria-label="重新隱藏狀態"
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                )
              }
            />
          )}
          {entry.canonStatus && <InfoRow label="核定狀態" value={entry.canonStatus} />}
          {entry.humanForm && <InfoRow label="人形基準" value={entry.humanForm} />}
          {entry.nativeScale && <InfoRow label="原生尺度" value={entry.nativeScale} />}
          {entry.canonWeapon && <InfoRow label="代表兵器" value={entry.canonWeapon} />}
          {entry.candidateProfile && <InfoRow label="候選形象" value={entry.candidateProfile} />}
          {entry.ageVol1 && <InfoRow label="卷一年齡" value={`${entry.ageVol1} 歲`} />}
          {entry.heightCm && <InfoRow label="身高基準" value={`${entry.heightCm} cm`} />}
          {entry.weightKg && <InfoRow label="體重基準" value={`${entry.weightKg} kg`} />}
          {entry.emblem && <InfoRow label="紋章圖騰" value={entry.emblem} />}
          {entry.updated && <InfoRow label="更新日期" value={<span className="tabular-nums">{entry.updated}</span>} />}
        </dl>

        {entry.palette.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <p className="mb-2 text-xs font-medium text-[var(--fg-muted)]">美術配色基準</p>
            <div className="space-y-2">
              {entry.palette.map((item, idx) => (
                <div key={`${item.hex}-${idx}`} className="flex items-center gap-2.5 text-xs">
                  <span
                    className="h-5 w-5 shrink-0 rounded border border-[var(--border-subtle)]"
                    style={{ backgroundColor: item.hex }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 truncate text-[var(--fg-secondary)]">
                    {item.role}：{item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {entry.tags.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <p className="mb-2 text-xs font-medium text-[var(--fg-muted)]">條目標籤</p>
            <div className="flex flex-wrap gap-1.5">
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--fg-secondary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <ImageLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={`${entry.name}（${entry.id}）`}
        subtitle={activeIsStorycard ? storycardTabLabel : primaryLabel}
        badges={[entry.group, entry.assetStatus ?? 'CANON']}
        imagePath={activeImagePath}
        nativeWidth={activeDerivative?.width}
        nativeHeight={activeDerivative?.height}
        assetStatus={entry.assetStatus === 'LOCATION_REFERENCE' ? 'CANON' : entry.assetStatus ?? 'CANON'}
        allowDownload={entry.assetStatus === 'CANON' || entry.assetStatus === 'LOCATION_REFERENCE'}
        downloadFilename={activeImagePath ? activeImagePath.split('/').pop() : undefined}
        theme={entry.era.some((x) => x.includes('後傳')) ? 'scifi' : 'wuxia'}
      />
    </aside>
  );
}
