import type { Finding } from '../types';
import { isRtlLetter } from '../unicode/context';
import { BIDI_OVERRIDE, has } from '../unicode/sets';
import { codePointLabels, makeFinding } from './registry';
import { findRuns, type UnitText } from './runs';

const EMBED_PUSH = new Set([0x202a, 0x202b, 0x202d, 0x202e]);
const EMBED_POP = 0x202c;
const ISOLATE_PUSH = new Set([0x2066, 0x2067, 0x2068]);
const ISOLATE_POP = 0x2069;

/** Every pop has a matching earlier push and nothing is left open. */
export function isBalanced(cps: readonly number[]): boolean {
  let embeds = 0;
  let isolates = 0;
  for (const cp of cps) {
    if (EMBED_PUSH.has(cp)) embeds++;
    else if (cp === EMBED_POP && --embeds < 0) return false;
    else if (ISOLATE_PUSH.has(cp)) isolates++;
    else if (cp === ISOLATE_POP && --isolates < 0) return false;
  }
  return embeds === 0 && isolates === 0;
}

/** H4: direction overrides/isolates. High in non-RTL text or when unbalanced, else medium. */
export function h4Bidi(u: UnitText): Finding[] {
  const runs = findRuns(u, (cps, i) => has(BIDI_OVERRIDE, cps[i] ?? -1));
  if (runs.length === 0) return [];
  const high = !u.cps.some((cp) => isRtlLetter(cp)) || !isBalanced(u.cps);
  return runs.map((run) =>
    makeFinding({
      ruleId: 'H4',
      severity: high ? 'high' : 'medium',
      unitIndex: u.index,
      start: run.start,
      end: run.end,
      neutralizable: high,
      codePoints: codePointLabels(run.cps),
    }),
  );
}
