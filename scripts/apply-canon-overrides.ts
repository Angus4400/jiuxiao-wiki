import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import type { Root, Element, Text, RootContent, ElementContent } from 'hast';
import type {
  GraphData,
  SpoilerTier,
  WikiEntry,
  WikiHastNode,
  WikiIndex,
  WikiOutgoingLink,
  WikiSection,
} from '../src/lib/wiki-types';

const OVERRIDES_DIR = path.join(process.cwd(), 'data', 'canon-overrides');
const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const INDEX_PATH = path.join(DATA_DIR, 'wiki-index.json');
const GRAPH_PATH = path.join(DATA_DIR, 'graph-data.json');

const WIKILINK_RE = /\[\[([A-Za-z0-9_-]+)(?:[|\uE000]([^\]]+))?\]\]/g;

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: false })
  .use(rehypeSanitize);

function toWikiHast(node: RootContent | ElementContent, tier: SpoilerTier): WikiHastNode | null {
  if (node.type === 'text') {
    const val = (node as Text).value;
    if (!val) return null;
    // Split inline [[ID|label]] links into clickable span tokens recognized by HastRenderer
    if (!WIKILINK_RE.test(val)) {
      WIKILINK_RE.lastIndex = 0;
      return { type: 'text', value: val };
    }
    WIKILINK_RE.lastIndex = 0;
    const parts: WikiHastNode[] = [];
    let last = 0;
    for (const m of val.matchAll(WIKILINK_RE)) {
      const start = m.index ?? 0;
      if (start > last) parts.push({ type: 'text', value: val.slice(last, start) });
      const targetId = m[1].toUpperCase();
      const label = (m[2] ?? targetId).trim();
      parts.push({
        type: 'element',
        tagName: 'wikilink',
        properties: {
          dataId: targetId,
          dataLabel: label,
          dataSpoilerTier: tier,
        },
        children: [{ type: 'text', value: label }],
      });
      last = start + m[0].length;
    }
    if (last < val.length) parts.push({ type: 'text', value: val.slice(last) });
    return parts.length === 1 ? parts[0] : { type: 'element', tagName: 'span', children: parts };
  }
  if (node.type === 'element') {
    const el = node as Element;
    const children: WikiHastNode[] = [];
    for (const ch of el.children ?? []) {
      const converted = toWikiHast(ch, tier);
      if (converted) children.push(converted);
    }
    const props: Record<string, string | string[] | number | boolean | undefined> = {};
    for (const [k, v] of Object.entries(el.properties ?? {})) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || Array.isArray(v)) {
        props[k] = v as string | string[] | number | boolean;
      }
    }
    return {
      type: 'element',
      tagName: el.tagName,
      ...(Object.keys(props).length > 0 ? { properties: props } : {}),
      children,
    };
  }
  return null;
}

async function mdToHast(md: string, tier: SpoilerTier): Promise<WikiHastNode[]> {
  // Replace pipe inside [[ID|label]] before remark-gfm parses tables so cells aren't split
  const safeMd = md.replace(/\[\[([A-Za-z0-9_-]+)\|([^\]]+)\]\]/g, '[[$1\uE000$2]]');
  const tree = processor.runSync(processor.parse(safeMd)) as Root;
  const out: WikiHastNode[] = [];
  for (const ch of tree.children ?? []) {
    const c = toWikiHast(ch, tier);
    if (c) out.push(c);
  }
  return out;
}

function getPlain(nodes: WikiHastNode[]): string {
  const parts: string[] = [];
  const walk = (n: WikiHastNode) => {
    if (n.type === 'text') parts.push(n.value);
    else if (n.children) n.children.forEach(walk);
  };
  nodes.forEach(walk);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function collectLinks(nodes: WikiHastNode[], out: Array<{ targetId: string; label: string; contextText: string }>) {
  const walk = (n: WikiHastNode, ctx: string) => {
    if (n.type === 'element') {
      if (n.tagName === 'wikilink' && typeof n.properties?.dataId === 'string') {
        const id = n.properties.dataId;
        out.push({
          targetId: id.toUpperCase(),
          label: String(n.properties?.dataLabel ?? id),
          contextText: ctx.slice(0, 110),
        });
        return;
      }
      const nextCtx = getPlain([n]);
      for (const ch of n.children ?? []) walk(ch, nextCtx || ctx);
    }
  };
  for (const n of nodes) walk(n, getPlain([n]));
}

function splitSectionsWithSpoiler(rawBody: string): Array<{ title: string; body: string; spoilerTier: SpoilerTier }> {
  const lines = rawBody.replace(/\r\n/g, '\n').split('\n');
  const sections: Array<{ title: string; body: string; spoilerTier: SpoilerTier }> = [];
  let pendingTier: SpoilerTier | null = null;
  let curTitle: string | null = null;
  let curTier: SpoilerTier = 'safe';
  let buf: string[] = [];

  const flush = () => {
    const body = buf.join('\n').trim();
    if (curTitle && body) {
      sections.push({ title: curTitle, body, spoilerTier: curTier });
    }
  };

  for (const line of lines) {
    const dir = line.match(/<!--\s*spoiler\s*:\s*(safe|prequel|main|sequel|endgame)\s*-->/i);
    if (dir) {
      pendingTier = dir[1].toLowerCase() as SpoilerTier;
      continue;
    }
    const h2 = line.match(/^##\s+(.*?)\s*$/);
    if (h2) {
      flush();
      curTitle = h2[1].trim();
      curTier = pendingTier ?? 'safe';
      pendingTier = null;
      buf = [];
      continue;
    }
    buf.push(line);
  }
  flush();
  return sections;
}

function makeSlug(title: string, idx: number): string {
  const clean = title.replace(/[（）()・｜：:\s]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return clean ? `sec-${idx + 1}-${clean}` : `sec-${idx + 1}`;
}

async function main() {
  const index: WikiIndex = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
  const graph: GraphData = JSON.parse(await readFile(GRAPH_PATH, 'utf8'));
  const entryMap = new Map<string, WikiEntry>(index.entries.map((e) => [e.id.toUpperCase(), e]));

  let files: string[] = [];
  try {
    files = (await readdir(OVERRIDES_DIR)).filter((f) => f.endsWith('.md')).sort();
  } catch {
    console.log('無 data/canon-overrides/ 覆蓋檔，略過。');
    return;
  }

  let applied = 0;
  let held = 0;
  const legacyIds = new Set<string>();
  const legacyArchived: WikiEntry[] = [];

  for (const file of files) {
    const raw = await readFile(path.join(OVERRIDES_DIR, file), 'utf8');
    const parsed = matter(raw);
    const data = parsed.data as Record<string, unknown>;
    const vis = typeof data.visibility === 'string' ? data.visibility.trim().toLowerCase() : '';
    const id = String(data.id ?? path.basename(file, '.md')).toUpperCase();
    if (vis === 'legacy') {
      legacyIds.add(id);
      const existing = entryMap.get(id);
      if (existing) legacyArchived.push(existing);
      held++;
      console.warn(`[LEGACY archive] ${file} removed from public index (AR-01)`);
      continue;
    }
    if (vis !== 'public') {
      held++;
      console.warn(`[HOLD override] ${file} visibility=${vis || 'missing'}`);
      continue;
    }
    const target = entryMap.get(id);
    if (!target) {
      console.warn(`[SKIP override] 找不到條目 ID: ${id}`);
      continue;
    }

    const rawSecs = splitSectionsWithSpoiler(parsed.content);
    const newSections: WikiSection[] = [];
    const extractedLinks: Array<{ targetId: string; label: string; contextText: string }> = [];
    const plainParts: string[] = [];

    for (let i = 0; i < rawSecs.length; i++) {
      const s = rawSecs[i];
      const children = await mdToHast(s.body, s.spoilerTier);
      collectLinks(children, extractedLinks);
      plainParts.push(getPlain(children));
      newSections.push({
        id: makeSlug(s.title, i),
        title: s.title,
        spoilerTier: s.spoilerTier,
        isPrivate: false,
        children,
      });
    }

    target.sections = newSections;
    if (typeof data.safe_summary === 'string' && data.safe_summary.trim()) {
      target.safeSummary = data.safe_summary.trim();
      target.summary = data.safe_summary.trim();
    }
    if (typeof data.status === 'string' && data.status.trim()) {
      target.status = data.status.trim();
    }
    if (typeof data.first_appearance === 'string' && data.first_appearance.trim()) {
      target.firstAppearance = data.first_appearance.trim();
    }
    if (typeof data.art_status === 'string' && data.art_status.trim()) {
      target.artStatus = data.art_status.trim();
    }
    if (data.entry_canon_status === 'CANON' || data.entry_canon_status === 'LEGACY') {
      target.entryCanonStatus = data.entry_canon_status;
    }
    if (Array.isArray(data.era) && data.era.length > 0) {
      target.era = data.era.map(String);
    }

    // Rebuild outgoing links cleanly for overridden entry
    const seenOut = new Set<string>();
    const outgoing: WikiOutgoingLink[] = [];
    for (const lnk of extractedLinks) {
      if (lnk.targetId === id || seenOut.has(lnk.targetId)) continue;
      seenOut.add(lnk.targetId);
      const t = entryMap.get(lnk.targetId);
      outgoing.push({
        targetId: lnk.targetId,
        label: t ? t.name : lnk.label,
        exists: Boolean(t),
      });
    }
    target.outgoingLinks = outgoing;
    target.plainText = plainParts.join(' ').slice(0, 4000);
    applied++;
  }

  // Archive legacy entries privately (never in public repo) and drop them from public index/graph
  const authorMode = process.env.NEXT_PUBLIC_AUTHOR_MODE === 'true';
  if (!authorMode && legacyIds.size > 0) {
    if (legacyArchived.length > 0) {
      try {
        const privPath = path.join(process.cwd(), '.private-review', 'legacy-archive.json');
        await writeFile(privPath, JSON.stringify({ entries: legacyArchived }, null, 2) + '\n', 'utf8');
      } catch {
        // Ignore if .private-review is absent in CI
      }
    }
    index.entries = index.entries.filter((e) => !legacyIds.has(e.id.toUpperCase()));
    index.totalEntries = index.entries.length;
    for (const lid of legacyIds) entryMap.delete(lid);
    for (const e of index.entries) {
      e.outgoingLinks = (e.outgoingLinks ?? []).filter((o) => !legacyIds.has(o.targetId.toUpperCase()));
      e.backlinks = (e.backlinks ?? []).filter((b) => !legacyIds.has(b.sourceId.toUpperCase()));
    }
    graph.nodes = graph.nodes.filter((n) => !legacyIds.has(n.id.toUpperCase()));
    graph.links = graph.links.filter(
      (l) => !legacyIds.has(String(l.source).toUpperCase()) && !legacyIds.has(String(l.target).toUpperCase()),
    );
    // Recompute pillar & era counts accurately
    const byPillar = new Map<string, number>();
    const byEra = new Map<string, number>();
    for (const p of index.pillars) byPillar.set(p.key, 0);
    for (const er of index.eras) byEra.set(er.era, 0);
    for (const e of index.entries) {
      byPillar.set(e.category, (byPillar.get(e.category) ?? 0) + 1);
      for (const er of e.era ?? []) byEra.set(er, (byEra.get(er) ?? 0) + 1);
    }
    index.pillars = index.pillars.map((p) => ({ ...p, count: byPillar.get(p.key) ?? 0 }));
    index.eras = index.eras.map((er) => ({ ...er, count: byEra.get(er.era) ?? 0 }));
  }

  // Ensure EVERY entry has a safeSummary & clean spoiler tiers for graph sync
  for (const e of index.entries) {
    if (!e.safeSummary) {
      // Check if summary mentions spoiler-sensitive endgame words
      const hasLegacyOrEndgame = e.assetStatus === 'LEGACY' || e.id === 'CHAR_100';
      if (hasLegacyOrEndgame) {
        e.safeSummary = '歷史封存條目（非現行正史）。';
      } else if (e.era?.some((x) => x.includes('後傳')) && /(?:鎖骨銀絲|四代體|倒台|軟禁|斷臂卡門|第三席|馬格納斯|蚩尤|十二具)/.test(e.summary)) {
        e.safeSummary = `${e.name}（${e.group}）— 涉及後傳劇情細節，請切換閱讀進度檢視完整簡介。`;
      } else {
        e.safeSummary = e.summary;
      }
    }
    // Sync graph node summaries
    const gNode = graph.nodes.find((n) => n.id.toUpperCase() === e.id.toUpperCase());
    if (gNode) {
      gNode.summary = e.summary;
      gNode.safeSummary = e.safeSummary;
      gNode.era = e.era;
    }
  }

  // Rebuild graph links for overridden entries without duplicating edges
  const overrideIds = new Set(files.map((f) => path.basename(f, '.md').toUpperCase()));
  const edgeKeys = new Set<string>();
  const nextLinks: GraphData['links'] = [];
  for (const l of graph.links) {
    const s = String(l.source);
    const t = String(l.target);
    const pair = [s, t].sort().join('::');
    if (edgeKeys.has(pair)) continue;
    edgeKeys.add(pair);
    nextLinks.push(l);
  }
  for (const oid of overrideIds) {
    const src = entryMap.get(oid);
    if (!src) continue;
    for (const out of src.outgoingLinks) {
      if (!out.exists) continue;
      const pair = [src.id, out.targetId].sort().join('::');
      if (edgeKeys.has(pair)) continue;
      edgeKeys.add(pair);
      nextLinks.push({ source: src.id, target: out.targetId, kind: 'wikilink' });
    }
  }
  graph.links = nextLinks;

  // Refresh degrees
  const deg = new Map<string, number>();
  for (const l of graph.links) {
    deg.set(String(l.source), (deg.get(String(l.source)) ?? 0) + 1);
    deg.set(String(l.target), (deg.get(String(l.target)) ?? 0) + 1);
  }
  for (const n of graph.nodes) n.degree = deg.get(n.id) ?? 0;

  await writeFile(INDEX_PATH, JSON.stringify(index, null, 2) + '\n', 'utf8');
  await writeFile(GRAPH_PATH, JSON.stringify(graph, null, 2) + '\n', 'utf8');

  console.log(`=== 正史覆蓋檔編譯完成 ===`);
  console.log(`已套用：${applied} 筆｜因非 public 扣留：${held} 筆｜全站節點／連線：${graph.nodes.length}/${graph.links.length}`);
}

main().catch((err) => {
  console.error('apply-canon-overrides failed:', err);
  process.exit(1);
});
