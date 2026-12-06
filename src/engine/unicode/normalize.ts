import { CONFUSABLES } from './confusables';
import { isInvisible } from './sets';

export interface Normalized {
  norm: string;
  /** `map[i]` is the source UTF-16 offset for `norm[i]`; `map[norm.length] === source.length`. */
  map: number[];
}

export const SPACE = /\s/u;
export const LINE_BREAK = /[\n\r\v\f\u0085\u2028\u2029]/u;

/**
 * Matching normalization (SPEC §5.8): drop invisible code points, NFKC per code point, lower-case,
 * fold confusables, collapse whitespace. Lower-casing runs before the fold so upper-case look-alikes
 * fold too. Whitespace runs containing a line break collapse to '\n' (other runs to ' ') so that
 * line-anchored rules and sentence splitting still work.
 */
export function normalizeForMatch(source: string): Normalized {
  const out: string[] = [];
  const map: number[] = [];
  let last = '';
  let offset = 0;
  for (const ch of source) {
    const cp = ch.codePointAt(0) ?? 0;
    const at = offset;
    offset += ch.length;
    if (cp >= 0x80 && isInvisible(cp)) continue;
    const expanded = cp < 0x80 ? ch.toLowerCase() : ch.normalize('NFKC').toLocaleLowerCase('en');
    for (const c of expanded) {
      const folded = CONFUSABLES[c] ?? c;
      if (SPACE.test(folded)) {
        const brk = LINE_BREAK.test(folded);
        if (last === ' ' || last === '\n') {
          if (brk && last === ' ') {
            out[out.length - 1] = '\n';
            last = '\n';
          }
          continue;
        }
        last = brk ? '\n' : ' ';
        out.push(last);
        map.push(at);
        continue;
      }
      out.push(folded);
      for (let k = 0; k < folded.length; k++) map.push(at);
      last = folded;
    }
  }
  map.push(source.length);
  return { norm: out.join(''), map };
}
