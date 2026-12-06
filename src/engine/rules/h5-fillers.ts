import type { Finding, Thresholds } from '../types';
import {
  BIDI_MARKS,
  BRAILLE_BLANK,
  HANGUL_FILLERS,
  INTERLINEAR,
  INVISIBLE_MATH,
  makeSet,
  OTHER_INVISIBLE,
  SOFT_HYPHEN,
  type CodePointSet,
} from '../unicode/sets';
import { codePointLabels, makeFinding } from './registry';
import { disallowedIn, findRuns, type UnitText } from './runs';

const FILLERS = makeSet([
  ...INVISIBLE_MATH.ranges,
  ...HANGUL_FILLERS.ranges,
  ...INTERLINEAR.ranges,
  ...OTHER_INVISIBLE.ranges,
]);

function groups(t: Thresholds): { set: CodePointSet; min: number }[] {
  return [
    { set: FILLERS, min: t.fillerRunMin },
    { set: BRAILLE_BLANK, min: t.brailleBlankRunMin },
    { set: SOFT_HYPHEN, min: t.softHyphenRunMin },
    { set: BIDI_MARKS, min: 3 },
  ];
}

/** H5: invisible fillers. Runs at or above the group minimum are high; shorter ones low. */
export function h5Fillers(u: UnitText, t: Thresholds): Finding[] {
  return groups(t).flatMap(({ set, min }) =>
    findRuns(u, disallowedIn(set)).map((run) => {
      const high = run.cps.length >= min;
      return makeFinding({
        ruleId: 'H5',
        severity: high ? 'high' : 'low',
        unitIndex: u.index,
        start: run.start,
        end: run.end,
        neutralizable: high,
        codePoints: codePointLabels(run.cps),
      });
    }),
  );
}
