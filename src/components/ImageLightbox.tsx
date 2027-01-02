'use client';

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { resolveAssetUrl } from '@/lib/asset-url';
import type { WikiAssetStatus } from '@/lib/wiki-types';

export interface LightboxSurfaceTab {
  key: string;
  label: string;
  imagePath: string | null;
  width?: number;
  height?: number;
  statusLabel?: string;
  aspectHint?: number; // e.g., spine ratio
}

export interface ImageLightboxProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  caption?: string;
  badges?: string[];
  imagePath: string | null;
  nativeWidth?: number;
  nativeHeight?: number;
  assetStatus?: WikiAssetStatus;
  allowDownload?: boolean;
  downloadFilename?: string;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  surfaces?: LightboxSurfaceTab[];
  activeSurfaceKey?: string;
  onSurfaceChange?: (key: string) => void;
  footerAction?: ReactNode;
  theme?: 'wuxia' | 'scifi';
}

export function ImageLightbox({
  open,
  onClose,
  title,
  subtitle,
  caption,
  badges = [],
  imagePath,
  nativeWidth,
  nativeHeight,
  assetStatus = 'CANON',
  allowDownload = false,
  downloadFilename,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  surfaces,
  activeSurfaceKey,
  onSurfaceChange,
  footerAction,
  theme = 'wuxia',
}: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<'fit' | 'native'>('fit');
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(null);

  const activeSurface = surfaces?.find((s) => s.key === activeSurfaceKey);
  const effectivePath = surfaces ? activeSurface?.imagePath ?? null : imagePath;
  const effectiveNativeW = (surfaces ? activeSurface?.width : nativeWidth) ?? naturalDims?.w;
  const effectiveNativeH = (surfaces ? activeSurface?.height : nativeHeight) ?? naturalDims?.h;
  const resolvedHdUrl = effectivePath ? resolveAssetUrl(effectivePath) : '';
  const displayUrl =
    resolvedHdUrl && retryCount > 0
      ? `${resolvedHdUrl}${resolvedHdUrl.includes('?') ? '&' : '?'}retry=${retryCount}`
      : resolvedHdUrl;

  const canDownload = Boolean(allowDownload && effectivePath && assetStatus === 'CANON');

  const resetView = useCallback(() => {
    setZoom(1);
    setFitMode('fit');
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    resetView();
    setLoadFailed(false);
    setImgLoaded(false);
    setNaturalDims(null);
  }, [effectivePath, resetView]);

  // Open / close native modal <dialog> cleanly and restore focus on close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [open]);

  // Keyboard shortcuts while open
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && hasPrev && onPrev) {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight' && hasNext && onNext) {
        e.preventDefault();
        onNext();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setFitMode('fit');
        setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        e.preventDefault();
        setFitMode('fit');
        setZoom((z) => {
          const next = Math.max(0.5, Number((z - 0.25).toFixed(2)));
          if (next <= 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, hasPrev, hasNext, onPrev, onNext, resetView]);

  const handleToggleNative = () => {
    if (fitMode === 'native') {
      resetView();
    } else {
      setFitMode('native');
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    }
  };

  // Standard cross-browser pointer drag panning (no scroll-axis-lock)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (fitMode !== 'native' && zoom <= 1) return;
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    setOffset({
      x: dragState.current.origX + (e.clientX - dragState.current.startX),
      y: dragState.current.origY + (e.clientY - dragState.current.startY),
    });
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragState.current.active) {
      dragState.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
    }
  };

  // Safari backdrop-click fallback alongside closedby="any"
  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const accentBorder =
    theme === 'scifi' ? 'border-[var(--sequel-border)]' : 'border-[var(--border-strong)]';
  const accentText =
    theme === 'scifi' ? 'text-[var(--sequel-ice)]' : 'text-[var(--accent-gold)]';

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="lightbox-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        openerRef.current?.focus();
        onClose();
      }}
      onClick={handleDialogClick}
      className="m-auto h-[94dvh] w-[min(96vw,1480px)] max-w-none overflow-hidden rounded-2xl border bg-[#0b0e14]/98 p-0 text-[#f1ece2] shadow-2xl backdrop:bg-black/82 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className={`flex flex-wrap items-center justify-between gap-3 border-b ${accentBorder} px-4 py-3 sm:px-5`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {badges.map((b, i) => (
                  <span
                    key={`${b}-${i}`}
                    className={`rounded border px-2 py-0.5 text-[0.7rem] font-medium ${accentBorder} ${accentText}`}
                  >
                    {b}
                  </span>
                ))}
                {subtitle && <span className="text-xs text-[#b5b0a6]">{subtitle}</span>}
              </div>
              <h2
                id="lightbox-dialog-title"
                className="mt-1 truncate font-display text-base font-bold tracking-wide text-[#f6f1e7] sm:text-lg"
              >
                {title}
              </h2>
            </div>

            {/* Zoom & action toolbar */}
            <div className="flex flex-wrap items-center gap-1.5">
              {effectivePath && !loadFailed && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode('fit');
                      setZoom((z) => {
                        const n = Math.max(0.5, Number((z - 0.25).toFixed(2)));
                        if (n <= 1) setOffset({ x: 0, y: 0 });
                        return n;
                      });
                    }}
                    aria-label="縮小圖片"
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#f1ece2] hover:bg-white/15"
                  >
                    <ZoomOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleNative}
                    aria-label={fitMode === 'native' ? '切回符合視窗' : '切換 100% 原始像素'}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-[#f1ece2] hover:bg-white/15"
                  >
                    {fitMode === 'native' ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>適應視窗</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>100%</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode('fit');
                      setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
                    }}
                    aria-label="放大圖片"
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#f1ece2] hover:bg-white/15"
                  >
                    <ZoomIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  {(zoom !== 1 || fitMode === 'native' || offset.x !== 0 || offset.y !== 0) && (
                    <button
                      type="button"
                      onClick={resetView}
                      aria-label="重設檢視"
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#f1ece2] hover:bg-white/15"
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
              {canDownload && (
                <a
                  href={resolvedHdUrl}
                  download={downloadFilename ?? undefined}
                  className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-medium text-[#f6f1e7] hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">下載原圖</span>
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉預覽燈箱"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Optional 4-surface tabs for book covers */}
          {surfaces && surfaces.length > 0 && (
            <div
              role="tablist"
              aria-label="書衣四面切換"
              className="flex items-center gap-2 overflow-x-auto border-b border-white/10 bg-black/30 px-4 py-2 sm:px-5"
            >
              {surfaces.map((s) => {
                const isActive = s.key === activeSurfaceKey;
                return (
                  <button
                    key={s.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSurfaceChange?.(s.key)}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                      isActive
                        ? `${accentBorder} bg-white/15 text-white`
                        : 'border-white/10 bg-white/5 text-[#c8c2b7] hover:bg-white/10'
                    }`}
                  >
                    <span>{s.label}</span>
                    {!s.imagePath && (
                      <span className="text-[0.65rem] text-amber-300">待補</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Main Stage */}
          <div
            ref={viewportRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={`relative flex flex-1 touch-none select-none items-center justify-center overflow-hidden bg-[#07090d] p-3 sm:p-6 ${
              fitMode === 'native' || zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {hasPrev && onPrev && (
              <button
                type="button"
                onClick={onPrev}
                aria-label="上一張"
                className="absolute top-1/2 left-2 z-20 inline-flex min-h-12 min-w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-xs hover:bg-black/85 sm:left-4"
              >
                <ChevronLeft className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}

            {hasNext && onNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="下一張"
                className="absolute top-1/2 right-2 z-20 inline-flex min-h-12 min-w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-xs hover:bg-black/85 sm:right-4"
              >
                <ChevronRight className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}

            {!effectivePath ? (
              <div className="flex max-w-md flex-col items-center gap-2 rounded-xl border border-dashed border-white/20 bg-white/5 px-8 py-12 text-center">
                <p className="font-display text-base font-bold text-[#f1ece2]">
                  {activeSurface?.statusLabel ?? '待補正式裝幀／圖檔'}
                </p>
                <p className="text-xs leading-relaxed text-[#b5b0a6]">
                  目前尚未核准對應官方母檔，本系統不臆造或以其他版本代圖。
                </p>
              </div>
            ) : loadFailed ? (
              <div className="flex max-w-md flex-col items-center gap-3 rounded-xl border border-amber-400/35 bg-amber-950/25 px-8 py-10 text-center">
                <p className="text-sm font-medium text-amber-200">高畫質圖檔載入失敗</p>
                <p className="text-xs text-[#d6cec2]">請檢查網絡連線後重試；此狀態代表載入逾時或錯誤，並非缺圖。</p>
                <button
                  type="button"
                  onClick={() => {
                    setLoadFailed(false);
                    setRetryCount((c) => c + 1);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-300/50 bg-amber-900/40 px-4 text-xs font-medium text-amber-100 hover:bg-amber-900/65"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>重試載入</span>
                </button>
              </div>
            ) : (
              <>
                {!imgLoaded && (
                  <p className="pointer-events-none absolute text-xs text-[#a8a298]">
                    正在載入高清母圖…
                  </p>
                )}
                <img
                  src={displayUrl}
                  alt={title}
                  onLoad={(e) => {
                    setImgLoaded(true);
                    setNaturalDims({
                      w: e.currentTarget.naturalWidth,
                      h: e.currentTarget.naturalHeight,
                    });
                  }}
                  onError={() => setLoadFailed(true)}
                  draggable={false}
                  style={{
                    transform:
                      fitMode === 'native'
                        ? `translate(${offset.x}px, ${offset.y}px)`
                        : `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                    ...(fitMode === 'native' && effectiveNativeW
                      ? { width: `${effectiveNativeW}px`, maxWidth: 'none', maxHeight: 'none' }
                      : {}),
                  }}
                  className={`transition-transform duration-100 ease-out ${
                    fitMode === 'native'
                      ? 'h-auto shrink-0'
                      : 'max-h-full max-w-full object-contain'
                  }`}
                />
              </>
            )}
          </div>

          {/* Footer caption */}
          <div className={`flex flex-wrap items-center justify-between gap-3 border-t ${accentBorder} bg-[#0b0e14] px-4 py-3 text-xs sm:px-5`}>
            <div className="min-w-0 flex-1 space-y-0.5">
              {caption && <p className="leading-relaxed text-[#d9d3c7]">{caption}</p>}
              {effectiveNativeW && effectiveNativeH && (
                <p className="font-mono-id text-[0.7rem] text-[#9b968d]">
                  原生尺寸：{effectiveNativeW} × {effectiveNativeH} px
                  {fitMode === 'native' ? '｜目前：100% 原始像素（拖移瀏覽）' : `｜檢視倍率：${Math.round(zoom * 100)}%`}
                </p>
              )}
            </div>
            {footerAction && <div className="shrink-0">{footerAction}</div>}
          </div>
        </div>
      )}
    </dialog>
  );
}
