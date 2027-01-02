'use client';

import type { ReactNode } from 'react';
import type { SpoilerTier, WikiHastNode } from '@/lib/wiki-types';
import { WikiLinkChip, type EntrySummaryLite } from './WikiLinkChip';
import { SpoilerVeil } from './SpoilerVeil';

interface HastRendererProps {
  nodes: WikiHastNode[];
  entryMap: Record<string, EntrySummaryLite>;
}

const TIER_LABELS: Record<string, string> = {
  prequel: '含前傳劇情細節（已收合）',
  main: '含正傳劇情細節（已收合）',
  sequel: '含後傳劇情細節（已收合）',
  endgame: '含終卷關鍵細節（已收合）',
};

function renderNode(
  node: WikiHastNode,
  key: string,
  entryMap: Record<string, EntrySummaryLite>,
): ReactNode {
  if (node.type === 'text') {
    return node.value;
  }

  const tag = node.tagName;
  const props = node.properties ?? {};

  if (tag === 'wikilink') {
    const targetId = String(props.dataId ?? '').toUpperCase();
    const label = String(props.dataLabel ?? targetId);
    return <WikiLinkChip key={key} targetId={targetId} label={label} target={entryMap[targetId]} />;
  }

  const children = node.children.map((child, idx) => renderNode(child, `${key}-${idx}`, entryMap));

  if (tag === 'li') {
    const itemTier = props.dataSpoilerTier as SpoilerTier | undefined;
    if (
      itemTier === 'prequel' ||
      itemTier === 'main' ||
      itemTier === 'sequel' ||
      itemTier === 'endgame'
    ) {
      return (
        <li key={key}>
          <SpoilerVeil tier={itemTier} inline label={TIER_LABELS[itemTier]}>
            {children}
          </SpoilerVeil>
        </li>
      );
    }
    return <li key={key}>{children}</li>;
  }

  if (tag === 'a') {
    const href = typeof props.href === 'string' ? props.href : '#';
    const isExternal = /^https?:\/\//i.test(href);
    return (
      <a
        key={key}
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="text-[var(--accent-gold)] underline underline-offset-4 hover:opacity-85"
      >
        {children}
      </a>
    );
  }

  switch (tag) {
    case 'p':
      return <p key={key}>{children}</p>;
    case 'ul':
      return <ul key={key}>{children}</ul>;
    case 'ol':
      return (
        <ol key={key} className="my-3 list-decimal space-y-2 pl-6">
          {children}
        </ol>
      );
    case 'strong':
      return <strong key={key}>{children}</strong>;
    case 'em':
      return <em key={key}>{children}</em>;
    case 'code':
      return <code key={key}>{children}</code>;
    case 'pre':
      return (
        <pre
          key={key}
          className="my-4 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm"
        >
          {children}
        </pre>
      );
    case 'blockquote':
      return <blockquote key={key}>{children}</blockquote>;
    case 'h3':
      return <h3 key={key}>{children}</h3>;
    case 'h4':
      return (
        <h4 key={key} className="mt-4 font-display text-base font-bold">
          {children}
        </h4>
      );
    case 'hr':
      return <hr key={key} className="my-6 border-[var(--border-subtle)]" />;
    case 'br':
      return <br key={key} />;
    case 'table':
      return (
        <div key={key} className="my-4 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">{children}</table>
        </div>
      );
    case 'thead':
      return (
        <thead key={key} className="bg-[var(--bg-elevated)]">
          {children}
        </thead>
      );
    case 'tbody':
      return <tbody key={key}>{children}</tbody>;
    case 'tr':
      return (
        <tr key={key} className="border-t border-[var(--border-subtle)]">
          {children}
        </tr>
      );
    case 'th':
      return (
        <th key={key} className="px-3 py-2 font-medium text-[var(--fg-primary)]">
          {children}
        </th>
      );
    case 'td':
      return (
        <td key={key} className="px-3 py-2 text-[var(--fg-secondary)]">
          {children}
        </td>
      );
    default:
      return <span key={key}>{children}</span>;
  }
}

export function HastRenderer({ nodes, entryMap }: HastRendererProps) {
  return <>{nodes.map((node, i) => renderNode(node, `n-${i}`, entryMap))}</>;
}
