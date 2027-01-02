'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, List, Maximize2, Network, RotateCcw, Search, X } from 'lucide-react';
import type { ForceGraphMethods } from 'react-force-graph-2d';
import type {
  GraphLink,
  GraphNode,
  PillarMeta,
  SpoilerTier,
  WikiAssetStatus,
  WikiCategoryKey,
} from '@/lib/wiki-types';
import { resolveAssetUrl } from '@/lib/asset-url';
import { MonogramCard } from './MonogramCard';
import { PillarIcon, getPillarCssColor } from './PillarIcon';
import { isTierLockedForLevel, useSpoilerShield } from './SpoilerProvider';

const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[420px] w-full items-center justify-center text-sm text-[var(--fg-secondary)]">
      正在載入星圖關聯網路…
    </div>
  ),
});

interface PublicGraphNode extends GraphNode {
  faction?: string;
  assetStatus?: WikiAssetStatus;
  spoilerTier?: SpoilerTier;
}

interface PublicGraphPayload {
  version: string;
  nodes: PublicGraphNode[];
  links: GraphLink[];
}

type SimNode = PublicGraphNode & { x?: number; y?: number; vx?: number; vy?: number };
type SimLink = { source: string | SimNode; target: string | SimNode; kind: 'wikilink' | 'frontmatter' };

export function RelationshipGraphClient({ pillars }: { pillars: PillarMeta[] }) {
  const { level } = useSpoilerShield();
  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
  const centeredFocusRef = useRef<string | null>(null);

  const [graph, setGraph] = useState<PublicGraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'canvas' | 'list'>('canvas');
  const [dimensions, setDimensions] = useState({ width: 900, height: 580 });
  const [visibleCategories, setVisibleCategories] = useState<Set<string>>(
    () => new Set(pillars.map((p) => p.key)),
  );
  const [eraFilter, setEraFilter] = useState<'all' | '前傳' | '正傳' | '後傳'>('all');
  const [relationFilter, setRelationFilter] = useState<'all' | 'wikilink' | 'frontmatter'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);

  // Default mobile viewports to accessible List view
  useEffect(() => {
    if (window.innerWidth < 768) {
      setViewMode('list');
    }
    const p = new URLSearchParams(window.location.search);
    const focus = p.get('focus');
    if (focus) {
      setSelectedId(focus.toUpperCase());
      centeredFocusRef.current = null;
    }
  }, []);

  // Load graph-public.json on demand
  useEffect(() => {
    fetch(resolveAssetUrl('/data/graph-public.json'))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<PublicGraphPayload>;
      })
      .then((data) => {
        setGraph(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : '無法載入關係圖譜資料');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const syncTheme = () => {
      const meta = document.querySelector('meta[name="color-scheme"]');
      const content = meta?.getAttribute('content');
      if (content === 'dark') setIsDark(true);
      else if (content === 'light') setIsDark(false);
      else setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    };
    syncTheme();
    const meta = document.querySelector('meta[name="color-scheme"]');
    const observer = new MutationObserver(syncTheme);
    if (meta) observer.observe(meta, { attributes: true, attributeFilter: ['content'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (viewMode !== 'canvas') return;
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      setDimensions({
        width: Math.max(300, el.clientWidth),
        height: Math.max(460, Math.min(680, window.innerHeight - 250)),
      });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  const filteredData = useMemo(() => {
    if (!graph) return { nodes: [] as SimNode[], links: [] as SimLink[] };
    const q = query.trim().toLowerCase();
    const nodes = graph.nodes.filter((n) => {
      if (!visibleCategories.has(n.category)) return false;
      if (eraFilter !== 'all' && !(n.era ?? []).some((e) => e.includes(eraFilter))) return false;
      if (q) {
        const locked = isTierLockedForLevel(level, n.spoilerTier ?? 'safe');
        const hay = `${n.id} ${n.name} ${n.group} ${n.faction ?? ''} ${locked ? (n.safeSummary ?? '') : n.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const nodeIds = new Set(nodes.map((n) => n.id));
    const links: SimLink[] = graph.links
      .filter((l) => {
        if (relationFilter !== 'all' && l.kind !== relationFilter) return false;
        return nodeIds.has(String(l.source)) && nodeIds.has(String(l.target));
      })
      .map((l) => ({ source: String(l.source), target: String(l.target), kind: l.kind }));
    const simNodes: SimNode[] = nodes.map((n): SimNode => ({ ...n }));
    return { nodes: simNodes, links };
  }, [graph, visibleCategories, eraFilter, relationFilter, query, level]);

  const selectedNode = useMemo(
    () => (selectedId && graph ? graph.nodes.find((n) => n.id === selectedId) ?? null : null),
    [selectedId, graph],
  );

  const selectedNeighbors = useMemo(() => {
    if (!selectedId || !graph) return [];
    const ids = new Set<string>();
    for (const l of graph.links) {
      const s = String(l.source);
      const t = String(l.target);
      if (s === selectedId) ids.add(t);
      if (t === selectedId) ids.add(s);
    }
    return graph.nodes.filter((n) => ids.has(n.id));
  }, [selectedId, graph]);

  const centerOnNode = useCallback((id: string) => {
    const target: SimNode | undefined = filteredData.nodes.find((n) => n.id === id);
    if (target && fgRef.current && target.x !== undefined && target.y !== undefined) {
      fgRef.current.centerAt(target.x, target.y, 600);
      fgRef.current.zoom(2.6, 600);
      centeredFocusRef.current = id;
    }
  }, [filteredData.nodes]);

  const toggleCategory = (key: string) => {
    setVisibleCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-7 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[var(--fg-primary)] sm:text-3xl">
            全景關係圖譜
          </h1>
          <p className="text-xs text-[var(--fg-secondary)] sm:text-sm">
            按需載入公開關聯網路；支援年代、分類、關係類型篩選，手機與鍵盤讀者可直接切換清單總覽。
          </p>
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="檢視模式切換">
          <button
            type="button"
            aria-pressed={viewMode === 'canvas'}
            onClick={() => setViewMode('canvas')}
            className={`transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
              viewMode === 'canvas'
                ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]'
            }`}
          >
            <Network className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>星圖畫布</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={`transition-surface inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
              viewMode === 'list'
                ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]'
            }`}
          >
            <List className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>清單總覽</span>
          </button>
        </div>
      </header>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋節點名稱、ID 或勢力…"
              aria-label="搜尋關係圖譜節點"
              className="min-h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-9 text-xs text-[var(--fg-primary)] focus:border-[var(--border-strong)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1" role="group" aria-label="圖譜時代篩選">
              {(['all', '前傳', '正傳', '後傳'] as const).map((er) => (
                <button
                  key={er}
                  type="button"
                  aria-pressed={eraFilter === er}
                  onClick={() => setEraFilter(er)}
                  className={`min-h-9 rounded-lg border px-2.5 font-medium ${
                    eraFilter === er
                      ? 'border-[var(--border-strong)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-secondary)]'
                  }`}
                >
                  {er === 'all' ? '全部時代' : er}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1" role="group" aria-label="連線類型篩選">
              {[
                { k: 'all' as const, l: '全部連線' },
                { k: 'wikilink' as const, l: '正文引用' },
                { k: 'frontmatter' as const, l: '屬性關聯' },
              ].map((rel) => (
                <button
                  key={rel.k}
                  type="button"
                  aria-pressed={relationFilter === rel.k}
                  onClick={() => setRelationFilter(rel.k)}
                  className={`min-h-9 rounded-lg border px-2.5 ${
                    relationFilter === rel.k
                      ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--fg-primary)] font-medium'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-secondary)]'
                  }`}
                >
                  {rel.l}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="分類節點開關">
          {pillars.map((p) => {
            const active = visibleCategories.has(p.key);
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(p.key)}
                className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-[0.7rem] font-medium transition-opacity ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--fg-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--fg-muted)] opacity-60'
                }`}
              >
                <span style={{ color: getPillarCssColor(p.key) }}>
                  <PillarIcon category={p.key} className="h-3 w-3" />
                </span>
                <span>{p.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setVisibleCategories(new Set(pillars.map((p) => p.key)));
              setEraFilter('all');
              setRelationFilter('all');
              setQuery('');
            }}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 text-[0.7rem] text-[var(--accent-gold)]"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            <span>重設</span>
          </button>
        </div>

        <p aria-live="polite" className="text-xs text-[var(--fg-muted)] tabular-nums">
          {loading ? '正在載入圖譜資料…' : error ? `載入失敗：${error}` : `目前顯示 ${filteredData.nodes.length} 個節點、${filteredData.links.length} 條關聯`}
        </p>
      </div>

      {/* Main Content Grid (Canvas or List + Optional Selected Node Summary Panel) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <div ref={containerRef} className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {loading ? (
            <div className="flex min-h-[420px] items-center justify-center text-sm text-[var(--fg-secondary)]">
              正在讀取星圖…
            </div>
          ) : error ? (
            <div className="flex min-h-[300px] items-center justify-center p-6 text-sm text-[var(--private-crimson)]">
              無法載入關係圖譜：{error}
            </div>
          ) : viewMode === 'list' ? (
            <div className="max-h-[680px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {filteredData.nodes.length === 0 ? (
                <p className="p-8 text-center text-sm text-[var(--fg-muted)]">無符合篩選條件的節點</p>
              ) : (
                filteredData.nodes.map((node) => {
                  const locked = isTierLockedForLevel(level, node.spoilerTier ?? 'safe');
                  const active = selectedId === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        active ? 'bg-[var(--accent-gold-soft)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-id text-[0.68rem] text-[var(--fg-muted)]">{node.id}</span>
                          <span className="text-[0.68rem]" style={{ color: getPillarCssColor(node.category as WikiCategoryKey) }}>
                            {node.group}
                          </span>
                        </div>
                        <p className="mt-0.5 font-display text-sm font-bold text-[var(--fg-primary)]">
                          {node.name}
                        </p>
                        <p className="truncate text-xs text-[var(--fg-secondary)]">
                          {locked ? (node.safeSummary ?? '依閱讀進度遮蔽') : node.summary}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-[var(--bg-canvas)] px-2 py-0.5 font-mono-id text-[0.68rem] text-[var(--fg-muted)]">
                        {node.degree}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="relative">
              <ForceGraph2D
                ref={fgRef}
                width={dimensions.width}
                height={dimensions.height}
                graphData={filteredData}
                backgroundColor={isDark ? '#11161e' : '#f7f3ea'}
                nodeLabel={(n) => {
                  const node = n as SimNode;
                  return `${node.name} (${node.id})`;
                }}
                nodeColor={(n) => (n as SimNode).color}
                nodeVal={(n) => Math.max(3, Math.sqrt(((n as SimNode).degree || 1) * 4))}
                linkColor={() => (isDark ? 'rgba(197,160,89,0.28)' : 'rgba(120,90,40,0.25)')}
                linkWidth={(l) => ((l as SimLink).kind === 'wikilink' ? 1.4 : 0.8)}
                onNodeClick={(n) => {
                  const node = n as SimNode;
                  setSelectedId(node.id);
                  if (fgRef.current && node.x !== undefined && node.y !== undefined) {
                    fgRef.current.centerAt(node.x, node.y, 450);
                    fgRef.current.zoom(2.4, 450);
                  }
                }}
                onEngineStop={() => {
                  if (selectedId && centeredFocusRef.current !== selectedId) {
                    centerOnNode(selectedId);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fgRef.current?.zoomToFit(450, 48)}
                aria-label="重設視角（縮放至全圖可見）"
                className="absolute right-3 bottom-3 inline-flex min-h-10 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-3 text-xs font-medium text-[var(--fg-primary)] backdrop-blur-xs hover:text-[var(--accent-gold)]"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>重設視角</span>
              </button>
            </div>
          )}
        </div>

        {/* Selected Node Summary Panel */}
        <aside aria-label="節點摘要面板" className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          {selectedNode ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono-id text-xs text-[var(--accent-gold)]">{selectedNode.id}</p>
                  <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">{selectedNode.name}</h2>
                  <p className="text-xs text-[var(--fg-secondary)]">{selectedNode.group}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="清除選取節點"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <MonogramCard
                id={selectedNode.id}
                name={selectedNode.name}
                monogram={selectedNode.monogram}
                category={selectedNode.category}
                group={selectedNode.group}
                imagePath={selectedNode.imagePath}
                assetStatus={selectedNode.assetStatus}
                spoilerLocked={isTierLockedForLevel(level, selectedNode.spoilerTier ?? 'safe')}
                variant="drawer"
              />

              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                {isTierLockedForLevel(level, selectedNode.spoilerTier ?? 'safe')
                  ? (selectedNode.safeSummary ?? '此條目含較後劇情，已依閱讀進度收合詳細摘要。')
                  : selectedNode.summary}
              </p>

              <Link
                href={`/entry/${selectedNode.id}/`}
                className="transition-surface flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-gold-soft)] px-4 text-xs font-medium text-[var(--accent-gold)] hover:opacity-90"
              >
                <span>開啟完整條目頁面</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>

              {selectedNeighbors.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <p className="text-xs font-medium text-[var(--fg-muted)]">一跳關聯（{selectedNeighbors.length}）</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNeighbors.slice(0, 16).map((nb) => (
                      <button
                        key={nb.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(nb.id);
                          centeredFocusRef.current = null;
                          if (viewMode === 'canvas') centerOnNode(nb.id);
                        }}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[0.7rem] text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                      >
                        {nb.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center text-xs text-[var(--fg-muted)]">
              <Network className="h-6 w-6 opacity-50" strokeWidth={1.5} aria-hidden="true" />
              <p>點選星圖節點或清單項目，即可檢視摘要與一跳關聯。</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
