import { decodeTags } from '../reveal';
import type { Finding } from '../types';
import { TAGS } from '../unicode/sets';
import { codePointLabels, makeFinding } from './registry';
import { disallowedIn, findRuns, type UnitText } from './runs';

/** H1: Unicode tag characters outside a subdivision-flag sequence. */
export function h1Tags(u: UnitText): Finding[] {
  return findRuns(u, disallowedIn(TAGS)).map((run) => {
    const revealed = decodeTags(run.cps);
    return makeFinding({
      ruleId: 'H1',
      severity: 'high',
      unitIndex: u.index,
      start: run.start,
      end: run.end,
      neutralizable: true,
      codePoints: codePointLabels(run.cps),
      ...(revealed ? { revealed } : {}),
    });
  });
}
