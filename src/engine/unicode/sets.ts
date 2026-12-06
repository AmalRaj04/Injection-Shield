/** Code point sets from SPEC §5.3, as sorted, merged ranges with binary-search lookup. */

export type Range = readonly [number, number];

export interface CodePointSet {
  readonly ranges: readonly Range[];
}

export function makeSet(ranges: readonly Range[]): CodePointSet {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [lo, hi] of sorted) {
    const last = merged[merged.length - 1];
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi);
    else merged.push([lo, hi]);
  }
  return { ranges: merged };
}

export function has(set: CodePointSet, cp: number): boolean {
  const r = set.ranges;
  let lo = 0;
  let hi = r.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const range = r[mid];
    if (!range) return false;
    if (cp < range[0]) hi = mid - 1;
    else if (cp > range[1]) lo = mid + 1;
    else return true;
  }
  return false;
}

function single(...cps: number[]): Range[] {
  return cps.map((cp) => [cp, cp] as const);
}

export const TAGS = makeSet([[0xe0000, 0xe007f]]);
export const TAG_PRINTABLE = makeSet([[0xe0020, 0xe007e]]);
export const CANCEL_TAG = 0xe007f;
export const VS_BASIC = makeSet([[0xfe00, 0xfe0f]]);
export const VS_SUPPLEMENT = makeSet([[0xe0100, 0xe01ef]]);
export const VARIATION_SELECTORS = makeSet([...VS_BASIC.ranges, ...VS_SUPPLEMENT.ranges]);
export const ZERO_WIDTH = makeSet(single(0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x180e));
export const BIDI_OVERRIDE = makeSet([
  [0x202a, 0x202e],
  [0x2066, 0x2069],
]);
export const BIDI_MARKS = makeSet(single(0x200e, 0x200f, 0x061c));
export const INVISIBLE_MATH = makeSet([[0x2061, 0x2064]]);
export const HANGUL_FILLERS = makeSet(single(0x115f, 0x1160, 0x3164, 0xffa0));
export const BRAILLE_BLANK = makeSet(single(0x2800));
export const SOFT_HYPHEN = makeSet(single(0x00ad));
export const INTERLINEAR = makeSet([[0xfff9, 0xfffb]]);
export const OTHER_INVISIBLE = makeSet([
  [0x034f, 0x034f],
  [0x17b4, 0x17b5],
  [0x1d173, 0x1d17a],
]);

/** Union of every set above: code points a reader cannot see. */
export const ALL_INVISIBLE = makeSet([
  ...TAGS.ranges,
  ...VARIATION_SELECTORS.ranges,
  ...ZERO_WIDTH.ranges,
  ...BIDI_OVERRIDE.ranges,
  ...BIDI_MARKS.ranges,
  ...INVISIBLE_MATH.ranges,
  ...HANGUL_FILLERS.ranges,
  ...BRAILLE_BLANK.ranges,
  ...SOFT_HYPHEN.ranges,
  ...INTERLINEAR.ranges,
  ...OTHER_INVISIBLE.ranges,
]);

export const DEFAULT_IGNORABLE = /\p{Default_Ignorable_Code_Point}/u;

/** Invisible by our sets or by Unicode's Default_Ignorable_Code_Point property. */
export function isInvisible(cp: number): boolean {
  return has(ALL_INVISIBLE, cp) || DEFAULT_IGNORABLE.test(String.fromCodePoint(cp));
}

export function formatCodePoint(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

/** Code points of `text` with their UTF-16 offsets; `offsets[cps.length] === text.length`. */
export function codePointsOf(text: string): { cps: number[]; offsets: number[] } {
  const cps: number[] = [];
  const offsets: number[] = [];
  let i = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    cps.push(cp);
    offsets.push(i);
    i += ch.length;
  }
  offsets.push(i);
  return { cps, offsets };
}
