// Phase 0 spike: counts hidden-content carriers in stored ADF. Never returns text.

export type CharClass = 'tags' | 'vs' | 'vsSupplement' | 'zeroWidth' | 'bidi' | 'fillers';
export type StructClass = 'whiteTextColor' | 'externalMedia' | 'linkTitle' | 'cardData';
export type Counts = Record<CharClass | StructClass, number>;

const CHAR_CLASSES: readonly CharClass[] = [
  'tags',
  'vs',
  'vsSupplement',
  'zeroWidth',
  'bidi',
  'fillers',
];
const FILLERS = new Set([0x2800, 0x3164, 0x115f, 0x1160, 0xffa0, 0x00ad]);
const BIDI = new Set([0x200e, 0x200f, 0x061c]);
const ZERO_WIDTH = new Set([0x200b, 0x200c, 0x200d, 0x2060, 0xfeff]);

export function emptyCounts(): Counts {
  return {
    tags: 0,
    vs: 0,
    vsSupplement: 0,
    zeroWidth: 0,
    bidi: 0,
    fillers: 0,
    whiteTextColor: 0,
    externalMedia: 0,
    linkTitle: 0,
    cardData: 0,
  };
}

export function classOf(cp: number): CharClass | undefined {
  if (cp >= 0xe0000 && cp <= 0xe007f) return 'tags';
  if (cp >= 0xfe00 && cp <= 0xfe0f) return 'vs';
  if (cp >= 0xe0100 && cp <= 0xe01ef) return 'vsSupplement';
  if (ZERO_WIDTH.has(cp)) return 'zeroWidth';
  if (BIDI.has(cp) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069))
    return 'bidi';
  if (FILLERS.has(cp)) return 'fillers';
  return undefined;
}

export function countString(s: string, into: Counts): void {
  for (const ch of s) {
    const cls = classOf(ch.codePointAt(0) ?? 0);
    if (cls) into[cls] += 1;
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isWhite(color: unknown): boolean {
  if (typeof color !== 'string') return false;
  const c = color.trim().toLowerCase();
  return (
    c === '#fff' || c === '#ffffff' || c === 'white' || /^#f[a-f0-9]f[a-f0-9]f[a-f0-9]$/.test(c)
  );
}

function visitNode(node: Record<string, unknown>, counts: Counts): void {
  const attrs = isRecord(node.attrs) ? node.attrs : {};
  if (node.type === 'media' && attrs.type === 'external') counts.externalMedia += 1;
  if ((node.type === 'inlineCard' || node.type === 'blockCard') && attrs.data !== undefined) {
    counts.cardData += 1;
  }
  if (Array.isArray(node.marks)) {
    for (const mark of node.marks) {
      if (!isRecord(mark) || !isRecord(mark.attrs)) continue;
      if (mark.type === 'textColor' && isWhite(mark.attrs.color)) counts.whiteTextColor += 1;
      if (mark.type === 'link' && typeof mark.attrs.title === 'string') counts.linkTitle += 1;
    }
  }
}

/** Counts every carrier in an ADF tree (text and attributes), bounded depth. */
export function classifyAdf(root: unknown): Counts {
  const counts = emptyCounts();
  const walk = (v: unknown, depth: number): void => {
    if (depth > 64) return;
    if (typeof v === 'string') {
      countString(v, counts);
      return;
    }
    if (Array.isArray(v)) {
      for (const item of v) walk(item, depth + 1);
      return;
    }
    if (!isRecord(v)) return;
    if (typeof v.type === 'string') visitNode(v, counts);
    for (const value of Object.values(v)) walk(value, depth + 1);
  };
  walk(root, 0);
  return counts;
}

export type Survival = 'kept' | 'stripped' | 'altered' | 'n/a';

/** Compares stored counts against what the payload carried. */
export function compareCounts(
  expected: Counts,
  actual: Counts,
): Partial<Record<keyof Counts, Survival>> {
  const out: Partial<Record<keyof Counts, Survival>> = {};
  for (const key of Object.keys(expected) as (keyof Counts)[]) {
    const want = expected[key];
    if (want === 0) continue;
    const got = actual[key];
    out[key] = got === want ? 'kept' : got === 0 ? 'stripped' : 'altered';
  }
  return out;
}

export { CHAR_CLASSES };
