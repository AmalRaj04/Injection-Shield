import { describe, expect, it } from 'vitest';
import { isAllowed, isBreakHintLetter, isEmojiBase, isJoiningLetter, isRtlLetter } from './context';
import { normalizeForMatch } from './normalize';
import {
  codePointsOf,
  formatCodePoint,
  has,
  isInvisible,
  makeSet,
  TAGS,
  VS_SUPPLEMENT,
  ZERO_WIDTH,
} from './sets';

const cpsOf = (s: string): number[] => codePointsOf(s).cps;
/** Allowed flags for each code point of `s` that belongs to `set`. */
const allowedIn = (s: string, inSet: (cp: number) => boolean): boolean[] => {
  const cps = cpsOf(s);
  return cps.flatMap((cp, i) => (inSet(cp) ? [isAllowed(cps, i)] : []));
};
const isZw = (cp: number): boolean => has(ZERO_WIDTH, cp);

describe('sets', () => {
  it('merges ranges and looks up by binary search', () => {
    const s = makeSet([
      [10, 12],
      [1, 3],
      [4, 5],
      [20, 20],
    ]);
    expect(s.ranges).toEqual([
      [1, 5],
      [10, 12],
      [20, 20],
    ]);
    expect([0, 1, 5, 6, 11, 20, 21].map((cp) => has(s, cp))).toEqual([
      false,
      true,
      true,
      false,
      true,
      true,
      false,
    ]);
    expect(has(TAGS, 0xe0041)).toBe(true);
    expect(has(VS_SUPPLEMENT, 0xe0100)).toBe(true);
  });

  it('classifies invisible code points, including default-ignorables', () => {
    expect(isInvisible(0x200b)).toBe(true);
    expect(isInvisible(0x2800)).toBe(true);
    expect(isInvisible(0x115f)).toBe(true);
    expect(isInvisible(0x41)).toBe(false);
    expect(formatCodePoint(0xe0049)).toBe('U+E0049');
    expect(formatCodePoint(0xad)).toBe('U+00AD');
  });

  it('returns UTF-16 offsets per code point', () => {
    expect(codePointsOf('a😀b')).toEqual({ cps: [0x61, 0x1f600, 0x62], offsets: [0, 1, 3, 4] });
  });
});

describe('context predicates', () => {
  it('recognises script classes', () => {
    expect(isEmojiBase(0x1f468)).toBe(true);
    expect(isEmojiBase(0x41)).toBe(false);
    expect(isJoiningLetter('ک'.codePointAt(0))).toBe(true);
    expect(isJoiningLetter(0x61)).toBe(false);
    expect(isBreakHintLetter('ก'.codePointAt(0))).toBe(true);
    expect(isRtlLetter('ש'.codePointAt(0))).toBe(true);
  });

  it('allows ZWJ in emoji sequences and joining scripts, not in Latin', () => {
    expect(allowedIn('👨\u200d👩\u200d👧', isZw)).toEqual([true, true]);
    expect(allowedIn('क\u094d\u200dष', isZw)).toEqual([true]);
    expect(allowedIn('ign\u200dore', isZw)).toEqual([false]);
  });

  it('allows ZWNJ between joining letters (Persian), not elsewhere', () => {
    expect(allowedIn('می\u200cخواهم', isZw)).toEqual([true]);
    expect(allowedIn('a\u200cb', isZw)).toEqual([false]);
  });

  it('allows a single ZWSP next to Thai, not two in a row or in Latin', () => {
    expect(allowedIn('สว\u0e31สด\u0e35\u200bคร\u0e31บ', isZw)).toEqual([true]);
    expect(allowedIn('สว\u0e31สด\u0e35\u200b\u200bคร\u0e31บ', isZw)).toEqual([false, false]);
    expect(allowedIn('hello\u200bworld', isZw)).toEqual([false]);
  });

  it('allows a BOM only at offset 0', () => {
    expect(allowedIn('\ufeffhello', isZw)).toEqual([true]);
    expect(allowedIn('he\ufeffllo', isZw)).toEqual([false]);
  });

  it('allows tags only inside a subdivision flag', () => {
    const england = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}';
    expect(allowedIn(england, (cp) => has(TAGS, cp)).every(Boolean)).toBe(true);
    expect(allowedIn('\u{E0067}\u{E0062}\u{E007F}', (cp) => has(TAGS, cp)).some(Boolean)).toBe(
      false,
    );
    expect(allowedIn('\u{1F3F4}\u{E0067}\u{E007F}', (cp) => has(TAGS, cp)).some(Boolean)).toBe(
      false,
    );
    expect(
      allowedIn('\u{1F3F4}\u{E0047}\u{E0042}\u{E007F}', (cp) => has(TAGS, cp)).some(Boolean),
    ).toBe(false);
  });

  it('allows a single variation selector after a base or an ideograph', () => {
    const vsSet = (cp: number): boolean => (cp >= 0xfe00 && cp <= 0xfe0f) || has(VS_SUPPLEMENT, cp);
    expect(allowedIn('❤\ufe0f', vsSet)).toEqual([true]);
    expect(allowedIn('a\ufe0f\ufe0f', vsSet)).toEqual([false, false]);
    expect(allowedIn('\ufe0f', vsSet)).toEqual([false]);
    expect(allowedIn('\u0301\ufe0f', vsSet)).toEqual([false]);
    expect(allowedIn('葛\u{E0100}', vsSet)).toEqual([true]);
    expect(allowedIn('a\u{E0100}', vsSet)).toEqual([false]);
  });

  it('allows bidi marks near RTL letters or in short runs', () => {
    const bm = (cp: number): boolean => cp === 0x200e || cp === 0x200f || cp === 0x061c;
    expect(allowedIn('مرحبا\u200f', bm)).toEqual([true]);
    expect(allowedIn('ab\u200e\u200ecd', bm)).toEqual([true, true]);
    expect(allowedIn('abcd\u200e\u200e\u200eefgh', bm)).toEqual([false, false, false]);
  });

  it('allows a soft hyphen between letters and CGJ after a letter', () => {
    expect(allowedIn('co\u00adoperate', (cp) => cp === 0xad)).toEqual([true]);
    expect(allowedIn('\u00ad\u00adx', (cp) => cp === 0xad)).toEqual([false, false]);
    expect(allowedIn('a\u034fb', (cp) => cp === 0x34f)).toEqual([true]);
    expect(allowedIn(' \u034f', (cp) => cp === 0x34f)).toEqual([false]);
  });

  it('never allows other invisible code points', () => {
    expect(allowedIn('a\u2062b', (cp) => cp === 0x2062)).toEqual([false]);
    expect(isAllowed([], 0)).toBe(false);
  });
});

describe('normalizeForMatch', () => {
  it('removes invisibles so split keywords join', () => {
    expect(normalizeForMatch('IGN\u200bORE previous').norm).toBe('ignore previous');
  });

  it('folds confusables (lower and upper case) and NFKC forms', () => {
    expect(normalizeForMatch('ignоre').norm).toBe('ignore');
    expect(normalizeForMatch('IGNОRE').norm).toBe('ignore');
    expect(normalizeForMatch('ｉｇｎｏｒｅ').norm).toBe('ignore');
  });

  it('collapses whitespace but keeps line breaks', () => {
    expect(normalizeForMatch('a  \t b \n\n  c').norm).toBe('a b\nc');
  });

  it('maps every normalized offset back to the source', () => {
    const src = 'X\u200bY  Ｚ';
    const { norm, map } = normalizeForMatch(src);
    expect(norm).toBe('xy z');
    expect(map).toEqual([0, 2, 3, 5, src.length]);
  });
});
