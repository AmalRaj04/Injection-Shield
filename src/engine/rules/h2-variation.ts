import { decodeVariationSelectors } from '../reveal';
import type { Finding } from '../types';
import { VARIATION_SELECTORS } from '../unicode/sets';
import { codePointLabels, makeFinding } from './registry';
import { disallowedIn, findRuns, type UnitText } from './runs';

/** H2: variation selectors outside a single emoji/IVS position (runs, or after an invisible/mark). */
export function h2Variation(u: UnitText): Finding[] {
  return findRuns(u, disallowedIn(VARIATION_SELECTORS)).map((run) => {
    const revealed = decodeVariationSelectors(run.cps);
    return makeFinding({
      ruleId: 'H2',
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
