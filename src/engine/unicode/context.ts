import {
  BIDI_MARKS,
  CANCEL_TAG,
  has,
  isInvisible,
  OTHER_INVISIBLE,
  SOFT_HYPHEN,
  TAGS,
  VS_BASIC,
  VS_SUPPLEMENT,
} from './sets';

// Allow-context predicates (SPEC §5.4). Every regex tests a single code point: no quantifiers.

export const EMOJI_BASE = /[\p{Extended_Pictographic}\p{Emoji_Modifier}]/u;
export const JOINING_SCRIPTS =
  /[\p{Script_Extensions=Arabic}\p{Script_Extensions=Syriac}\p{Script_Extensions=Thaana}\p{Script_Extensions=Nko}\p{Script_Extensions=Mongolian}\p{Script_Extensions=Devanagari}\p{Script_Extensions=Bengali}\p{Script_Extensions=Gurmukhi}\p{Script_Extensions=Gujarati}\p{Script_Extensions=Oriya}\p{Script_Extensions=Tamil}\p{Script_Extensions=Telugu}\p{Script_Extensions=Kannada}\p{Script_Extensions=Malayalam}\p{Script_Extensions=Sinhala}\p{Script_Extensions=Myanmar}\p{Script_Extensions=Khmer}\p{Script_Extensions=Tibetan}\p{Script_Extensions=Hebrew}]/u;
export const LETTER_OR_MARK = /[\p{L}\p{M}]/u;
export const LETTER = /\p{L}/u;
export const MARK = /\p{M}/u;
export const BREAK_HINT_SCRIPTS =
  /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
export const IDEOGRAPH = /\p{Ideographic}/u;
export const RTL =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

function test(re: RegExp, cp: number | undefined): boolean {
  return cp !== undefined && re.test(String.fromCodePoint(cp));
}

export function isEmojiBase(cp: number | undefined): boolean {
  return cp === 0xfe0f || cp === 0x20e3 || test(EMOJI_BASE, cp);
}

export function isJoiningLetter(cp: number | undefined): boolean {
  return test(LETTER_OR_MARK, cp) && test(JOINING_SCRIPTS, cp);
}

export function isBreakHintLetter(cp: number | undefined): boolean {
  return test(LETTER, cp) && test(BREAK_HINT_SCRIPTS, cp);
}

export function isIdeograph(cp: number | undefined): boolean {
  return test(IDEOGRAPH, cp);
}

export function isRtlLetter(cp: number | undefined): boolean {
  return test(RTL, cp);
}

export function isLetter(cp: number | undefined): boolean {
  return test(LETTER, cp);
}

const TAG_SEQ_INNER = (cp: number): boolean =>
  (cp >= 0xe0030 && cp <= 0xe0039) || (cp >= 0xe0061 && cp <= 0xe007a);

/** A valid flag sequence holds at most 7 inner tags plus the cancel tag. */
const MAX_TAG_SEQ = 8;

/** U+1F3F4, then 2–7 tag digits/letters, then U+E007F (subdivision flags such as England). */
function inEmojiTagSequence(cps: number[], i: number): boolean {
  // Bounded walks: a longer run can never be a flag, and unbounded walks are quadratic.
  let start = i;
  while (start > 0 && i - start <= MAX_TAG_SEQ && has(TAGS, cps[start - 1] ?? -1)) start--;
  let end = i;
  while (end + 1 < cps.length && end - i <= MAX_TAG_SEQ && has(TAGS, cps[end + 1] ?? -1)) end++;
  if (end - start + 1 > MAX_TAG_SEQ) return false;
  if (cps[start - 1] !== 0x1f3f4 || cps[end] !== CANCEL_TAG) return false;
  const inner = end - start;
  if (inner < 2 || inner > 7) return false;
  for (let k = start; k < end; k++) if (!TAG_SEQ_INNER(cps[k] ?? -1)) return false;
  return true;
}

/** Length of the run around `i`, counted up to `cap` (callers only compare against small limits). */
function runLength(cps: number[], i: number, inSet: (cp: number) => boolean, cap: number): number {
  let lo = i;
  while (lo > 0 && i - lo < cap && inSet(cps[lo - 1] ?? -1)) lo--;
  let hi = i;
  while (hi + 1 < cps.length && hi - i < cap && inSet(cps[hi + 1] ?? -1)) hi++;
  return Math.min(cap, hi - lo + 1);
}

function rtlNearby(cps: number[], i: number): boolean {
  for (let k = Math.max(0, i - 3); k <= Math.min(cps.length - 1, i + 3); k++) {
    if (k !== i && isRtlLetter(cps[k])) return true;
  }
  return false;
}

/** True when the invisible code point at `i` is legitimate in its context (SPEC §5.4 table). */
export function isAllowed(cps: number[], i: number): boolean {
  const cp = cps[i];
  if (cp === undefined) return false;
  const prev = cps[i - 1];
  const next = cps[i + 1];
  switch (cp) {
    case 0x200d:
      return (
        (isEmojiBase(prev) && isEmojiBase(next)) || (isJoiningLetter(prev) && isJoiningLetter(next))
      );
    case 0x200c:
      return isJoiningLetter(prev) && isJoiningLetter(next);
    case 0x200b:
      return (
        !(prev !== undefined && isInvisible(prev)) &&
        !(next !== undefined && isInvisible(next)) &&
        (isBreakHintLetter(prev) || isBreakHintLetter(next))
      );
    case 0xfeff:
      return i === 0;
    case 0x034f:
      return isLetter(prev) && !(next !== undefined && has(OTHER_INVISIBLE, next));
    default:
      break;
  }
  if (has(TAGS, cp)) return inEmojiTagSequence(cps, i);
  if (has(VS_BASIC, cp)) {
    const isVs = (c: number): boolean => has(VS_BASIC, c) || has(VS_SUPPLEMENT, c);
    return (
      prev !== undefined &&
      !isVs(prev) &&
      !(next !== undefined && isVs(next)) &&
      !test(MARK, prev) &&
      !isInvisible(prev)
    );
  }
  if (has(VS_SUPPLEMENT, cp)) {
    return isIdeograph(prev) && !(next !== undefined && has(VS_SUPPLEMENT, next));
  }
  if (has(BIDI_MARKS, cp)) {
    return rtlNearby(cps, i) || runLength(cps, i, (c) => has(BIDI_MARKS, c), 3) <= 2;
  }
  if (has(SOFT_HYPHEN, cp)) {
    return isLetter(prev) && isLetter(next);
  }
  return false;
}
