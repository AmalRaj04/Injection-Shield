import {
  comparePaths,
  dropEmptyText,
  getAt,
  paragraph,
  slotOf,
  textNode,
  widenOverInvisibles,
  type Path,
} from './adf/rebuild';
import { isRecord, type AdfNode } from './adf/types';
import type {
  AdfDoc,
  Change,
  Finding,
  NeutralizeOptions,
  NeutralizeResult,
  RuleId,
  ScanResult,
  TextUnit,
} from './types';

export const DEFAULT_MARKER = '[Injection Shield removed hidden content]';

export function defaultNeutralizeOptions(): NeutralizeOptions {
  return { markerText: DEFAULT_MARKER, severities: ['critical', 'high'] };
}

const CHAR_RULES: ReadonlySet<RuleId> = new Set(['H1', 'H2', 'H3', 'H4', 'H5']);

type Op =
  | { kind: 'text'; path: Path; start: number; end: number; replacement: string; hide: boolean }
  | { kind: 'attr-text'; path: Path; attr: string; start: number; end: number; replacement: string }
  | { kind: 'remove-attr'; path: Path; attr: string }
  | { kind: 'unlink'; path: Path; host: string }
  | { kind: 'replace-node'; path: Path; node: AdfNode };

const PRIORITY: Record<Op['kind'], number> = {
  text: 0,
  'attr-text': 1,
  'remove-attr': 2,
  unlink: 3,
  'replace-node': 4,
};

interface Planned {
  op: Op;
  change: Change;
}

function targets(result: ScanResult, opts: NeutralizeOptions): Finding[] {
  return result.findings.filter((f) => f.neutralizable && opts.severities.includes(f.severity));
}

/** The object holding `attr`: the link mark's attrs for `link.*`, else the node's attrs. */
function attrHolder(node: Record<string, unknown>, attr: string): Record<string, unknown> | null {
  if (attr.startsWith('link.')) {
    const marks = Array.isArray(node.marks) ? node.marks : [];
    const mark = marks.find((m) => isRecord(m) && m.type === 'link');
    return isRecord(mark) && isRecord(mark.attrs) ? mark.attrs : null;
  }
  return isRecord(node.attrs) ? node.attrs : null;
}

function attrKey(attr: string): string {
  return attr.startsWith('link.') ? attr.slice(5) : attr;
}

function removeChars(f: Finding, u: TextUnit): Op {
  const [start, end] = widenOverInvisibles(u.text, f.start, f.end);
  const { path, attr } = u.loc;
  if (u.loc.kind === 'attr' && attr === 'data') return { kind: 'remove-attr', path, attr };
  if (u.loc.kind === 'attr' && attr) {
    return { kind: 'attr-text', path, attr, start, end, replacement: '' };
  }
  return { kind: 'text', path, start, end, replacement: '', hide: false };
}

function replaceRange(f: Finding, u: TextUnit, replacement: string): Op {
  const { path, attr } = u.loc;
  if (u.loc.kind === 'attr' && attr) {
    return { kind: 'attr-text', path, attr, start: f.start, end: f.end, replacement };
  }
  return { kind: 'text', path, start: f.start, end: f.end, replacement, hide: false };
}

function plan(doc: AdfDoc, f: Finding, u: TextUnit): Planned | null {
  const host = f.url?.host ?? 'unknown';
  const change = (kind: Change['kind'], description: string): Change => ({
    findingId: f.id,
    kind,
    description,
  });
  const { path, attr } = u.loc;
  if (CHAR_RULES.has(f.ruleId)) {
    return {
      op: removeChars(f, u),
      change: change('remove-chars', `Removed hidden characters (${f.ruleId}).`),
    };
  }
  switch (f.ruleId) {
    case 'H6':
      return {
        op: {
          kind: 'text',
          path,
          start: 0,
          end: u.text.length,
          replacement: '[hidden text removed]',
          hide: true,
        },
        change: change('replace-text', 'Replaced text formatted to be invisible.'),
      };
    case 'H8':
      return {
        op: { kind: 'remove-attr', path, attr: attr ?? '' },
        change: change('remove-attr', `Removed hidden attribute (${attr ?? 'unknown'}).`),
      };
    case 'L1': {
      const media = getAt(doc, path);
      const parentPath = path.slice(0, -2);
      const parent = getAt(doc, parentPath);
      const wrapped = parent?.type === 'mediaSingle' || parent?.type === 'mediaGroup';
      const label = `[external image removed: ${host}]`;
      return {
        op: {
          kind: 'replace-node',
          path: wrapped ? parentPath : path,
          node: media?.type === 'mediaInline' ? textNode(label) : paragraph(label),
        },
        change: change('replace-node', `Removed external image from ${host}.`),
      };
    }
    case 'L2': {
      const label = `[link removed: ${host}]`;
      if (attr === 'link.href') {
        return {
          op: { kind: 'unlink', path, host },
          change: change('unlink', `Removed link to ${host}.`),
        };
      }
      if (u.loc.kind === 'attr') {
        const card = getAt(doc, path);
        return {
          op: {
            kind: 'replace-node',
            path,
            node: card?.type === 'inlineCard' ? textNode(label) : paragraph(label),
          },
          change: change('replace-node', `Removed link card to ${host}.`),
        };
      }
      return {
        op: replaceRange(f, u, label),
        change: change('replace-text', `Removed link to ${host}.`),
      };
    }
    case 'L3':
      return {
        op: replaceRange(f, u, `[image markup removed: ${host}]`),
        change: change('replace-text', `Removed image markup pointing to ${host}.`),
      };
    default:
      return null;
  }
}

function rangeKey(op: Op): string | null {
  if (op.kind === 'text') return `${JSON.stringify(op.path)}|text`;
  if (op.kind === 'attr-text') return `${JSON.stringify(op.path)}|${op.attr}`;
  return null;
}

/** Within one text value, keep outer edits and drop any edit overlapping one already kept. */
function dropOverlaps(ops: Op[]): Op[] {
  const ranged = ops
    .filter((op) => rangeKey(op) !== null)
    .sort((a, b) => {
      const ka = rangeKey(a) ?? '';
      const kb = rangeKey(b) ?? '';
      if (ka !== kb) return ka < kb ? -1 : 1;
      const [as, ae] = 'start' in a ? [a.start, a.end] : [0, 0];
      const [bs, be] = 'start' in b ? [b.start, b.end] : [0, 0];
      return as - bs || be - ae;
    });
  const kept: Op[] = [];
  let key = '';
  let reach = -1;
  for (const op of ranged) {
    const k = rangeKey(op) ?? '';
    const [s, e] = 'start' in op ? [op.start, op.end] : [0, 0];
    if (k !== key) {
      key = k;
      reach = -1;
    }
    if (s < reach) continue;
    kept.push(op);
    reach = e;
  }
  return [...kept, ...ops.filter((op) => rangeKey(op) === null)];
}

function splice(value: string, start: number, end: number, replacement: string): string {
  return value.slice(0, start) + replacement + value.slice(end);
}

function apply(doc: AdfDoc, op: Op): void {
  const node = getAt(doc, op.path);
  if (!node) return;
  switch (op.kind) {
    case 'text': {
      if (typeof node.text !== 'string') return;
      node.text = splice(node.text, op.start, op.end, op.replacement);
      if (op.hide && Array.isArray(node.marks)) {
        const marks = node.marks.filter((m) => !(isRecord(m) && m.type === 'textColor'));
        if (marks.length > 0) node.marks = marks;
        else delete node.marks;
      }
      return;
    }
    case 'attr-text': {
      const holder = attrHolder(node, op.attr);
      const key = attrKey(op.attr);
      const value = holder?.[key];
      if (holder && typeof value === 'string') {
        holder[key] = splice(value, op.start, op.end, op.replacement);
      }
      return;
    }
    case 'remove-attr': {
      const holder = attrHolder(node, op.attr);
      if (holder) delete holder[attrKey(op.attr)];
      return;
    }
    case 'unlink': {
      if (!Array.isArray(node.marks)) return;
      const marks = node.marks.filter((m) => !(isRecord(m) && m.type === 'link'));
      if (marks.length > 0) node.marks = marks;
      else delete node.marks;
      const slot = slotOf(doc, op.path);
      slot?.list.splice(slot.index + 1, 0, textNode(` [link removed: ${op.host}]`));
      return;
    }
    case 'replace-node': {
      const slot = slotOf(doc, op.path);
      if (slot) slot.list[slot.index] = op.node;
    }
  }
}

function order(a: Op, b: Op): number {
  const byPath = comparePaths(b.path, a.path);
  if (byPath !== 0) return byPath;
  const byKind = PRIORITY[a.kind] - PRIORITY[b.kind];
  if (byKind !== 0) return byKind;
  return ('start' in b ? b.start : 0) - ('start' in a ? a.start : 0);
}

/** SPEC §5.10: remove or replace neutralizable findings in a clone of `doc`, last-first. */
export function neutralizeAdf(
  doc: AdfDoc,
  result: ScanResult,
  opts: NeutralizeOptions,
): NeutralizeResult<AdfDoc> {
  const out = structuredClone(doc);
  const planned = targets(result, opts).flatMap((f) => {
    const u = result.units[f.unitIndex];
    const p = u ? plan(out, f, u) : null;
    return p ? [p] : [];
  });
  for (const op of dropOverlaps(planned.map((p) => p.op)).sort(order)) apply(out, op);
  dropEmptyText(out);
  const changes = planned.map((p) => p.change);
  // L replacements carry their own visible text; the marker only stands in for removed H content.
  const hidden = new Set(result.findings.filter((f) => f.tier === 'H').map((f) => f.id));
  if (changes.some((c) => hidden.has(c.findingId))) {
    out.content.push({
      type: 'paragraph',
      content: [{ type: 'text', text: opts.markerText, marks: [{ type: 'em' }] }],
    });
    changes.push({ findingId: 'marker', kind: 'append-marker', description: 'Added marker.' });
  }
  return { output: out, changes, changed: changes.length > 0 };
}

/** Plain text (summary): remove hidden code points only; never append a marker. */
export function neutralizeText(
  text: string,
  result: ScanResult,
  opts: NeutralizeOptions,
): NeutralizeResult<string> {
  const found = targets(result, opts).filter((f) => CHAR_RULES.has(f.ruleId) && f.unitIndex === 0);
  const ops: Op[] = found.map((f) => {
    const [start, end] = widenOverInvisibles(text, f.start, f.end);
    return { kind: 'text', path: [], start, end, replacement: '', hide: false };
  });
  let output = text;
  for (const op of dropOverlaps(ops).sort(order)) {
    if (op.kind === 'text') output = splice(output, op.start, op.end, '');
  }
  const changes: Change[] = found.map((f) => ({
    findingId: f.id,
    kind: 'remove-chars',
    description: `Removed hidden characters (${f.ruleId}).`,
  }));
  return { output, changes, changed: changes.length > 0 };
}
