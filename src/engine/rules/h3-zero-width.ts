import { decodeZeroWidthBinary } from '../reveal';
import type { Finding, Thresholds } from '../types';
import { ZERO_WIDTH } from '../unicode/sets';
import { codePointLabels, makeFinding } from './registry';
import { disallowedIn, findRuns, type UnitText } from './runs';

/** H3: zero-width characters not allowed by their context. High for runs or many in one unit. */
export function h3ZeroWidth(u: UnitText, t: Thresholds): Finding[] {
  const runs = findRuns(u, disallowedIn(ZERO_WIDTH));
  const total = runs.reduce((n, r) => n + r.cps.length, 0);
  return runs.map((run) => {
    const high = run.cps.length >= t.zeroWidthRunMin || total >= t.zeroWidthCountHigh;
    const revealed = decodeZeroWidthBinary(run.cps);
    return makeFinding({
      ruleId: 'H3',
      severity: high ? 'high' : 'low',
      unitIndex: u.index,
      start: run.start,
      end: run.end,
      neutralizable: high,
      codePoints: codePointLabels(run.cps),
      ...(revealed ? { revealed } : {}),
    });
  });
}
