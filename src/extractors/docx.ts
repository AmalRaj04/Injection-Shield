import { XMLParser } from 'fast-xml-parser';
import { unzipSync } from 'fflate';
import type { ExtractedFile, HiddenReason } from '../engine/index';
import { deltaE, luminance, parseHex } from '../engine/rules/h6-hidden-style';
import { TextBuilder } from './builder';

export const MAX_UNZIPPED_BYTES = 50 * 1024 * 1024;
const MAX_DEPTH = 200;

/** A preserveOrder node from fast-xml-parser: one tag key with children, plus `:@` attributes. */
type XNode = Record<string, unknown>;

interface RunProps {
  vanish?: boolean;
  color?: string;
  sz?: number;
  shd?: string;
  highlight?: string;
}

const HIGHLIGHT_HEX: Record<string, string> = {
  white: '#ffffff',
  black: '#000000',
  yellow: '#ffff00',
  green: '#00ff00',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  blue: '#0000ff',
  red: '#ff0000',
  lightgray: '#c0c0c0',
  darkgray: '#808080',
};

export class DocxTooLargeError extends Error {}

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '',
  trimValues: false,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
});

function tagOf(node: XNode): string | undefined {
  return Object.keys(node).find((k) => k !== ':@');
}
function childrenOf(node: XNode): XNode[] {
  const tag = tagOf(node);
  const v = tag ? node[tag] : undefined;
  return Array.isArray(v) ? (v as XNode[]) : [];
}
function attr(node: XNode, name: string): string | undefined {
  const a = node[':@'];
  if (typeof a !== 'object' || a === null) return undefined;
  const v = (a as Record<string, unknown>)[name];
  return typeof v === 'string' ? v : undefined;
}
function child(node: XNode, tag: string): XNode | undefined {
  return childrenOf(node).find((c) => tagOf(c) === tag);
}
const on = (node: XNode | undefined): boolean => {
  if (!node) return false;
  const v = attr(node, 'w:val');
  return v === undefined || !['0', 'false', 'off'].includes(v.toLowerCase());
};

function readRPr(rPr: XNode | undefined): RunProps {
  if (!rPr) return {};
  const p: RunProps = {};
  if (on(child(rPr, 'w:vanish')) || on(child(rPr, 'w:specVanish')) || on(child(rPr, 'w:webHidden')))
    p.vanish = true;
  const color = attr(child(rPr, 'w:color') ?? {}, 'w:val');
  if (color && color.toLowerCase() !== 'auto') p.color = `#${color}`;
  const sz = Number(attr(child(rPr, 'w:sz') ?? {}, 'w:val'));
  if (Number.isFinite(sz) && sz > 0) p.sz = sz;
  const shd = attr(child(rPr, 'w:shd') ?? {}, 'w:fill');
  if (shd && shd.toLowerCase() !== 'auto') p.shd = `#${shd}`;
  const hl = attr(child(rPr, 'w:highlight') ?? {}, 'w:val')?.toLowerCase();
  if (hl && HIGHLIGHT_HEX[hl]) p.highlight = HIGHLIGHT_HEX[hl];
  return p;
}

/** Run properties per style id, following `w:basedOn` (bounded). */
function readStyles(xml: XNode[] | undefined): {
  styles: Map<string, RunProps>;
  defaults: RunProps;
} {
  const raw = new Map<string, { basedOn?: string; props: RunProps }>();
  let defaults: RunProps = {};
  const root = xml?.find((n) => tagOf(n) === 'w:styles');
  for (const n of root ? childrenOf(root) : []) {
    const tag = tagOf(n);
    if (tag === 'w:docDefaults') {
      defaults = readRPr(child(child(n, 'w:rPrDefault') ?? {}, 'w:rPr'));
    } else if (tag === 'w:style') {
      const id = attr(n, 'w:styleId');
      if (!id) continue;
      const basedOn = attr(child(n, 'w:basedOn') ?? {}, 'w:val');
      raw.set(id, { ...(basedOn ? { basedOn } : {}), props: readRPr(child(n, 'w:rPr')) });
    }
  }
  const styles = new Map<string, RunProps>();
  for (const id of raw.keys()) {
    const chain: RunProps[] = [];
    let cur: string | undefined = id;
    for (let i = 0; cur && i < 20; i++) {
      const s = raw.get(cur);
      if (!s) break;
      chain.unshift(s.props);
      cur = s.basedOn;
    }
    styles.set(id, Object.assign({}, ...chain) as RunProps);
  }
  return { styles, defaults };
}

function hiddenReason(p: RunProps, nearWhite: number, tinyPt: number): HiddenReason | undefined {
  if (p.vanish) return 'docx-vanish';
  const fg = parseHex(p.color);
  if (fg && luminance(fg) >= nearWhite) return 'docx-near-white';
  if (p.sz !== undefined && p.sz / 2 < tinyPt) return 'docx-tiny-font';
  const bg = parseHex(p.shd) ?? parseHex(p.highlight);
  if (fg && bg && deltaE(fg, bg) < 5) return 'docx-same-as-shading';
  return undefined;
}

function textOf(node: XNode): string {
  const parts: string[] = [];
  for (const c of childrenOf(node)) {
    const t = c['#text'];
    if (typeof t === 'string' || typeof t === 'number') parts.push(String(t));
  }
  return parts.join('');
}

/** SPEC §6.3: text from DOCX parts, with runs hidden by vanish, colour, size or shading. */
export function extractDocx(
  bytes: Uint8Array,
  opts: { nearWhite: number; tinyFontPt: number; longPropertyChars: number; maxChars?: number },
): ExtractedFile {
  let unzippedTotal = 0;
  const wanted = (name: string): boolean =>
    name === 'word/document.xml' ||
    name === 'word/styles.xml' ||
    /^word\/(header|footer)\d{0,3}\.xml$/.test(name) ||
    /^word\/(footnotes|endnotes|comments)\.xml$/.test(name) ||
    name === 'docProps/core.xml' ||
    name === 'docProps/custom.xml';
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (!wanted(f.name)) return false;
      unzippedTotal += f.originalSize;
      if (unzippedTotal > MAX_UNZIPPED_BYTES) throw new DocxTooLargeError('docx: too large');
      return true;
    },
  });
  const xml = (name: string): XNode[] | undefined => {
    const f = files[name];
    return f ? (parser.parse(new TextDecoder().decode(f)) as XNode[]) : undefined;
  };

  const { styles, defaults } = readStyles(xml('word/styles.xml'));
  const out = new TextBuilder(opts.maxChars);
  const warnings: string[] = [];

  const walk = (nodes: XNode[], paraProps: RunProps, depth: number): void => {
    if (depth > MAX_DEPTH) {
      if (warnings.length === 0) warnings.push('docx: nesting too deep');
      return;
    }
    for (const n of nodes) {
      if (out.full) return;
      const tag = tagOf(n);
      if (tag === 'w:p') {
        const styleId = attr(child(child(n, 'w:pPr') ?? {}, 'w:pStyle') ?? {}, 'w:val');
        const pProps = { ...defaults, ...(styleId ? styles.get(styleId) : {}) };
        walk(childrenOf(n), pProps, depth + 1);
        out.newline();
      } else if (tag === 'w:r') {
        const rPr = child(n, 'w:rPr');
        const rStyle = attr(child(rPr ?? {}, 'w:rStyle') ?? {}, 'w:val');
        const props = { ...paraProps, ...(rStyle ? styles.get(rStyle) : {}), ...readRPr(rPr) };
        const reason = hiddenReason(props, opts.nearWhite, opts.tinyFontPt);
        for (const c of childrenOf(n)) {
          const ct = tagOf(c);
          if (ct === 'w:t' || ct === 'w:delText') out.append(textOf(c), reason);
          else if (ct === 'w:tab') out.append('\t', reason);
          else if (ct === 'w:br' || ct === 'w:cr') out.append('\n', reason);
        }
      } else if (tag && tag !== '#text' && tag !== 'w:rPr' && tag !== 'w:pPr') {
        walk(childrenOf(n), paraProps, depth + 1);
      }
    }
  };

  const parts = Object.keys(files)
    .filter((n) => n.startsWith('word/') && n !== 'word/styles.xml')
    .sort((a, b) =>
      a === 'word/document.xml' ? -1 : b === 'word/document.xml' ? 1 : a < b ? -1 : 1,
    );
  for (const name of parts) walk(xml(name) ?? [], defaults, 0);

  // Document properties are not shown on the page but AI tools may read them. Short values
  // (author, title, dates) are ordinary metadata; only long free text counts as hidden.
  const props: string[] = [];
  const collect = (nodes: XNode[], depth: number): void => {
    if (depth > MAX_DEPTH) return;
    for (const n of nodes) {
      const t = n['#text'];
      if (typeof t === 'string' && t.trim()) props.push(t.trim());
      else collect(childrenOf(n), depth + 1);
    }
  };
  for (const name of ['docProps/core.xml', 'docProps/custom.xml']) collect(xml(name) ?? [], 0);
  if (props.length > 0) {
    out.newline();
    out.append('--- document properties ---\n');
    for (const p of props) {
      out.append(p, p.length >= opts.longPropertyChars ? 'docx-properties' : undefined);
      out.append('\n');
    }
  }

  return {
    kind: 'docx',
    text: out.text(),
    hiddenSpans: out.spans,
    truncated: out.truncated,
    warnings,
  };
}
