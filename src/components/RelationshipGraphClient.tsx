'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Maximize2, Search, X, ArrowRight, RotateCcw } from 'lucide-react';
import type { ForceGraphMethods } from 'react-force-graph-2d';
import type { GraphData, GraphNode, PillarMeta, WikiCategoryKey } from '@/lib/wiki-types';
import { MonogramCard } from './MonogramCard';
import { PillarIcon, getPillarCssColor } from './PillarIcon';

const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-[var(--fg-secondary)]">
      正在載入星圖關聯網路…
    </div>
  ),
});

interface RelationshipGraphClientProps {
  graph: GraphData;
  pillars: PillarMeta[];
}

type SimNode = GraphNode & {
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
};

type SimLink = {
  source: string | SimNode;
  target: string | SimNode;
  kind: 'wikilink' | 'frontmatter';
};

function resolveEndpointId(endpoint: string | SimNode): string {
  return typeof endpoint === 'string' ? endpoint : endpoint.id;
}

export function RelationshipGraphClient({ graph, pillars }: RelationshipGraphClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [dimensions, setDimensions] = useState({ width: 900, height: 600 });
  const [visibleCategories, setVisibleCategories] = useState<Set<string>>(
    () => new Set(pillars.map((p) => p.key)),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [isDark, setIsDark] = useState(true);

  // Read active theme from meta tag or prefers-color-scheme for crisp canvas labels
  useEffect(() => {
    const syncTheme = () => {
      const meta = document.querySelector('meta[name="color-scheme"]');
      const content = meta?.getAttribute('content');
      if (content === 'dark') {
        setIsDark(true);
      } else if (content === 'light') {
        setIsDark(false);
      } else {
        setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
      }
    };
    syncTheme();

    const meta = document.querySelector('meta[name="color-scheme"]');
    const observer = new MutationObserver(syncTheme);
    if (meta) observer.observe(meta, { attributes: true, attributeFilter: ['content'] });

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', syncTheme);
    return () => {
      observer.disconnect();
      mq.removeEventListener('change', syncTheme);
    };
  }, []);

  // Measure canvas container cleanly with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDimensions({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Read ?focus=<ID> in client effect so static export stays warning-free
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const focus = params.get('focus')?.toUpperCase();
    if (focus && graph.nodes.some((n) => n.id === focus)) {
      setSelectedId(focus);
    }
  }, [graph.nodes]);

  const filteredData = useMemo(() => {
    const nodes: SimNode[] = graph.nodes
      .filter((n) => visibleCategories.has(n.category))
      .map((n) => ({ ...n }));
    const nodeIds = new Set(nodes.map((n) => n.id));
    const links: SimLink[] = graph.links
      .filter((l) => nodeIds.has(l.source) && nodeIds.has(l.target))
      .map((l) => ({ source: l.source, target: l.target, kind: l.kind }));
    return { nodes, links };
  }, [graph, visibleCategories]);

  // Precompute 1-hop neighbors for highlighting
  const neighborMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const node of graph.nodes) {
      map.set(node.id, new Set());
    }
    for (const link of graph.links) {
      map.get(link.source)?.add(link.target);
      map.get(link.target)?.add(link.source);
    }
    return map;
  }, [graph]);

  const selectedNode = useMemo(
    () => (selectedId ? graph.nodes.find((n) => n.id === selectedId) ?? null : null),
    [selectedId, graph.nodes],
  );

  const selectedNeighbors = useMemo(() => {
    if (!selectedId) return [];
    const ids = neighborMap.get(selectedId);
    if (!ids) return [];
    return graph.nodes.filter((n) => ids.has(n.id));
  }, [selectedId, neighborMap, graph.nodes]);

  const matchingSearchNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return filteredData.nodes
      .filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q) ||
          n.group.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, filteredData.nodes]);

  // Sync dialog open/close state with selectedNode
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedNode) {
      if (!dialog.open) {
        // Non-modal show() keeps the force graph canvas clickable to switch nodes smoothly
        dialog.show();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selectedNode]);

  // Gently center graph & keep isolated nodes inside view
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    const charge = fg.d3Force('charge') as unknown as { strength?: (n: number) => void } | undefined;
    if (charge && typeof charge.strength === 'function') {
      charge.strength(-175);
    }
    const linkForce = fg.d3Force('link') as unknown as { distance?: (n: number) => void } | undefined;
    if (linkForce && typeof linkForce.distance === 'function') {
      linkForce.distance(78);
    }
    const timer = setTimeout(() => {
      fgRef.current?.zoomToFit(450, 56);
    }, 350);
    return () => clearTimeout(timer);
  }, [filteredData.nodes.length, dimensions.width, dimensions.height]);

  const handleFocusNode = useCallback((nodeId: string) => {
    setSelectedId(nodeId);
    const target = filteredData.nodes.find((n) => n.id === nodeId);
    if (target && typeof target.x === 'number' && typeof target.y === 'number') {
      fgRef.current?.centerAt(target.x, target.y, 400);
      fgRef.current?.zoom(2.1, 400);
    }
    setQuery('');
  }, [filteredData.nodes]);

  const toggleCategory = (key: string) => {
    setVisibleCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        if (selectedNode && selectedNode.category === key) {
          setSelectedId(null);
        }
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const resetAll = () => {
    setVisibleCategories(new Set(pillars.map((p) => p.key)));
    setSelectedId(null);
    setQuery('');
    setTimeout(() => fgRef.current?.zoomToFit(400, 72), 120);
  };

  // Close drawer on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedId) {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-5 sm:px-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-black text-[var(--fg-primary)] sm:text-3xl">
              互動關聯圖譜
            </h1>
            <p className="mt-1 text-sm text-[var(--fg-secondary)]">
              由公開條目內文雙括號連結與關聯欄位自動生成。點擊節點即可高亮一跳鄰居並開啟摘要抽屜。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-[var(--fg-secondary)]">
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
              可見節點：{filteredData.nodes.length} ／ {graph.nodes.length}
            </span>
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
              關聯連線：{filteredData.links.length} ／ {graph.links.length}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Category Filter Toggles */}
          <div role="group" aria-label="篩選圖譜分類" className="flex flex-wrap items-center gap-2">
            {pillars.map((pillar) => {
              const active = visibleCategories.has(pillar.key);
              const accent = getPillarCssColor(pillar.key);
              return (
                <button
                  key={pillar.key}
                  type="button"
                  onClick={() => toggleCategory(pillar.key)}
                  aria-pressed={active}
                  className={`transition-surface inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${
                    active
                      ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--fg-primary)]'
                      : 'border-[var(--border-subtle)] bg-transparent text-[var(--fg-muted)] opacity-65'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: active ? pillar.accentHex : 'var(--fg-muted)' }}
                    aria-hidden="true"
                  />
                  <span>{pillar.label}</span>
                  <span className="tabular-nums text-xs" style={{ color: active ? accent : 'var(--fg-muted)' }}>
                    {pillar.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Fit Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1 sm:flex-none">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="定位節點…"
                aria-label="在圖譜中定位節點"
                className="min-h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-9 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
              {matchingSearchNodes.length > 0 && (
                <div className="absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl">
                  {matchingSearchNodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleFocusNode(n.id)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-[var(--bg-elevated)]"
                    >
                      <span className="font-medium text-[var(--fg-primary)]">{n.name}</span>
                      <span className="font-mono-id text-xs text-[var(--fg-muted)]">{n.id}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => fgRef.current?.zoomToFit(450, 72)}
              className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <Maximize2 className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <span>置中</span>
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <RotateCcw className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.75} aria-hidden="true" />
              <span>重設</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Graph Viewport + Slide-Over Drawer */}
      <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div ref={containerRef} className="h-[min(68dvh,640px)] min-h-[420px] w-full">
          {filteredData.nodes.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="font-display text-lg font-bold text-[var(--fg-primary)]">目前已隱藏所有分類節點</p>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-4 text-sm font-medium text-[var(--accent-gold)]"
              >
                顯示全部分類節點
              </button>
            </div>
          ) : (
            <ForceGraph2D
              ref={fgRef}
              width={dimensions.width}
              height={dimensions.height}
              graphData={filteredData}
              backgroundColor={isDark ? '#0D1117' : '#F5F1E8'}
              nodeId="id"
              cooldownTicks={120}
              onEngineStop={() => {
                if (!selectedId) {
                  fgRef.current?.zoomToFit(350, 72);
                }
              }}
              onBackgroundClick={() => setSelectedId(null)}
              onNodeClick={(node) => {
                const n = node as SimNode;
                setSelectedId(n.id);
              }}
              linkColor={(link) => {
                const s = resolveEndpointId((link as SimLink).source);
                const t = resolveEndpointId((link as SimLink).target);
                if (selectedId) {
                  if (s === selectedId || t === selectedId) {
                    return isDark ? 'rgba(197, 160, 89, 0.92)' : 'rgba(143, 106, 35, 0.92)';
                  }
                  return isDark ? 'rgba(236, 230, 216, 0.06)' : 'rgba(28, 25, 23, 0.08)';
                }
                return isDark ? 'rgba(197, 160, 89, 0.34)' : 'rgba(143, 106, 35, 0.34)';
              }}
              linkWidth={(link) => {
                const s = resolveEndpointId((link as SimLink).source);
                const t = resolveEndpointId((link as SimLink).target);
                if (selectedId && (s === selectedId || t === selectedId)) return 2.2;
                return 1.1;
              }}
              nodeCanvasObject={(rawNode, ctx, globalScale) => {
                const node = rawNode as SimNode;
                const x = node.x ?? 0;
                const y = node.y ?? 0;
                const isSelected = node.id === selectedId;
                const isNeighbor = selectedId ? Boolean(neighborMap.get(selectedId)?.has(node.id)) : false;
                const dimmed = Boolean(selectedId && !isSelected && !isNeighbor);
                const radius = 5.5 + Math.min(node.degree, 6) * 1.15;

                ctx.save();
                ctx.globalAlpha = dimmed ? 0.18 : 1;

                // Selected outer gold halo ring
                if (isSelected) {
                  ctx.beginPath();
                  ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
                  ctx.strokeStyle = isDark ? '#C5A059' : '#8F6A23';
                  ctx.lineWidth = 2 / Math.max(globalScale, 0.6);
                  ctx.stroke();
                } else if (isNeighbor) {
                  ctx.beginPath();
                  ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
                  ctx.strokeStyle = node.color;
                  ctx.lineWidth = 1.4 / Math.max(globalScale, 0.6);
                  ctx.stroke();
                }

                // Node body
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, Math.PI * 2);
                ctx.fillStyle = node.color;
                ctx.fill();
                ctx.lineWidth = 1.2 / Math.max(globalScale, 0.6);
                ctx.strokeStyle = isDark ? '#0D1117' : '#FBF9F4';
                ctx.stroke();

                // Always draw legible Traditional Chinese label beneath node
                const fontSize = Math.max(9.5 / Math.sqrt(Math.max(globalScale, 0.55)), 4.2);
                const label = node.name.includes('・') && dimensions.width < 520 ? node.name.split('・').at(-1) ?? node.name : node.name;
                ctx.font = `${isSelected ? '700 ' : '500 '}${fontSize}px "Noto Sans TC", "PingFang HK", sans-serif`;
                const textWidth = ctx.measureText(label).width;
                const padX = fontSize * 0.34;
                const padY = fontSize * 0.16;
                const labelY = y + radius + fontSize * 0.92;

                ctx.fillStyle = isDark ? 'rgba(13, 17, 23, 0.78)' : 'rgba(251, 249, 244, 0.85)';
                ctx.fillRect(
                  x - textWidth / 2 - padX,
                  labelY - fontSize * 0.62 - padY,
                  textWidth + padX * 2,
                  fontSize + padY * 1.4,
                );

                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = isSelected
                  ? isDark
                    ? '#F5DC9B'
                    : '#6B4E14'
                  : isDark
                    ? '#ECE6D8'
                    : '#1C1917';
                ctx.fillText(label, x, labelY - fontSize * 0.05);

                ctx.restore();
              }}
              nodePointerAreaPaint={(rawNode, color, ctx) => {
                const node = rawNode as SimNode;
                const x = node.x ?? 0;
                const y = node.y ?? 0;
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(x, y, 14, 0, Math.PI * 2);
                ctx.fill();
              }}
            />
          )}
        </div>

        {/* Slide-Over Summary Drawer */}
        <dialog
          ref={dialogRef}
          aria-label={selectedNode ? `${selectedNode.name} 節點摘要` : '節點摘要'}
          className="graph-drawer pointer-events-none"
        >
          {selectedNode && (
            <div className="pointer-events-auto absolute right-0 bottom-0 left-0 max-h-[62dvh] overflow-y-auto rounded-t-2xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:top-0 sm:left-auto sm:max-h-none sm:w-[360px] sm:rounded-t-none sm:rounded-l-2xl sm:border-t-0 sm:border-l">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-medium"
                    style={{ color: getPillarCssColor(selectedNode.category as WikiCategoryKey) }}
                  >
                    <PillarIcon category={selectedNode.category as WikiCategoryKey} className="h-3.5 w-3.5" />
                    <span>{selectedNode.group}</span>
                  </span>
                  <span className="ml-2 font-mono-id text-xs text-[var(--fg-muted)]">{selectedNode.id}</span>
                  <h2 className="mt-1 font-display text-xl font-bold text-[var(--fg-primary)]">
                    {selectedNode.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="關閉節點摘要"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <MonogramCard
                id={selectedNode.id}
                name={selectedNode.name}
                monogram={selectedNode.monogram}
                category={selectedNode.category as WikiCategoryKey}
                group={selectedNode.group}
                imagePath={selectedNode.imagePath}
                variant="drawer"
              />

              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                {selectedNode.summary}
              </p>

              {selectedNode.era.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedNode.era.map((e) => (
                    <span key={e} className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--fg-secondary)]">
                      {e}
                    </span>
                  ))}
                </div>
              )}

              <Link
                href={`/entry/${selectedNode.id}/`}
                prefetch={false}
                className="transition-surface mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-4 text-sm font-bold text-[var(--accent-gold)] hover:opacity-90"
              >
                <span>閱讀完整條目</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>

              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <p className="mb-2 text-xs font-medium text-[var(--fg-muted)]">
                  一跳關聯條目（{selectedNeighbors.length}）
                </p>
                {selectedNeighbors.length === 0 ? (
                  <p className="text-xs text-[var(--fg-muted)]">此節點目前於公開正史內文無直接連結。</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNeighbors.map((nb) => (
                      <button
                        key={nb.id}
                        type="button"
                        onClick={() => handleFocusNode(nb.id)}
                        className="transition-surface inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: nb.color }}
                          aria-hidden="true"
                        />
                        <span>{nb.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </dialog>
      </div>
    </div>
  );
}
