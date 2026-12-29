import Link from 'next/link';
import { Network } from 'lucide-react';
import type { GraphData, WikiCategoryKey } from '@/lib/wiki-types';
import { getPillarAccentHex } from '@/lib/wiki-constants';

interface LocalMiniGraphProps {
  centerId: string;
  centerName: string;
  graph: GraphData;
}

export function LocalMiniGraph({ centerId, centerName, graph }: LocalMiniGraphProps) {
  const neighborIds = new Set<string>();
  for (const link of graph.links) {
    if (link.source === centerId) neighborIds.add(link.target);
    if (link.target === centerId) neighborIds.add(link.source);
  }

  const centerNode = graph.nodes.find((n) => n.id === centerId);
  const neighbors = graph.nodes.filter((n) => neighborIds.has(n.id));
  const centerColor = centerNode ? getPillarAccentHex(centerNode.category as WikiCategoryKey) : '#C5A059';

  const cx = 140;
  const cy = 110;
  const radius = neighbors.length <= 2 ? 72 : 80;

  return (
    <section
      aria-label="局部關聯星圖"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-[var(--fg-primary)]">局部關聯星圖</h2>
        <Link
          href={`/graph/?focus=${encodeURIComponent(centerId)}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-gold)] underline-offset-4 hover:underline"
        >
          <Network className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>全景圖譜</span>
        </Link>
      </div>

      {neighbors.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-6 text-center text-xs text-[var(--fg-muted)]">
          目前公開正史內文尚未建立與其他條目的直接雙向連結。
        </div>
      ) : (
        <svg viewBox="0 0 280 220" className="h-auto w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]" role="img" aria-label={`${centerName} 與其一跳關聯條目`}>
          {neighbors.map((nb, idx) => {
            const angle = (Math.PI * 2 * idx) / neighbors.length - Math.PI / 2;
            const nx = cx + Math.cos(angle) * radius;
            const ny = cy + Math.sin(angle) * (radius * 0.85);
            return (
              <line
                key={`line-${nb.id}`}
                x1={cx}
                y1={cy}
                x2={nx}
                y2={ny}
                stroke="var(--border-strong)"
                strokeWidth="1.25"
              />
            );
          })}

          {neighbors.map((nb, idx) => {
            const angle = (Math.PI * 2 * idx) / neighbors.length - Math.PI / 2;
            const nx = cx + Math.cos(angle) * radius;
            const ny = cy + Math.sin(angle) * (radius * 0.85);
            const nbColor = getPillarAccentHex(nb.category as WikiCategoryKey);
            return (
              <Link key={nb.id} href={`/entry/${nb.id}/`}>
                <g className="cursor-pointer">
                  <circle cx={nx} cy={ny} r="13" fill="var(--bg-surface)" stroke={nbColor} strokeWidth="2" />
                  <circle cx={nx} cy={ny} r="4.5" fill={nbColor} />
                  <text
                    x={nx}
                    y={ny + 24}
                    textAnchor="middle"
                    fill="var(--fg-secondary)"
                    fontSize="10"
                  >
                    {nb.name.length > 6 ? `${nb.name.slice(0, 6)}…` : nb.name}
                  </text>
                </g>
              </Link>
            );
          })}

          <g>
            <circle cx={cx} cy={cy} r="21" fill="var(--bg-surface)" stroke={centerColor} strokeWidth="2.5" />
            <circle cx={cx} cy={cy} r="16" fill="none" stroke={centerColor} strokeWidth="0.75" opacity="0.6" />
            <text
              x={cx}
              y={cy + 4}
              textAnchor="middle"
              fill={centerColor}
              fontSize="10"
              fontWeight="700"
            >
              {centerNode?.monogram.slice(0, 2) ?? centerName.slice(0, 2)}
            </text>
          </g>
        </svg>
      )}
    </section>
  );
}
