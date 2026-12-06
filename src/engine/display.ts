import type { DisplaySegment, Finding, TextUnit } from './types';
import { codePointsOf, formatCodePoint, isInvisible } from './unicode/sets';

const RUN_COMPRESS = 8;

type Kind = DisplaySegment['kind'];

function kindAt(findings: readonly Finding[], offset: number): Kind {
  let kind: Kind = 'normal';
  for (const f of findings) {
    if (offset < f.start || offset >= f.end) continue;
    if (f.tier === 'H') return 'hidden';
    kind = 'flagged';
  }
  return kind;
}

class Builder {
  readonly segments: DisplaySegment[] = [];
  private length = 0;
  private cut = false;
  constructor(private readonly max: number) {}

  get full(): boolean {
    return this.length >= this.max;
  }

  push(text: string, kind: Kind): void {
    if (text.length === 0) return;
    const room = this.max - this.length;
    if (room <= 0 || text.length > room) this.cut = true;
    if (room <= 0) return;
    const piece = text.slice(0, room);
    this.length += piece.length;
    const last = this.segments[this.segments.length - 1];
    if (last && last.kind === kind) last.text += piece;
    else this.segments.push({ text: piece, kind });
  }

  markCut(): void {
    this.cut = true;
  }

  /** Segments, with '…' appended when anything was cut off. */
  finish(): DisplaySegment[] {
    const last = this.segments[this.segments.length - 1];
    if (this.cut && last) last.text += '…';
    return this.segments;
  }
}

/**
 * Plain-string rendering for the UI (SPEC §5.11): invisible code points become ⟦U+XXXX⟧, runs
 * longer than 8 become ⟦U+E0049 … ×143⟧, and characters inside findings are tagged.
 */
export function toDisplayText(
  units: readonly TextUnit[],
  findings: readonly Finding[],
  maxChars = 4000,
): DisplaySegment[] {
  const out = new Builder(maxChars);
  units.forEach((u, n) => {
    if (n > 0) out.push('\n', 'normal');
    const own = findings.filter((f) => f.unitIndex === u.index);
    const { cps, offsets } = codePointsOf(u.text);
    let i = 0;
    while (i < cps.length) {
      if (out.full) {
        out.markCut();
        break;
      }
      const cp = cps[i] ?? 0;
      const kind = kindAt(own, offsets[i] ?? 0);
      if (!isInvisible(cp)) {
        out.push(String.fromCodePoint(cp), kind);
        i++;
        continue;
      }
      let j = i;
      while (j < cps.length && isInvisible(cps[j] ?? 0) && kindAt(own, offsets[j] ?? 0) === kind) {
        j++;
      }
      const run = cps.slice(i, j);
      if (run.length > RUN_COMPRESS) {
        out.push(`⟦${formatCodePoint(cp)} … ×${run.length}⟧`, kind);
      } else {
        out.push(run.map((c) => `⟦${formatCodePoint(c)}⟧`).join(''), kind);
      }
      i = j;
    }
  });
  return out.finish();
}
