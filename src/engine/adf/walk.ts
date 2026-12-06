import type { TextUnit, UnitLocation } from '../types';
import { isRecord, type AdfMark } from './types';

export const MAX_DEPTH = 64;
export const MAX_UNITS = 50_000;

/** Per-unit facts the rules need that are not part of the public TextUnit shape. */
export interface UnitMeta {
  /** Id of the nearest enclosing block node; units in different blocks are joined with '\n'. */
  block: number;
  inCode: boolean;
  /** ADF type of the node that produced the unit. */
  nodeType: string;
}

export interface Walked {
  units: TextUnit[];
  meta: UnitMeta[];
  truncated: boolean;
}

const BLOCK_TYPES = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'table',
  'tableRow',
  'tableCell',
  'tableHeader',
  'codeBlock',
  'panel',
  'blockquote',
  'expand',
  'nestedExpand',
  'mediaSingle',
  'mediaGroup',
  'blockCard',
  'embedCard',
  'taskList',
  'taskItem',
  'decisionList',
  'decisionItem',
]);

const CARD_TYPES = new Set(['inlineCard', 'blockCard', 'embedCard']);

type Path = (string | number)[];

interface State {
  units: TextUnit[];
  meta: UnitMeta[];
  truncated: boolean;
  nextBlock: number;
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

function marksOf(node: Record<string, unknown>): AdfMark[] {
  const marks = node.marks;
  if (!Array.isArray(marks)) return [];
  return marks.filter((m): m is AdfMark => isRecord(m) && typeof m.type === 'string');
}

function add(
  s: State,
  text: string | undefined,
  loc: UnitLocation,
  meta: UnitMeta,
  marks?: AdfMark[],
): void {
  if (text === undefined || text.length === 0) return;
  if (s.units.length >= MAX_UNITS) {
    s.truncated = true;
    return;
  }
  const unit: TextUnit = { index: s.units.length, text, loc };
  if (marks && marks.length > 0) unit.marks = marks;
  s.units.push(unit);
  s.meta.push(meta);
}

function attrUnit(path: Path, attr: string, visible: boolean): UnitLocation {
  return { kind: 'attr', path, attr, visible };
}

function unitsForNode(
  s: State,
  node: Record<string, unknown>,
  type: string,
  path: Path,
  meta: UnitMeta,
): void {
  const attrs = isRecord(node.attrs) ? node.attrs : {};
  if (type === 'text') {
    const marks = marksOf(node);
    add(s, str(node.text), { kind: 'text', path, visible: true }, meta, marks);
    for (const mark of marks) {
      if (mark.type !== 'link' || !isRecord(mark.attrs)) continue;
      add(s, str(mark.attrs.href), attrUnit(path, 'link.href', false), meta);
      add(s, str(mark.attrs.title), attrUnit(path, 'link.title', false), meta);
    }
    return;
  }
  if (type === 'media' || type === 'mediaInline') {
    add(s, str(attrs.alt), attrUnit(path, 'alt', false), meta);
    if (attrs.type === 'external') add(s, str(attrs.url), attrUnit(path, 'url', false), meta);
    return;
  }
  if (CARD_TYPES.has(type)) {
    add(s, str(attrs.url), attrUnit(path, 'url', false), meta);
    if (type !== 'embedCard' && attrs.data !== undefined) {
      add(s, JSON.stringify(attrs.data), attrUnit(path, 'data', false), meta);
    }
    return;
  }
  if (type === 'mention' || type === 'status') {
    add(s, str(attrs.text), attrUnit(path, 'text', true), meta);
    return;
  }
  if (type === 'emoji') {
    const text = str(attrs.text);
    if (text) add(s, text, attrUnit(path, 'text', true), meta);
    else add(s, str(attrs.shortName), attrUnit(path, 'shortName', true), meta);
    return;
  }
  if (type === 'expand' || type === 'nestedExpand') {
    add(s, str(attrs.title), attrUnit(path, 'title', true), meta);
  }
}

function visit(
  s: State,
  node: unknown,
  path: Path,
  depth: number,
  block: number,
  inCode: boolean,
): void {
  if (!isRecord(node) || typeof node.type !== 'string') return;
  const type = node.type;
  const ownBlock = BLOCK_TYPES.has(type) ? ++s.nextBlock : block;
  const code = inCode || type === 'codeBlock';
  unitsForNode(s, node, type, path, { block: ownBlock, inCode: code, nodeType: type });
  const content = node.content;
  if (!Array.isArray(content)) return;
  if (depth >= MAX_DEPTH) {
    s.truncated = true;
    return;
  }
  for (let i = 0; i < content.length; i++) {
    if (s.units.length >= MAX_UNITS) {
      s.truncated = true;
      return;
    }
    visit(s, content[i], [...path, 'content', i], depth + 1, ownBlock, code);
  }
}

/** Depth-first walk in document order producing one TextUnit per element in SPEC §5.2. */
export function walkAdf(doc: unknown): Walked {
  const s: State = { units: [], meta: [], truncated: false, nextBlock: 0 };
  visit(s, doc, [], 0, 0, false);
  return { units: s.units, meta: s.meta, truncated: s.truncated };
}
