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
import {
  isArtifactGalleryExtraImage,
  isBookCoverImage,
  matchCanonImagesBatch,
} from '../src/lib/canon-image-matcher';
import type {
  ArtifactGroupKey,
  ArtifactVisual,
  BookCover,
  BuildManifest,
  EntryGalleryImage,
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
  'image_fit',
  'art_status',
  'gallery',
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
const PUBLIC_APPENDED_H2_ALLOWLIST_RE = /^##\s+(?:人物|靈寵)深度側寫/;
const WIKILINK_RE = /\[\[([A-Za-z0-9_-]+)(?:\|([^\]]+))?\]\]/g;
const ENTRY_ID_RE = /\b((?:CHAR|BEAST|ASI|MECH|CONSTRUCT|LOC|SECT|ART|ITEM|ERA|LIFE)_\d{3})\b/g;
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
      if (
        entry.name.startsWith('.') ||
        entry.name.includes('90_CANDIDATES_WIP') ||
        entry.name === 'derived' ||
        entry.name === 'book-preview'
      ) continue;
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

interface RawGallerySpec {
  file: string;
  title: string;
  caption?: string;
  roleLabel?: string;
}

function asRawGallerySpecs(raw: unknown): RawGallerySpec[] {
  if (!Array.isArray(raw)) return [];
  const specs: RawGallerySpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const file = asString(obj.file) ?? asString(obj.filename);
    if (!file) continue;
    const title = asString(obj.title) ?? file.replace(/\.[^.]+$/, '');
    specs.push({
      file,
      title,
      caption: asString(obj.caption),
      roleLabel: asString(obj.role) ?? asString(obj.roleLabel),
    });
  }
  return specs;
}

function splitPrivateBody(body: string): { publicBody: string; privateBody: string | null } {
  const normalized = body.replace(/\r\n/g, '\n');

  // Rule 1 (hard cutoff): HTML visibility comment always strips everything until EOF
  const commentMatch = PRIVATE_MARKER_COMMENT_RE.exec(normalized);
  if (commentMatch && commentMatch.index !== undefined) {
    return {
      publicBody: normalized.slice(0, commentMatch.index).trimEnd(),
      privateBody: normalized.slice(commentMatch.index).trim(),
    };
  }

  // Rule 2 (fail-closed section-level stripping): strip private heading sections until
  // an explicitly allowlisted public appended H2 (`人物深度側寫` / `靈寵深度側寫`) appears.
  const lines = normalized.split('\n');
  const publicLines: string[] = [];
  const privateLines: string[] = [];
  let inPrivate = false;
  let sawPrivate = false;

  for (const line of lines) {
    if (!inPrivate && PRIVATE_HEADING_RE.test(line)) {
      inPrivate = true;
      sawPrivate = true;
      privateLines.push(line);
      continue;
    }

    if (inPrivate) {
      if (/<!--\s*visibility\s*:\s*public\s*-->/i.test(line)) {
        inPrivate = false;
        continue;
      }
      privateLines.push(line);
      continue;
    }

    publicLines.push(line);
  }

  if (!sawPrivate) {
    return { publicBody: normalized, privateBody: null };
  }

  return {
    publicBody: publicLines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd(),
    privateBody: privateLines.join('\n').trim() || null,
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

function classifySectionSpoilerTier(title: string, body: string, defaultTier: SpoilerTier = 'safe'): SpoilerTier {
  const dirMatch = body.match(/<!--\s*spoiler\s*:\s*(safe|prequel|main|sequel|endgame)\s*-->/i);
  if (dirMatch) {
    return dirMatch[1].toLowerCase() as SpoilerTier;
  }
  if (/(?:永久代價|紅線（A｜不可撤銷）|結局|終局|終卷|斷臂卡門|第三席|撤站秘密)/.test(title)) {
    return 'endgame';
  }
  if (/(?:後傳|卷一|卷二|未寄之海|無鎖極北|方案甲|方案乙|鎖骨|拔鎖|第四代生體|去向|清算|北航|探查揭示|跨紀元聯繫)/.test(title)) {
    return 'sequel';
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
  return defaultTier;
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

function parseBareIdsInText(value: string, selfId?: string): WikiHastNode[] {
  const nodes: WikiHastNode[] = [];
  const upperSelf = selfId?.toUpperCase();
  const idRe = /\b((?:CHAR|BEAST|ASI|MECH|CONSTRUCT|LOC|SECT|ITEM|ERA|LIFE)_\d{3})\b/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = idRe.exec(value)) !== null) {
    const targetId = match[1].toUpperCase();
    if (upperSelf && targetId === upperSelf) continue;
    if (match.index > lastIdx) {
      nodes.push({ type: 'text', value: value.slice(lastIdx, match.index) });
    }
    nodes.push({
      type: 'element',
      tagName: 'wikilink',
      properties: {
        dataId: targetId,
        dataLabel: targetId,
      },
      children: [{ type: 'text', value: targetId }],
    });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < value.length) {
    nodes.push({ type: 'text', value: value.slice(lastIdx) });
  }
  return nodes.length > 0 ? nodes : [{ type: 'text', value }];
}

function parseWikilinksInText(value: string, selfId?: string): WikiHastNode[] {
  const nodes: WikiHastNode[] = [];
  let lastIdx = 0;
  WIKILINK_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WIKILINK_RE.exec(value)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(...parseBareIdsInText(value.slice(lastIdx, match.index), selfId));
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
    nodes.push(...parseBareIdsInText(value.slice(lastIdx), selfId));
  }
  return nodes.length > 0 ? nodes : [{ type: 'text', value }];
}

function convertHastNode(
  node: RootContent | ElementContent,
  parentSpoilerTier: SpoilerTier,
  selfId?: string,
): WikiHastNode[] {
  if (node.type === 'text') {
    return parseWikilinksInText(node.value, selfId);
  }
  if (node.type !== 'element') {
    return [];
  }

  const el = node as Element;
  const tagName = el.tagName;

  // Handle inline code containing strictly a wikilink like `[[CHAR_002]]` or an ID / ID markdown ref like `CHAR_070_天璇.md`
  if (tagName === 'code' && el.children.length === 1 && el.children[0].type === 'text') {
    const rawCode = el.children[0].value.trim();
    if (/^\[\[[A-Za-z0-9_-]+(?:\|[^\]]+)?\]\]$/.test(rawCode)) {
      return parseWikilinksInText(rawCode, selfId);
    }
    const codeIdMatch = rawCode.match(
      /^((?:CHAR|BEAST|ASI|MECH|CONSTRUCT|LOC|SECT|ITEM|ERA|LIFE)_\d{3})(?:_[^/\s]+\.md)?$/i,
    );
    if (codeIdMatch) {
      const targetId = codeIdMatch[1].toUpperCase();
      if (!selfId || targetId !== selfId.toUpperCase()) {
        return [
          {
            type: 'element',
            tagName: 'wikilink',
            properties: {
              dataId: targetId,
              dataLabel: rawCode,
            },
            children: [{ type: 'text', value: rawCode }],
          },
        ];
      }
    }
  }

  const children: WikiHastNode[] = [];
  for (const child of el.children) {
    children.push(...convertHastNode(child, parentSpoilerTier, selfId));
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

async function markdownToWikiHast(
  markdown: string,
  sectionTier: SpoilerTier,
  selfId?: string,
): Promise<WikiHastNode[]> {
  const mdast = markdownProcessor.parse(markdown);
  const hast = (await markdownProcessor.run(mdast)) as Root;
  const out: WikiHastNode[] = [];
  for (const child of hast.children) {
    out.push(...convertHastNode(child, sectionTier, selfId));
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
    .replace(/[`*>#~]/g, '')
    .replace(/(?<!\w)_|_(?!\w)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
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
    if (!isBookCoverImage(img)) continue;
    const m = img.filename.match(/^COVER_(MAIN|PRE|SEQ)_(\d+)_(.+)\.[^.]+$/i);
    if (!m) continue;
    const prefix = m[1].toUpperCase();
    const series: 'main' | 'prequel' | 'sequel' =
      prefix === 'MAIN' ? 'main' : prefix === 'SEQ' ? 'sequel' : 'prequel';
    const volumeNumber = Number.parseInt(m[2], 10);
    const title = m[3].trim();
    const numLabel = CHINESE_NUMS[volumeNumber] ?? String(volumeNumber);
    const volumeLabel =
      series === 'main'
        ? `正傳卷${numLabel}`
        : series === 'sequel'
          ? `後傳卷${numLabel}`
          : volumeNumber === 0
            ? '外傳・卷零'
            : `前傳卷${numLabel}`;
    covers.push({
      id: `${series.toUpperCase()}_${m[2]}`,
      filename: img.filename,
      series,
      seriesLabel: series === 'main' ? '正傳 9 卷' : series === 'sequel' ? '後傳 2 卷' : '前傳 11 卷',
      volumeNumber,
      volumeLabel,
      title,
      imagePath: img.webPath,
    });
  }
  let mainCount = 0;
  let prequelCount = 0;
  let sequelCount = 0;
  for (const c of covers) {
    if (c.series === 'main') mainCount++;
    else if (c.series === 'sequel') sequelCount++;
    else prequelCount++;
  }
  for (const c of covers) {
    c.seriesLabel =
      c.series === 'main'
        ? `正傳 ${mainCount} 卷`
        : c.series === 'sequel'
          ? `後傳 ${sequelCount} 卷`
          : `前傳 ${prequelCount} 卷`;
  }
  const seriesOrder: Record<BookCover['series'], number> = { main: 0, prequel: 1, sequel: 2 };
  return covers.sort((a, b) => {
    if (a.series !== b.series) return seriesOrder[a.series] - seriesOrder[b.series];
    return a.volumeNumber - b.volumeNumber;
  });
}

const ARTIFACT_GROUP_LABELS: Record<ArtifactGroupKey, string> = {
  six_heroes: '正傳六俠佩兵',
  divine_taixuan: '神獸與太玄神兵',
  relics_prequel: '核心器物與前傳信物',
};

interface ArtifactCatalogEntry {
  filename: string;
  id: string;
  title: string;
  group: ArtifactGroupKey;
  ownerLabel: string;
  ownerIds: string[];
  linkedEntryId?: string;
  eraLabel: string;
  caption: string;
  order: number;
}

const ARTIFACT_GALLERY_CATALOG: ArtifactCatalogEntry[] = [
  // 正傳六俠隨身佩兵（6）
  {
    filename: 'ITEM_001_蒼瀾劍_portrait.png',
    id: 'ART_ITEM_001',
    title: '蒼瀾劍',
    group: 'six_heroes',
    ownerLabel: '蕭寒舟',
    ownerIds: ['CHAR_001'],
    linkedEntryId: 'ITEM_001',
    eraLabel: '正傳',
    caption: '正傳主角蕭寒舟所佩名劍，見證當世與異史「兩柄蒼瀾」的交會。',
    order: 1,
  },
  {
    filename: '六俠_葬花劍與青蘅針_portrait.png',
    id: 'ART_HERO_002',
    title: '葬花劍與青蘅針',
    group: 'six_heroes',
    ownerLabel: '柳清瑤',
    ownerIds: ['CHAR_002'],
    eraLabel: '正傳',
    caption: '暗青木鞘刻九瓣海棠細紋之輕薄長劍，配深綠布捲銀針與舊杉木小藥箱。',
    order: 2,
  },
  {
    filename: 'ITEM_002_開山刀_portrait.png',
    id: 'ART_ITEM_002',
    title: '開山刀',
    group: 'six_heroes',
    ownerLabel: '洪天霸',
    ownerIds: ['CHAR_003'],
    linkedEntryId: 'ITEM_002',
    eraLabel: '正傳',
    caption: '四十八斤厚背熟鐵重刀，寬刃沉實帶冷鍛錘紋與舊紅布纏柄。',
    order: 3,
  },
  {
    filename: '六俠_九幽影刃與殘月_portrait.png',
    id: 'ART_HERO_004',
    title: '九幽影刃與殘月',
    group: 'six_heroes',
    ownerLabel: '慕容霜',
    ownerIds: ['CHAR_004'],
    eraLabel: '正傳',
    caption: '右手直短刃、左手微彎短刃之啞光黑鋼雙主刃，另佩纖細冷銀研究短刃「殘月」。',
    order: 4,
  },
  {
    filename: '六俠_羽扇與銀符_portrait.png',
    id: 'ART_HERO_005',
    title: '羽扇與銀符',
    group: 'six_heroes',
    ownerLabel: '歐陽策',
    ownerIds: ['CHAR_005'],
    eraLabel: '正傳',
    caption: '素淨白羽長扇配暗銀舊竹扇骨，內藏細小銀符片，腰配銀符囊與缺角青玉佩。',
    order: 5,
  },
  {
    filename: '六俠_金剛錫杖_portrait.png',
    id: 'ART_HERO_006',
    title: '金剛錫杖',
    group: 'six_heroes',
    ownerLabel: '澄空',
    ownerIds: ['CHAR_006'],
    eraLabel: '正傳',
    caption: '一人高厚實老木杖身配古銅六環杖首與深棕木念珠，樸實厚重。',
    order: 6,
  },
  // 神獸、龍庭與太玄神兵（4）
  {
    filename: 'ITEM_003_白虎鎮天刀_portrait.png',
    id: 'ART_ITEM_003',
    title: '白虎鎮天刀',
    group: 'divine_taixuan',
    ownerLabel: '白帝・凌曜',
    ownerIds: ['BEAST_003'],
    linkedEntryId: 'ITEM_003',
    eraLabel: '太玄紀元／正傳',
    caption: '巨型長柄銀白寒鐵重刀（刀非劍），配炭黑幾何虎紋護手。',
    order: 7,
  },
  {
    filename: 'ITEM_004_滄溟戟_portrait.png',
    id: 'ART_ITEM_004',
    title: '滄溟戟',
    group: 'divine_taixuan',
    ownerLabel: '敖無塵（東海龍庭）',
    ownerIds: [],
    linkedEntryId: 'ITEM_004',
    eraLabel: '正傳',
    caption: '東海龍庭三皇子敖無塵所持長戟，深海青鋼單側月牙枝刃配潮汐銀紋長柄。',
    order: 8,
  },
  {
    filename: 'ITEM_005_重劍破軍_portrait.png',
    id: 'ART_ITEM_005',
    title: '重劍破軍',
    group: 'divine_taixuan',
    ownerLabel: '刑天（XT-001）',
    ownerIds: ['MECH_003'],
    linkedEntryId: 'ITEM_005',
    eraLabel: '太玄紀元／正傳',
    caption: '消光黑鐵重型寬刃巨劍，配古銅結構鉚線與極克制暗赤核心縫。',
    order: 9,
  },
  {
    filename: 'ITEM_009_太玄神兵譜_portrait.png',
    id: 'ART_ITEM_009',
    title: '太玄神兵譜',
    group: 'divine_taixuan',
    ownerLabel: '太玄機關兵裝群',
    ownerIds: ['MECH_004', 'MECH_005', 'MECH_007', 'MECH_009'],
    linkedEntryId: 'ITEM_009',
    eraLabel: '太玄紀元／正傳',
    caption: '嚴格區分蚩尤、曜日、銀河巡狩者與武神無名四機形制與色系之兵裝總譜。',
    order: 10,
  },
  // 核心器物與前傳信物（6）
  {
    filename: 'ITEM_006_夢璃珠_portrait.png',
    id: 'ART_ITEM_006',
    title: '夢璃珠',
    group: 'relics_prequel',
    ownerLabel: '蘇妲月',
    ownerIds: ['CHAR_011'],
    linkedEntryId: 'ITEM_006',
    eraLabel: '正傳',
    caption: '掌心大小半透明乳白微紫圓珠，內蘊淡霧水紋；與機關生命「琉璃」無關。',
    order: 11,
  },
  {
    filename: 'ITEM_007_萬靈古約與古印_portrait.png',
    id: 'ART_ITEM_007',
    title: '萬靈古約與古印',
    group: 'relics_prequel',
    ownerLabel: '太玄／皇室／北境／天機閣',
    ownerIds: [],
    linkedEntryId: 'ITEM_007',
    eraLabel: '太玄紀元／正傳',
    caption: '靛藍布包古卷、太玄監國印、皇室金印、北境軍印與天機閣外門三銅匙。',
    order: 12,
  },
  {
    filename: 'ITEM_008_地脈晶石與麒麟古燈_portrait.png',
    id: 'ART_ITEM_008',
    title: '地脈晶石與麒麟古燈',
    group: 'relics_prequel',
    ownerLabel: '玄冥／青祈相關器物',
    ownerIds: ['BEAST_002', 'BEAST_007'],
    linkedEntryId: 'ITEM_008',
    eraLabel: '太玄紀元／正傳',
    caption: '玄冥託付之多面青藍校驗晶石，配舊青銅鏤空油燈，燈火溫小如豆。',
    order: 13,
  },
  {
    filename: '前傳_深青桐油粗布傘_portrait.png',
    id: 'ART_PRE_001',
    title: '深青桐油粗布傘',
    group: 'relics_prequel',
    ownerLabel: '莫清微 → 阿晏',
    ownerIds: ['CHAR_016', 'CHAR_102'],
    eraLabel: '前傳',
    caption: '舊深青桐油粗布傘面，傘緣保留兩處明顯修補痕跡，竹柄環繫洗白月白布結。',
    order: 14,
  },
  {
    filename: '前傳_太玄史錄庫包鐵樟木匣_portrait.png',
    id: 'ART_PRE_002',
    title: '太玄史錄庫包鐵樟木匣',
    group: 'relics_prequel',
    ownerLabel: '前傳卷七・太玄史錄庫',
    ownerIds: [],
    eraLabel: '前傳',
    caption: '沉實深棕樟木方匣，四角包黑熟鐵護片，內盛靛藍布包史冊，象徵「原冊不可改」。',
    order: 15,
  },
  {
    filename: '前傳_掌大銅油燈與羊骨小鈴_portrait.png',
    id: 'ART_PRE_003',
    title: '掌大銅油燈與羊骨小鈴',
    group: 'relics_prequel',
    ownerLabel: '燭女士／北境',
    ownerIds: [],
    eraLabel: '前傳／正傳',
    caption: '巴掌大小舊紅銅油燈配豆大橘焰，以及手工磨製米白北境羊骨小鈴配舊麻繩。',
    order: 16,
  },
];

function scanArtifactGallery(canonImages: Array<{ filename: string; webPath: string }>): ArtifactVisual[] {
  const byFilename = new Map(canonImages.map((img) => [img.filename, img]));
  const items: ArtifactVisual[] = [];
  const used = new Set<string>();

  for (const spec of ARTIFACT_GALLERY_CATALOG) {
    const img = byFilename.get(spec.filename);
    if (!img) continue;
    used.add(spec.filename);
    items.push({
      id: spec.id,
      filename: img.filename,
      title: spec.title,
      group: spec.group,
      groupLabel: ARTIFACT_GROUP_LABELS[spec.group],
      ownerLabel: spec.ownerLabel,
      ownerIds: spec.ownerIds,
      ...(spec.linkedEntryId ? { linkedEntryId: spec.linkedEntryId } : {}),
      eraLabel: spec.eraLabel,
      caption: spec.caption,
      imagePath: img.webPath,
      order: spec.order,
    });
  }

  // Zero-maintenance fallback for future `六俠_*` / `前傳_*` portraits dropped into 00_CANON_PUBLISHED
  let extraOrder = 100;
  for (const img of canonImages) {
    if (used.has(img.filename)) continue;
    if (!isArtifactGalleryExtraImage(img)) continue;
    const isHero = img.filename.startsWith('六俠_');
    const group: ArtifactGroupKey = isHero ? 'six_heroes' : 'relics_prequel';
    const rawTitle = img.filename
      .replace(/^(?:六俠|前傳)_/, '')
      .replace(/_(?:portrait|concept|storycard)\.[^.]+$/i, '')
      .trim();
    items.push({
      id: `ART_EXTRA_${extraOrder}`,
      filename: img.filename,
      title: rawTitle || img.filename,
      group,
      groupLabel: ARTIFACT_GROUP_LABELS[group],
      ownerLabel: isHero ? '正傳六俠' : '前傳／正史器物',
      ownerIds: [],
      eraLabel: isHero ? '正傳' : '前傳',
      caption: '官方已發布隨身器物原圖。',
      imagePath: img.webPath,
      order: extraOrder++,
    });
  }

  return items.sort((a, b) => a.order - b.order);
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
      console.log('未偵測到本地 content/ 來源，沿用已淨化公開 JSON 索引（CI 模式）並套用 data/canon-overrides/。');
      return;
    } catch {
      // No pre-built JSON found; fall through to normal empty build
    }
  }

  const canonImages = await walkCanonImages(canonArtDir, publicRoot);

  let skippedPrivateFilesCount = 0;
  let heldVisibilityCount = 0;
  let strippedPrivateSectionsCount = 0;

  interface TempEntryRecord {
    entry: WikiEntry;
    extractedLinks: Array<{ targetId: string; label: string; contextText: string; kind: 'wikilink' | 'frontmatter' }>;
    gallerySpecs: RawGallerySpec[];
  }

  const tempRecords: TempEntryRecord[] = [];
  const countsByPillar: Record<string, number> = {};

  for (const filePath of mdFiles) {
    const rawContent = await readFile(filePath, 'utf8');
    const preprocessed = preprocessRawMarkdownInMemory(rawContent);
    const parsed = matter(preprocessed);
    const data = parsed.data as Record<string, unknown>;

    const rawVis = asString(data.visibility);
    const visibility = rawVis ? rawVis.trim().toLowerCase() : '';
    if (visibility === 'private') {
      skippedPrivateFilesCount++;
      continue;
    }
    if (visibility !== 'public') {
      heldVisibilityCount++;
      console.warn(`[HOLD] 未明確標記 visibility: public，已扣留不發布：${path.relative(rootDir, filePath)} (visibility=${rawVis ?? 'missing'})`);
      continue;
    }

    const filenameBase = path.basename(filePath, '.md');
    const idFromFile = filenameBase.match(/^((?:CHAR|BEAST|ASI|MECH|CONSTRUCT|LOC|SECT|ART|ITEM|ERA|LIFE)_\d{3})/i)?.[1]?.toUpperCase();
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
      const children = await markdownToWikiHast(sec.body, tier, id);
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
      const metadataOrVisualTitleRe = /元數據|基礎資料|核心檔案|分層總表|視覺檔案/;
      let narrativeFallback = '';
      for (const sec of rawSections) {
        if (!sec.body) continue;
        if (sec.title === '總覽' || metadataOrVisualTitleRe.test(sec.title)) continue;
        if (sec.body.trimStart().startsWith('|')) continue;
        const bodyLines = sec.body.split('\n');
        const paraLines: string[] = [];
        for (const rawLine of bodyLines) {
          const trimmed = rawLine.trim();
          if (!trimmed) {
            if (paraLines.length > 0) break;
            continue;
          }
          if (/^#{1,6}\s+/.test(trimmed) || trimmed.startsWith('|')) continue;
          if (paraLines.length === 0 && /^[-*]\s+/.test(trimmed)) {
            paraLines.push(trimmed.replace(/^[-*]\s+/, '').trim());
            break;
          }
          paraLines.push(trimmed);
        }
        if (paraLines.length > 0) {
          narrativeFallback = stripMarkdownToPlainText(paraLines.join(' ')).slice(0, 120);
          if (narrativeFallback) break;
        }
      }
      summary = narrativeFallback || plainChunks[0]?.slice(0, 100) || `${name}（條目簡介待補）`;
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
        const children = await markdownToWikiHast(bodyWithoutHeading, 'endgame', id);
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
    const rawFit = asString(data.image_fit)?.toLowerCase();
    const imageFit: 'cover' | 'contain' | undefined =
      rawFit === 'contain' ? 'contain' : rawFit === 'cover' ? 'cover' : undefined;
    const artStatus = asString(data.art_status);
    const gallerySpecs = asRawGallerySpecs(data.gallery);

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
      imagePath: null,
      storycardPath: null,
      imageMissing: true,
      ...(imageFit ? { imageFit } : {}),
      ...(artStatus ? { artStatus } : {}),
      requestedImageName,
      requestedStorycardName,
      monogram: computeMonogram(name),
      sections: publicSections,
      ...(authorMode && privateSections && privateSections.length > 0 ? { privateSections } : {}),
      outgoingLinks: [],
      backlinks: [],
      plainText: plainChunks.join(' ').slice(0, 4000),
      sourceFolder,
    };

    tempRecords.push({ entry, extractedLinks: combinedLinks, gallerySpecs });
  }

  // Global two-layer automatic image matching (ID prefix -> Chinese canonical name fallback)
  const imageMatchSummary = matchCanonImagesBatch(
    tempRecords.map((r) => ({
      id: r.entry.id,
      name: r.entry.name,
      category: r.entry.category,
      requestedPortrait: r.entry.requestedImageName,
      requestedStorycard: r.entry.requestedStorycardName,
      requestedGalleryFiles: r.gallerySpecs.map((g) => g.file),
    })),
    canonImages,
  );
  for (const rec of tempRecords) {
    const matched = imageMatchSummary.byId.get(rec.entry.id);
    if (matched) {
      rec.entry.imagePath = matched.imagePath;
      rec.entry.storycardPath = matched.storycardPath;
      rec.entry.imageMissing = matched.imageMissing;
      if (rec.gallerySpecs.length > 0) {
        const resolvedGallery: EntryGalleryImage[] = [];
        for (const spec of rec.gallerySpecs) {
          const webPath = matched.galleryPaths[spec.file];
          if (webPath) {
            resolvedGallery.push({
              filename: spec.file,
              imagePath: webPath,
              title: spec.title,
              ...(spec.caption ? { caption: spec.caption } : {}),
              ...(spec.roleLabel ? { roleLabel: spec.roleLabel } : {}),
            });
          }
        }
        if (resolvedGallery.length > 0) {
          rec.entry.gallery = resolvedGallery;
        }
      }
    }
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
    construct: 12,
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
  const artifacts = scanArtifactGallery(canonImages);

  const wikiIndex: WikiIndex = {
    generatedAt,
    authorMode,
    totalEntries: entries.length,
    pillars,
    eras,
    tags,
    covers,
    artifacts,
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

  const orphanImagePaths = imageMatchSummary.orphanImages.map((img) => img.webPath);

  const manifest: BuildManifest = {
    generatedAt,
    authorMode,
    totalParsedEntries: entries.length,
    countsByPillar,
    skippedPrivateFilesCount,
    heldVisibilityCount,
    skippedFolders: [...skippedFolders],
    strippedPrivateSectionsCount,
    matchedPortraitCount,
    matchedStorycardCount,
    coverCount: covers.length,
    artifactGalleryCount: artifacts.length,
    missingImageCount: missingImages.length,
    missingImages,
    layer2MatchedImages: imageMatchSummary.layer2Matches,
    orphanImageCount: orphanImagePaths.length,
    orphanImages: orphanImagePaths,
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
    `官方圖庫檔案數：${canonImages.length}｜主圖：${matchedPortraitCount}（ID 前綴：${imageMatchSummary.layer1EntryCount}／中文正名防呆：${imageMatchSummary.layer2EntryCount}）｜故事圖鑑卡：${matchedStorycardCount}｜器物圖鑑：${artifacts.length}｜書衣封面：${covers.length}｜缺圖佔位數：${missingImages.length}`,
  );
  if (imageMatchSummary.layer2Matches.length > 0) {
    console.log('第二層中文正名防呆匹配清單：');
    for (const m of imageMatchSummary.layer2Matches) {
      console.log(`  - ${m.id}（${m.name}）← ${m.imagePath}`);
    }
  }
  if (orphanImagePaths.length === 0) {
    console.log('未匹配到任何條目的孤兒圖檔清單：無孤兒圖檔（全部已匹配至條目或書衣封面牆）。');
  } else {
    console.log(`未匹配到任何條目的孤兒圖檔清單（共 ${orphanImagePaths.length} 張）：`);
    for (const p of orphanImagePaths) {
      console.log(`  - ${p.replace(/^\/assets\/canon\//, '')}`);
    }
  }
  if (missingTargets.length > 0) {
    console.log(`待補連結目標：${missingTargets.map((m) => `${m.sourceId}->${m.targetId}`).join(', ')}`);
  }
}

main().catch((err) => {
  console.error('建置索引失敗：', err);
  process.exit(1);
});
