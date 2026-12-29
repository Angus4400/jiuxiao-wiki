import { readdir, readFile, mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import type { Root, Element, Text, RootContent, ElementContent } from 'hast';
import {
  buildPillarsSummary,
  getPillarAccentHex,
  getPillarLabel,
  LOCKED_ERAS,
  normalizeCategoryKey,
} from '../src/lib/wiki-constants';
import type {
  BookCover,
  BuildManifest,
  GraphData,
  GraphLink,
  GraphNode,
  MissingLinkRecord,
  PaletteEntry,
  SpoilerTier,
  WikiBacklink,
  WikiEntry,
  WikiHastNode,
  WikiIndex,
  WikiOutgoingLink,
  WikiSection,
} from '../src/lib/wiki-types';

const FORBIDDEN_PATH_SEGMENTS = [
  '09_PRIVATE_SECRETS',
  '99｜歷史封存',
  '90_CANDIDATES_WIP',
];

const KNOWN_FRONTMATTER_KEYS = [
  'id',
  'legacy_id',
  'seat',
  'model_code',
  'name',
  'english_name',
  'codename',
  'aliases',
  'persona_chinese_name',
  'candidate_human_name',
  'category',
  'subcategory',
  'canon_index',
  'group',
  'domain',
  'mech_type',
  'core',
  'era',
  'attributes',
  'theme',
  'faction',
  'region',
  'first_appearance',
  'age_vol1',
  'height_cm',
  'weight_kg',
  'human_form',
  'native_scale',
  'candidate_profile',
  'canon_weapon',
  'canon_status',
  'status',
  'visibility',
  'portrait',
  'portrait_raw',
  'storycard',
  'image',
  'palette',
  'emblem',
  'related_mechs',
  'affiliated_asi',
  'art_folder',
  'card_version',
  'tags',
  'sources',
  'updated',
];

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);

const PRIVATE_MARKER_COMMENT_RE = /<!--\s*visibility\s*:\s*private\s*-->/i;
const PRIVATE_HEADING_RE = /^#{1,6}\s+.*(?:作者私密|防劇透)/m;
const WIKILINK_RE = /\[\[([A-Za-z0-9_-]+)(?:\|([^\]]+))?\]\]/g;
const ENTRY_ID_RE = /\b((?:CHAR|BEAST|ASI|MECH|LOC|SECT|ART|ITEM|ERA|LIFE)_\d{3})\b/g;
const ENDGAME_TEXT_RE = /(?:卷八|卷九|終卷|終局|三十年後|離世|身亡|第\s*147\s*章|第\s*156\s*章|第\s*157\s*章|結局註記|永久代價)/;
const MAIN_TEXT_RE = /^(?:正傳出場|正傳紀錄|正傳依據|正傳投影|正傳時期|正傳)/;

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: false })
  .use(rehypeSanitize);

function isForbiddenDirName(segment: string): boolean {
  if (segment.startsWith('.') || segment.startsWith('_')) return true;
  return FORBIDDEN_PATH_SEGMENTS.some((forbidden) => segment.includes(forbidden));
}

async function walkMarkdownFiles(dir: string, rootDir: string, skippedFolders: Set<string>): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(rootDir, fullPath);
    if (entry.isDirectory()) {
      if (isForbiddenDirName(entry.name)) {
        skippedFolders.add(relPath);
        continue;
      }
      const nested = await walkMarkdownFiles(fullPath, rootDir, skippedFolders);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      if (isForbiddenDirName(entry.name)) continue;
      results.push(fullPath);
    }
  }
  return results.sort();
}

async function walkCanonImages(dir: string, publicRoot: string): Promise<Array<{ filename: string; webPath: string }>> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const files: Array<{ filename: string; webPath: string }> = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name.includes('90_CANDIDATES_WIP')) continue;
      const nested = await walkCanonImages(fullPath, publicRoot);
      files.push(...nested);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;
      const rel = path.relative(publicRoot, fullPath).split(path.sep).join('/');
      files.push({ filename: entry.name, webPath: `/${rel}` });
    }
  }
  return files;
}

/**
 * In-memory non-destructive preprocessor for markdown files exported directly from Google Docs
 * where YAML frontmatter may be flattened or punctuation escaped. Never writes back to /content/.
 */
function preprocessRawMarkdownInMemory(raw: string): string {
  const normalized = raw.replace(/\r\n/g, '\n');
  let rawYamlSection: string;
  let bodySection: string;

  const fmMatch = normalized.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (fmMatch) {
    rawYamlSection = fmMatch[1];
    bodySection = fmMatch[2];
  } else {
    const setextMatch = normalized.match(/^---\s*\n+(?:##\s+)?(id:\s*[^\n]+)\n+([\s\S]*)$/);
    if (!setextMatch) {
      return normalized;
    }
    rawYamlSection = setextMatch[1];
    bodySection = setextMatch[2];
  }

  const rawYaml = rawYamlSection
    .replace(/\\\[/g, '[')
    .replace(/\\\]/g, ']')
    .replace(/\\#/g, '#')
    .replace(/\\\|/g, '|')
    .replace(/\\_/g, '_');

  const lines = rawYaml.split('\n').filter((l) => l.trim().length > 0);
  const keyLineCount = lines.filter((l) => /^[a-z_][a-z0-9_]*:\s*/i.test(l.trim())).length;

  let fixedYaml = rawYaml;
  if (keyLineCount < 4) {
    // Re-expand flattened YAML block safely in memory
    const keyAlt = KNOWN_FRONTMATTER_KEYS.join('|');
    const keyRegex = new RegExp(`(?:^|\\s+)(${keyAlt}):(?=\\s|$)`, 'g');
    const items: string[] = [];
    let trailingUpdated: string | null = null;
    let blob = '';
    for (const line of lines) {
      const t = line.trim();
      if (/^[-*]\s+/.test(t)) {
        const val = t.replace(/^[-*]\s+/, '').trim();
        const upd = val.match(/^(.*?)\s+updated:\s*(\S+.*)$/);
        if (upd) {
          if (upd[1].trim()) items.push(upd[1].trim());
          trailingUpdated = upd[2].trim();
        } else {
          items.push(val);
        }
      } else {
        blob = blob ? `${blob} ${t}` : t;
      }
    }
    const matches: Array<{ key: string; start: number; valueStart: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = keyRegex.exec(blob)) !== null) {
      matches.push({ key: m[1], start: m.index + m[0].indexOf(m[1]), valueStart: m.index + m[0].length });
    }
    const out: string[] = [];
    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const next = i + 1 < matches.length ? matches[i + 1].start : blob.length;
      const val = blob.slice(cur.valueStart, next).trim();
      if (cur.key === 'palette' && /primary:|secondary:|accent:/.test(val)) {
        out.push('palette:');
        const subs = [...val.matchAll(/(primary|secondary|accent):\s*/g)];
        for (let j = 0; j < subs.length; j++) {
          const s = subs[j];
          const vs = (s.index ?? 0) + s[0].length;
          const vn = j + 1 < subs.length ? (subs[j + 1].index ?? val.length) : val.length;
          out.push(`  ${s[1]}: ${val.slice(vs, vn).trim()}`);
        }
      } else if (cur.key === 'sources') {
        out.push('sources:');
        for (const it of items) out.push(`  - ${JSON.stringify(it)}`);
        if (val) out.push(`  - ${JSON.stringify(val)}`);
      } else if (!val) {
        out.push(`${cur.key}:`);
      } else if ((val.startsWith('[') && val.endsWith(']')) || (val.startsWith('"') && val.endsWith('"'))) {
        out.push(`${cur.key}: ${val}`);
      } else if (/[:#{}&*!|>'"%@`]/.test(val)) {
        out.push(`${cur.key}: ${JSON.stringify(val)}`);
      } else {
        out.push(`${cur.key}: ${val}`);
      }
    }
    if (trailingUpdated && !matches.some((x) => x.key === 'updated')) {
      out.push(`updated: ${trailingUpdated}`);
    }
    fixedYaml = out.join('\n');
  }

  return `---\n${fixedYaml}\n---\n${bodySection}`;
}

function asString(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const str = String(value).trim();
  return str.length > 0 ? str : undefined;
}

function asStringArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  const str = String(value).trim();
  if (!str) return [];
  return str.split(/[、,，]/).map((v) => v.trim()).filter(Boolean);
}

function asPaletteEntries(raw: unknown): PaletteEntry[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const obj = raw as Record<string, unknown>;
  const mapping: Array<{ key: string; role: PaletteEntry['role'] }> = [
    { key: 'primary', role: '主色' },
    { key: 'secondary', role: '輔色' },
    { key: 'accent', role: '點綴' },
  ];
  const entries: PaletteEntry[] = [];
  for (const item of mapping) {
    const val = asString(obj[item.key]);
    if (!val) continue;
    const hexMatch = val.match(/#([0-9A-Fa-f]{6})/);
    if (!hexMatch) continue;
    entries.push({
      role: item.role,
      hex: `#${hexMatch[1].toUpperCase()}`,
      label: val,
    });
  }
  return entries;
}

function splitPrivateBody(body: string): { publicBody: string; privateBody: string | null } {
  const commentMatch = PRIVATE_MARKER_COMMENT_RE.exec(body);
  const headingMatch = PRIVATE_HEADING_RE.exec(body);

  let cutIndex = -1;
  if (commentMatch && commentMatch.index !== undefined) {
    cutIndex = commentMatch.index;
  }
  if (headingMatch && headingMatch.index !== undefined) {
    if (cutIndex === -1 || headingMatch.index < cutIndex) {
      cutIndex = headingMatch.index;
    }
  }

  if (cutIndex === -1) {
    return { publicBody: body, privateBody: null };
  }

  return {
    publicBody: body.slice(0, cutIndex).trimEnd(),
    privateBody: body.slice(cutIndex).trim(),
  };
}

function computeMonogram(name: string): string {
  const clean = name.replace(/^[「『《]|[」』》]$/g, '').trim();
  const afterDot = clean.includes('・') ? clean.split('・').at(-1)?.trim() ?? clean : clean;
  const chars = [...afterDot];
  if (chars.length <= 2) return chars.join('');
  return chars.slice(-2).join('');
}

function extractEpigraph(markdown: string): { epigraph?: string; rest: string } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  // Skip leading blank lines
  while (i < lines.length && lines[i].trim() === '') i++;
  // Skip H1 title line
  if (i < lines.length && /^#\s+/.test(lines[i])) {
    i++;
    while (i < lines.length && lines[i].trim() === '') i++;
  }
  // Check if next non-empty block before first ## is a quote or standalone 「...」 epigraph
  const epigraphLines: string[] = [];
  let cursor = i;
  while (cursor < lines.length && !/^##\s+/.test(lines[cursor])) {
    const line = lines[cursor].trim();
    if (line === '') {
      if (epigraphLines.length > 0) break;
      cursor++;
      continue;
    }
    if (line.startsWith('>')) {
      epigraphLines.push(line.replace(/^>\s?/, '').trim());
      cursor++;
      continue;
    }
    if (epigraphLines.length === 0 && /^「[\s\S]*」$/.test(line)) {
      epigraphLines.push(line);
      cursor++;
      break;
    }
    break;
  }

  if (epigraphLines.length > 0) {
    const rest = lines.slice(cursor).join('\n').trim();
    return { epigraph: epigraphLines.join(' ').trim(), rest };
  }
  return { rest: lines.slice(i).join('\n').trim() };
}

function splitMarkdownSections(markdown: string): Array<{ title: string; body: string }> {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const sections: Array<{ title: string; body: string }> = [];
  let currentTitle: string | null = null;
  let buffer: string[] = [];

  for (const line of lines) {
    const h2 = line.match(/^##\s+(.*?)\s*$/);
    if (h2) {
      if (currentTitle !== null || buffer.some((l) => l.trim().length > 0)) {
        sections.push({
          title: currentTitle ?? '總覽',
          body: buffer.join('\n').trim(),
        });
      }
      currentTitle = h2[1].trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (currentTitle !== null || buffer.some((l) => l.trim().length > 0)) {
    sections.push({
      title: currentTitle ?? '總覽',
      body: buffer.join('\n').trim(),
    });
  }
  return sections;
}

function classifySectionSpoilerTier(title: string, body: string): SpoilerTier {
  if (/(?:永久代價|紅線（A｜不可撤銷）|結局|終局|終卷)/.test(title)) {
    return 'endgame';
  }
  if (/(?:前傳|太玄紀元)/.test(title)) {
    return 'prequel';
  }
  if (/(?:正傳時期|正傳出場|正傳依據|正傳投影依據|正史核定|重要人物關係)/.test(title)) {
    return 'main';
  }
  if (ENDGAME_TEXT_RE.test(body) && /紅線|警告|定案/.test(title)) {
    return 'endgame';
  }
  return 'safe';
}

function slugifySectionId(title: string, idx: number): string {
  const clean = title
    .replace(/[（）()・｜：:\s]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return clean ? `sec-${idx + 1}-${clean}` : `sec-${idx + 1}`;
}

function getNodePlainText(node: WikiHastNode | RootContent | ElementContent): string {
  if (node.type === 'text') return node.value;
  if ('children' in node && Array.isArray(node.children)) {
    return node.children.map((c) => getNodePlainText(c)).join('');
  }
  return '';
}

function parseWikilinksInText(value: string): WikiHastNode[] {
  const nodes: WikiHastNode[] = [];
  let lastIdx = 0;
  WIKILINK_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WIKILINK_RE.exec(value)) !== null) {
    if (match.index > lastIdx) {
      nodes.push({ type: 'text', value: value.slice(lastIdx, match.index) });
    }
    const targetId = match[1].trim();
    const label = (match[2] ?? targetId).trim();
    nodes.push({
      type: 'element',
      tagName: 'wikilink',
      properties: {
        dataId: targetId,
        dataLabel: label,
      },
      children: [{ type: 'text', value: label }],
    });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < value.length) {
    nodes.push({ type: 'text', value: value.slice(lastIdx) });
  }
  return nodes.length > 0 ? nodes : [{ type: 'text', value }];
}

function convertHastNode(node: RootContent | ElementContent, parentSpoilerTier: SpoilerTier): WikiHastNode[] {
  if (node.type === 'text') {
    return parseWikilinksInText(node.value);
  }
  if (node.type !== 'element') {
    return [];
  }

  const el = node as Element;
  const tagName = el.tagName;

  // Handle inline code containing strictly a wikilink like `[[CHAR_002]]`
  if (tagName === 'code' && el.children.length === 1 && el.children[0].type === 'text') {
    const rawCode = el.children[0].value.trim();
    if (/^\[\[[A-Za-z0-9_-]+(?:\|[^\]]+)?\]\]$/.test(rawCode)) {
      return parseWikilinksInText(rawCode);
    }
  }

  const children: WikiHastNode[] = [];
  for (const child of el.children) {
    children.push(...convertHastNode(child, parentSpoilerTier));
  }

  const props: Record<string, string | string[] | number | boolean | undefined> = {};
  if (el.properties) {
    for (const [k, v] of Object.entries(el.properties)) {
      if (v === undefined || v === null) continue;
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        props[k] = v;
      } else if (Array.isArray(v)) {
        props[k] = v.map(String);
      }
    }
  }

  // Per-list-item spoiler tier annotation for finer-grained protection
  if (tagName === 'li' && parentSpoilerTier !== 'endgame') {
    const text = getNodePlainText(el).trim();
    if (ENDGAME_TEXT_RE.test(text)) {
      props.dataSpoilerTier = 'endgame';
    } else if (parentSpoilerTier === 'safe' && MAIN_TEXT_RE.test(text)) {
      props.dataSpoilerTier = 'main';
    }
  }

  return [
    {
      type: 'element',
      tagName,
      properties: Object.keys(props).length > 0 ? props : undefined,
      children,
    },
  ];
}

async function markdownToWikiHast(markdown: string, sectionTier: SpoilerTier): Promise<WikiHastNode[]> {
  const mdast = markdownProcessor.parse(markdown);
  const hast = (await markdownProcessor.run(mdast)) as Root;
  const out: WikiHastNode[] = [];
  for (const child of hast.children) {
    out.push(...convertHastNode(child, sectionTier));
  }
  return out;
}

function collectLinksFromHast(nodes: WikiHastNode[], out: Array<{ targetId: string; label: string; contextText: string }>, enclosingText = ''): void {
  for (const node of nodes) {
    if (node.type === 'element') {
      const myContext =
        node.tagName === 'li' || node.tagName === 'p' ? getNodePlainText(node).trim() : enclosingText;
      if (node.tagName === 'wikilink') {
        const targetId = String(node.properties?.dataId ?? '').trim();
        const label = String(node.properties?.dataLabel ?? targetId).trim();
        if (targetId) {
          out.push({ targetId, label, contextText: myContext });
        }
      } else {
        collectLinksFromHast(node.children, out, myContext);
      }
    }
  }
}

function stripMarkdownToPlainText(markdown: string): string {
  return markdown
    .replace(WIKILINK_RE, (_m, id: string, label?: string) => (label ?? id).trim())
    .replace(/[`*_>#~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveImagesForEntry(
  id: string,
  requestedPortrait: string | undefined,
  requestedStorycard: string | undefined,
  canonImages: Array<{ filename: string; webPath: string }>,
): { imagePath: string | null; storycardPath: string | null; imageMissing: boolean } {
  const upperId = id.toUpperCase();
  const idPrefixMatches = canonImages
    .filter((img) => {
      const upperName = img.filename.toUpperCase();
      return upperName.startsWith(`${upperId}_`) || upperName.startsWith(`${upperId}.`);
    })
    .sort((a, b) => {
      const aPng = a.filename.toLowerCase().endsWith('.png') ? 0 : 1;
      const bPng = b.filename.toLowerCase().endsWith('.png') ? 0 : 1;
      if (aPng !== bPng) return aPng - bPng;
      return a.filename.localeCompare(b.filename, 'en');
    });

  const portraitBySuffix = idPrefixMatches.find((img) =>
    /_portrait\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const portraitByRequest = requestedPortrait
    ? canonImages.find(
        (img) =>
          (img.filename === requestedPortrait ||
            img.filename.toLowerCase() === requestedPortrait.toLowerCase()) &&
          !/_storycard\.(png|jpe?g|webp|avif)$/i.test(img.filename),
      )
    : undefined;
  const conceptBySuffix = idPrefixMatches.find((img) =>
    /_concept\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const emblemBySuffix = idPrefixMatches.find((img) =>
    /_emblem\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const storycardBySuffix = idPrefixMatches.find((img) =>
    /_storycard\.(png|jpe?g|webp|avif)$/i.test(img.filename),
  );
  const storycardByRequest = requestedStorycard
    ? canonImages.find(
        (img) =>
          img.filename === requestedStorycard ||
          img.filename.toLowerCase() === requestedStorycard.toLowerCase(),
      )
    : undefined;
  const anyPrefixFallback = idPrefixMatches[0];

  const storycardPath = storycardBySuffix?.webPath ?? storycardByRequest?.webPath ?? null;
  const imagePath =
    portraitBySuffix?.webPath ??
    portraitByRequest?.webPath ??
    conceptBySuffix?.webPath ??
    emblemBySuffix?.webPath ??
    storycardPath ??
    anyPrefixFallback?.webPath ??
    null;

  return {
    imagePath,
    storycardPath,
    imageMissing: !imagePath,
  };
}

function extractFrontmatterIdRefs(data: Record<string, unknown>): string[] {
  const refs = new Set<string>();
  const fields = ['related_mechs', 'affiliated_asi'];
  for (const field of fields) {
    const val = data[field];
    const items = Array.isArray(val) ? val : val ? [val] : [];
    for (const item of items) {
      const str = String(item);
      ENTRY_ID_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = ENTRY_ID_RE.exec(str)) !== null) {
        refs.add(m[1]);
      }
    }
  }
  return [...refs];
}

const CHINESE_NUMS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

function scanBookCovers(canonImages: Array<{ filename: string; webPath: string }>): BookCover[] {
  const covers: BookCover[] = [];
  for (const img of canonImages) {
    if (!img.webPath.includes('07_COVER_書衣封面')) continue;
    const m = img.filename.match(/^COVER_(MAIN|PRE)_(\d+)_(.+)\.[^.]+$/i);
    if (!m) continue;
    const series: 'main' | 'prequel' = m[1].toUpperCase() === 'MAIN' ? 'main' : 'prequel';
    const volumeNumber = Number.parseInt(m[2], 10);
    const title = m[3].trim();
    const numLabel = CHINESE_NUMS[volumeNumber] ?? String(volumeNumber);
    const volumeLabel =
      series === 'main'
        ? `正傳卷${numLabel}`
        : volumeNumber === 0
          ? '外傳・卷零'
          : `前傳卷${numLabel}`;
    covers.push({
      id: `${series.toUpperCase()}_${m[2]}`,
      filename: img.filename,
      series,
      seriesLabel: series === 'main' ? '正傳 9 卷' : '前傳 10 卷',
      volumeNumber,
      volumeLabel,
      title,
      imagePath: img.webPath,
    });
  }
  return covers.sort((a, b) => {
    if (a.series !== b.series) return a.series === 'main' ? -1 : 1;
    return a.volumeNumber - b.volumeNumber;
  });
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const contentRoot = path.join(rootDir, 'content');
  const publicRoot = path.join(rootDir, 'public');
  const canonArtDir = path.join(publicRoot, 'assets', 'canon');
  const outDataDir = path.join(rootDir, 'src', 'data');
  const authorMode = process.env.NEXT_PUBLIC_AUTHOR_MODE === 'true';

  const skippedFolders = new Set<string>();
  const mdFiles = await walkMarkdownFiles(contentRoot, contentRoot, skippedFolders);

  if (mdFiles.length === 0) {
    try {
      await access(path.join(outDataDir, 'wiki-index.json'));
      await access(path.join(outDataDir, 'graph-data.json'));
      console.log('未偵測到本地 content/ 來源，沿用已淨化公開 JSON 索引（CI 模式）。');
      return;
    } catch {
      // No pre-built JSON found; fall through to normal empty build
    }
  }

  const canonImages = await walkCanonImages(canonArtDir, publicRoot);

  let skippedPrivateFilesCount = 0;
  let strippedPrivateSectionsCount = 0;

  interface TempEntryRecord {
    entry: WikiEntry;
    extractedLinks: Array<{ targetId: string; label: string; contextText: string; kind: 'wikilink' | 'frontmatter' }>;
  }

  const tempRecords: TempEntryRecord[] = [];
  const countsByPillar: Record<string, number> = {};

  for (const filePath of mdFiles) {
    const rawContent = await readFile(filePath, 'utf8');
    const preprocessed = preprocessRawMarkdownInMemory(rawContent);
    const parsed = matter(preprocessed);
    const data = parsed.data as Record<string, unknown>;

    const visibility = (asString(data.visibility) ?? 'public').toLowerCase();
    if (visibility === 'private') {
      skippedPrivateFilesCount++;
      continue;
    }

    const filenameBase = path.basename(filePath, '.md');
    const idFromFile = filenameBase.match(/^((?:CHAR|BEAST|ASI|MECH|LOC|SECT|ART|ITEM|ERA|LIFE)_\d{3})/i)?.[1]?.toUpperCase();
    const id = (asString(data.id) ?? idFromFile ?? filenameBase).toUpperCase();
    const name = asString(data.name) ?? filenameBase;

    const { publicBody, privateBody } = splitPrivateBody(parsed.content);
    if (privateBody && privateBody.length > 0) {
      strippedPrivateSectionsCount++;
    }

    const { epigraph, rest } = extractEpigraph(publicBody);
    const rawSections = splitMarkdownSections(rest);

    let summary = '';
    const publicSections: WikiSection[] = [];
    const plainChunks: string[] = [];

    for (let i = 0; i < rawSections.length; i++) {
      const sec = rawSections[i];
      if (!sec.body) continue;
      if (sec.title === '一句話簡介' && !summary) {
        summary = stripMarkdownToPlainText(sec.body);
      }
      const tier = classifySectionSpoilerTier(sec.title, sec.body);
      const children = await markdownToWikiHast(sec.body, tier);
      plainChunks.push(stripMarkdownToPlainText(sec.body));
      publicSections.push({
        id: slugifySectionId(sec.title, i),
        title: sec.title,
        spoilerTier: tier,
        isPrivate: false,
        children,
      });
    }

    if (!summary) {
      summary = plainChunks[0]?.slice(0, 100) ?? `${name}（條目簡介待補）`;
    }

    // ONLY parse private body when NEXT_PUBLIC_AUTHOR_MODE === 'true'
    let privateSections: WikiSection[] | undefined;
    if (authorMode && privateBody) {
      const cleanedPrivate = privateBody.replace(PRIVATE_MARKER_COMMENT_RE, '').trim();
      const rawPrivateSections = splitMarkdownSections(cleanedPrivate);
      privateSections = [];
      for (let i = 0; i < rawPrivateSections.length; i++) {
        const psec = rawPrivateSections[i];
        const headingTitle = psec.title === '總覽' ? '作者私密備註' : psec.title;
        // Drop duplicated H2 markdown heading inside body if present
        const bodyWithoutHeading = psec.body.replace(/^#{1,6}\s+.*$/m, '').trim();
        if (!bodyWithoutHeading) continue;
        const children = await markdownToWikiHast(bodyWithoutHeading, 'endgame');
        privateSections.push({
          id: `private-sec-${i + 1}`,
          title: headingTitle,
          spoilerTier: 'endgame',
          isPrivate: true,
          children,
        });
      }
    }

    const sourceFolder = path.basename(path.dirname(filePath));
    const rawGroup = asString(data.group);
    const rawCategory = asString(data.category) ?? 'character';
    const category = normalizeCategoryKey(rawCategory, rawGroup, sourceFolder);
    countsByPillar[category] = (countsByPillar[category] ?? 0) + 1;

    const requestedImageName = asString(data.portrait) ?? asString(data.image);
    const requestedStorycardName = asString(data.storycard);
    const { imagePath, storycardPath, imageMissing } = resolveImagesForEntry(
      id,
      requestedImageName,
      requestedStorycardName,
      canonImages,
    );

    const extractedFromPublic: Array<{ targetId: string; label: string; contextText: string }> = [];
    for (const sec of publicSections) {
      collectLinksFromHast(sec.children, extractedFromPublic);
    }

    const combinedLinks: TempEntryRecord['extractedLinks'] = extractedFromPublic.map((l) => ({
      ...l,
      kind: 'wikilink',
    }));

    const fmRefs = extractFrontmatterIdRefs(data);
    for (const refId of fmRefs) {
      if (refId === id) continue;
      if (!combinedLinks.some((x) => x.targetId === refId)) {
        combinedLinks.push({
          targetId: refId,
          label: refId,
          contextText: `條目關聯欄位標記與 ${refId} 相關。`,
          kind: 'frontmatter',
        });
      }
    }

    const displayGroup =
      category === 'featured_character' && rawGroup ? rawGroup : getPillarLabel(category);

    const entry: WikiEntry = {
      id,
      legacyId: asString(data.legacy_id),
      seat: data.seat !== undefined ? Number(data.seat) : undefined,
      modelCode: asString(data.model_code),
      name,
      englishName: asString(data.english_name),
      codename: asString(data.codename),
      aliases: asStringArray(data.aliases),
      personaChineseName: asString(data.persona_chinese_name),
      candidateHumanName: asString(data.candidate_human_name),
      category,
      rawCategory,
      subcategory: asString(data.subcategory),
      canonIndex: asStringArray(data.canon_index).join('、') || undefined,
      group: displayGroup,
      domain: asString(data.domain),
      mechType: asString(data.mech_type),
      core: asString(data.core),
      era: asStringArray(data.era),
      attributes: asStringArray(data.attributes),
      theme: asString(data.theme),
      faction: asString(data.faction),
      region: asString(data.region),
      firstAppearance: asString(data.first_appearance),
      ageVol1: asString(data.age_vol1),
      heightCm: asString(data.height_cm),
      weightKg: asString(data.weight_kg),
      humanForm: asString(data.human_form),
      nativeScale: asString(data.native_scale),
      candidateProfile: asString(data.candidate_profile),
      canonWeapon: asString(data.canon_weapon),
      canonStatus: asString(data.canon_status),
      status: asString(data.status),
      palette: asPaletteEntries(data.palette),
      emblem: asString(data.emblem),
      cardVersion: asString(data.card_version),
      tags: asStringArray(data.tags),
      sources: asStringArray(data.sources),
      updated: asString(data.updated),
      epigraph,
      summary,
      imagePath,
      storycardPath,
      imageMissing,
      requestedImageName,
      requestedStorycardName,
      monogram: computeMonogram(name),
      sections: publicSections,
      ...(authorMode && privateSections && privateSections.length > 0 ? { privateSections } : {}),
      outgoingLinks: [],
      backlinks: [],
      plainText: plainChunks.join(' ').slice(0, 2000),
      sourceFolder,
    };

    tempRecords.push({ entry, extractedLinks: combinedLinks });
  }

  // Sort entries deterministically by pillar order, then seat or ID
  const pillarOrder: Record<string, number> = {
    character: 1,
    creature: 2,
    asi: 3,
    mech: 4,
    featured_character: 5,
    location: 6,
    myriad_life: 7,
    polity: 8,
    item: 9,
    martial_art: 10,
    chronicle: 11,
  };
  tempRecords.sort((a, b) => {
    const pa = pillarOrder[a.entry.category] ?? 99;
    const pb = pillarOrder[b.entry.category] ?? 99;
    if (pa !== pb) return pa - pb;
    if (a.entry.seat !== undefined && b.entry.seat !== undefined && a.entry.seat !== b.entry.seat) {
      return a.entry.seat - b.entry.seat;
    }
    return a.entry.id.localeCompare(b.entry.id, 'en');
  });

  const entryMap = new Map<string, WikiEntry>();
  for (const rec of tempRecords) {
    entryMap.set(rec.entry.id, rec.entry);
  }

  const missingTargets: MissingLinkRecord[] = [];
  const edgeSet = new Set<string>();
  const graphLinks: GraphLink[] = [];
  const degreeMap = new Map<string, number>();

  for (const rec of tempRecords) {
    const src = rec.entry;
    const seenOut = new Set<string>();
    const outgoing: WikiOutgoingLink[] = [];

    for (const lnk of rec.extractedLinks) {
      const targetId = lnk.targetId.toUpperCase();
      if (targetId === src.id) continue;
      const target = entryMap.get(targetId);
      const exists = Boolean(target);

      if (!seenOut.has(targetId)) {
        seenOut.add(targetId);
        outgoing.push({
          targetId,
          label: target ? target.name : lnk.label,
          exists,
        });
      }

      if (!target) {
        missingTargets.push({
          sourceId: src.id,
          sourceName: src.name,
          targetId,
          label: lnk.label,
        });
        continue;
      }

      // Compute backlink (deduplicated per sourceId)
      if (!target.backlinks.some((b) => b.sourceId === src.id)) {
        const snippet = lnk.contextText
          ? lnk.contextText.slice(0, 110) + (lnk.contextText.length > 110 ? '…' : '')
          : src.summary.slice(0, 110);
        const backlink: WikiBacklink = {
          sourceId: src.id,
          sourceName: src.name,
          sourceCategory: src.category,
          snippet,
        };
        target.backlinks.push(backlink);
      }

      // Undirected deduplicated graph edge
      const pair = [src.id, target.id].sort();
      const edgeKey = `${pair[0]}::${pair[1]}`;
      if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);
        graphLinks.push({
          source: src.id,
          target: target.id,
          kind: lnk.kind,
        });
        degreeMap.set(src.id, (degreeMap.get(src.id) ?? 0) + 1);
        degreeMap.set(target.id, (degreeMap.get(target.id) ?? 0) + 1);
      }
    }

    src.outgoingLinks = outgoing;
  }

  const entries = tempRecords.map((r) => r.entry);

  // Era counts (preserve locked era order + any extra eras discovered)
  const eraCountMap = new Map<string, number>();
  for (const e of LOCKED_ERAS) eraCountMap.set(e, 0);
  for (const entry of entries) {
    for (const era of entry.era) {
      eraCountMap.set(era, (eraCountMap.get(era) ?? 0) + 1);
    }
  }
  const eras = [...eraCountMap.entries()].map(([era, count]) => ({ era, count }));

  // Tag counts
  const tagCountMap = new Map<string, number>();
  for (const entry of entries) {
    for (const tag of entry.tags) {
      tagCountMap.set(tag, (tagCountMap.get(tag) ?? 0) + 1);
    }
    for (const attr of entry.attributes) {
      tagCountMap.set(attr, (tagCountMap.get(attr) ?? 0) + 1);
    }
  }
  const tags = [...tagCountMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-HK'));

  const pillars = buildPillarsSummary(countsByPillar);
  const generatedAt = new Date().toISOString();

  const covers = scanBookCovers(canonImages);

  const wikiIndex: WikiIndex = {
    generatedAt,
    authorMode,
    totalEntries: entries.length,
    pillars,
    eras,
    tags,
    covers,
    entries,
  };

  const graphNodes: GraphNode[] = entries.map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category,
    group: e.group,
    era: e.era,
    summary: e.summary,
    degree: degreeMap.get(e.id) ?? 0,
    monogram: e.monogram,
    imagePath: e.imagePath,
    color: getPillarAccentHex(e.category),
  }));

  const graphData: GraphData = {
    nodes: graphNodes,
    links: graphLinks,
    missingTargets,
  };

  const missingImages = entries
    .filter((e) => e.imageMissing)
    .map((e) => ({ id: e.id, name: e.name, requested: e.requestedImageName }));

  const matchedPortraitCount = entries.filter((e) => Boolean(e.imagePath)).length;
  const matchedStorycardCount = entries.filter((e) => Boolean(e.storycardPath)).length;

  const manifest: BuildManifest = {
    generatedAt,
    authorMode,
    totalParsedEntries: entries.length,
    countsByPillar,
    skippedPrivateFilesCount,
    skippedFolders: [...skippedFolders],
    strippedPrivateSectionsCount,
    matchedPortraitCount,
    matchedStorycardCount,
    coverCount: covers.length,
    missingImageCount: missingImages.length,
    missingImages,
    missingLinkTargets: missingTargets,
    canonArtFileCount: canonImages.length,
  };

  await mkdir(outDataDir, { recursive: true });
  await writeFile(path.join(outDataDir, 'wiki-index.json'), JSON.stringify(wikiIndex, null, 2), 'utf8');
  await writeFile(path.join(outDataDir, 'graph-data.json'), JSON.stringify(graphData, null, 2), 'utf8');
  await writeFile(path.join(outDataDir, 'build-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  console.log('=== 《九霄劍錄》百科索引建置完成 ===');
  console.log(`模式：${authorMode ? '本地作者模式 (NEXT_PUBLIC_AUTHOR_MODE=true)' : '公開正史模式（已嚴格剝離私密區）'}`);
  console.log(`總條目數：${entries.length}`);
  for (const p of pillars) {
    console.log(`  - ${p.label} (${p.key}): ${p.count}`);
  }
  console.log(`已略過私密檔案數：${skippedPrivateFilesCount}`);
  console.log(`已剝離私密備註區塊數：${strippedPrivateSectionsCount}`);
  console.log(`圖譜節點／連線：${graphNodes.length} / ${graphLinks.length}`);
  console.log(
    `官方圖庫檔案數：${canonImages.length}｜主圖：${matchedPortraitCount}｜故事圖鑑卡：${matchedStorycardCount}｜書衣封面：${covers.length}｜缺圖佔位數：${missingImages.length}`,
  );
  if (missingTargets.length > 0) {
    console.log(`待補連結目標：${missingTargets.map((m) => `${m.sourceId}->${m.targetId}`).join(', ')}`);
  }
}

main().catch((err) => {
  console.error('建置索引失敗：', err);
  process.exit(1);
});
