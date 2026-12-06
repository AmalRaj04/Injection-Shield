import { mapRange, type Corpus } from '../adf/corpus';
import type { Finding, Thresholds } from '../types';
import { makeFinding } from './registry';

export function i4Patterns(t: Thresholds): RegExp[] {
  const min = Math.max(1, t.base64BlobMinChars);
  return [new RegExp(`[A-Za-z0-9+/]{${min},10000}={0,2}`, 'g'), /(?:[0-9a-f]{2}){100,5000}/gi];
}

/** I4: long base64 or hex blobs in visible text. Info only: recorded, never acted on. */
export function i4Blobs(visible: Corpus, t: Thresholds): Finding[] {
  const out: Finding[] = [];
  for (const re of i4Patterns(t)) {
    for (const m of visible.text.matchAll(re)) {
      const range = mapRange(visible, m.index, m.index + m[0].length);
      if (!range) continue;
      out.push(
        makeFinding({
          ruleId: 'I4',
          severity: 'info',
          unitIndex: range.unitIndex,
          start: range.start,
          end: range.end,
          neutralizable: false,
        }),
      );
    }
  }
  return out;
}
