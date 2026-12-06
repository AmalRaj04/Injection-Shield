import { isAllowed } from '../unicode/context';
import { codePointsOf, has, type CodePointSet } from '../unicode/sets';

/** A unit's text as code points, computed once and shared by the H rules. */
export interface UnitText {
  index: number;
  text: string;
  cps: number[];
  /** UTF-16 offset of each code point; one extra entry at the end. */
  offsets: number[];
}

export function unitText(index: number, text: string): UnitText {
  const { cps, offsets } = codePointsOf(text);
  return { index, text, cps, offsets };
}

/** A maximal run of matching code points: code point indices [from, to) and UTF-16 [start, end). */
export interface Run {
  from: number;
  to: number;
  start: number;
  end: number;
  cps: number[];
}

export function findRuns(u: UnitText, match: (cps: number[], i: number) => boolean): Run[] {
  const runs: Run[] = [];
  let from = -1;
  for (let i = 0; i <= u.cps.length; i++) {
    const hit = i < u.cps.length && match(u.cps, i);
    if (hit && from < 0) from = i;
    if (!hit && from >= 0) {
      runs.push({
        from,
        to: i,
        start: u.offsets[from] ?? 0,
        end: u.offsets[i] ?? u.text.length,
        cps: u.cps.slice(from, i),
      });
      from = -1;
    }
  }
  return runs;
}

/** Code points in `set` that the context rules do not allow. */
export function disallowedIn(set: CodePointSet): (cps: number[], i: number) => boolean {
  return (cps, i) => has(set, cps[i] ?? -1) && !isAllowed(cps, i);
}
