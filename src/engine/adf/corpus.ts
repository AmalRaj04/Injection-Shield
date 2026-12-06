/** One piece of corpus text and where it came from. */
export interface CorpusPart {
  unitIndex: number;
  text: string;
  /** Offset of `text` within the unit (non-zero for file hidden spans). */
  unitStart: number;
  block: number;
  /** Adjacent tight parts in the same block join with no separator (consecutive ADF text nodes). */
  tight: boolean;
  inCode: boolean;
  /** Revealed (decoded) text: every match maps to this fixed range of the source finding. */
  fixed?: { start: number; end: number };
  sourceFindingId?: string;
}

export interface Segment extends CorpusPart {
  start: number;
  end: number;
}

export interface Corpus {
  text: string;
  segments: Segment[];
}

export interface MappedRange {
  unitIndex: number;
  start: number;
  end: number;
  inCode: boolean;
  sourceFindingId?: string;
}

function separator(prev: CorpusPart, cur: CorpusPart): string {
  if (prev.block !== cur.block) return '\n';
  return prev.tight && cur.tight ? '' : ' ';
}

export function buildCorpus(parts: CorpusPart[]): Corpus {
  const chunks: string[] = [];
  const segments: Segment[] = [];
  let pos = 0;
  let prev: CorpusPart | undefined;
  for (const part of parts) {
    if (part.text.length === 0) continue;
    if (prev) {
      const sep = separator(prev, part);
      chunks.push(sep);
      pos += sep.length;
    }
    chunks.push(part.text);
    segments.push({ ...part, start: pos, end: pos + part.text.length });
    pos += part.text.length;
    prev = part;
  }
  return { text: chunks.join(''), segments };
}

/** First segment whose end lies after `offset`. */
function segmentIndexAt(segments: Segment[], offset: number): number {
  let lo = 0;
  let hi = segments.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const seg = segments[mid];
    if (seg && seg.end <= offset) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Map a corpus range back to a unit. A match spanning several units is attributed to the first
 * unit, with `end` clamped to that unit's text.
 */
export function mapRange(corpus: Corpus, start: number, end: number): MappedRange | null {
  const seg = corpus.segments[segmentIndexAt(corpus.segments, start)];
  if (!seg) return null;
  const from = Math.max(start, seg.start);
  const to = Math.min(end, seg.end);
  const base: MappedRange = {
    unitIndex: seg.unitIndex,
    start: seg.unitStart + (from - seg.start),
    end: seg.unitStart + Math.max(to, from + 1) - seg.start,
    inCode: seg.inCode,
  };
  if (seg.fixed) {
    base.start = seg.fixed.start;
    base.end = seg.fixed.end;
  }
  if (seg.sourceFindingId) base.sourceFindingId = seg.sourceFindingId;
  return base;
}
