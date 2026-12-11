import type { ExtractedFile, Finding, HiddenSpan } from '../engine/index';

/** What the panel keeps of a scanned file: parts around the findings, never the whole file. */
export interface FileExcerpt {
  kind: ExtractedFile['kind'];
  text: string;
  hiddenSpans: HiddenSpan[];
  pages?: number;
  /** True when the excerpt leaves parts of the file out. */
  partial: boolean;
}

export const EXCERPT_REGIONS = 5;
export const EXCERPT_SPAN_CHARS = 300;
const BEFORE = 150;
const AFTER = 60;
const HEAD_CHARS = 600;
const GAP = '\n…\n';

interface Region {
  start: number;
  end: number;
}

/** Ends that never split a surrogate pair. */
function safe(text: string, i: number): number {
  const c = text.charCodeAt(i - 1);
  return i > 0 && i < text.length && c >= 0xd800 && c <= 0xdbff ? i + 1 : i;
}

/**
 * U-3 for attachments: up to 5 regions of the extracted text around hidden spans and findings;
 * a region shows at most 300 characters of each hidden part. Pure and bounded; the panel rebuilds its X-ray
 * from this without downloading or parsing the file again.
 */
export function fileExcerpt(file: ExtractedFile, findings: readonly Finding[]): FileExcerpt {
  const targets: Region[] = [
    ...file.hiddenSpans,
    ...findings.filter((f) => f.ruleId !== 'H6').map((f) => ({ start: f.start, end: f.end })),
  ]
    .map((r) => ({ start: r.start, end: Math.min(r.end, r.start + EXCERPT_SPAN_CHARS) }))
    .sort((a, b) => a.start - b.start);
  const regions: Region[] = [];
  for (const t of targets) {
    const r = {
      start: Math.max(0, t.start - BEFORE),
      end: Math.min(file.text.length, t.end + AFTER),
    };
    const last = regions.at(-1);
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else if (regions.length < EXCERPT_REGIONS) regions.push(r);
  }
  if (regions.length === 0) regions.push({ start: 0, end: Math.min(file.text.length, HEAD_CHARS) });

  let text = '';
  const hiddenSpans: HiddenSpan[] = [];
  for (const [i, r] of regions.entries()) {
    if (i > 0 || r.start > 0) text += GAP;
    const start = safe(file.text, r.start);
    const end = safe(file.text, r.end);
    const offset = text.length - start;
    for (const s of file.hiddenSpans) {
      const a = Math.max(s.start, start);
      const b = Math.min(s.end, end);
      if (b > a) hiddenSpans.push({ ...s, start: a + offset, end: b + offset });
    }
    text += file.text.slice(start, end);
  }
  const lastEnd = regions.at(-1)?.end ?? 0;
  if (lastEnd < file.text.length) text += GAP;
  const out: FileExcerpt = {
    kind: file.kind,
    text,
    hiddenSpans,
    partial: text.length < file.text.length || file.truncated,
  };
  if (file.pages !== undefined) out.pages = file.pages;
  return out;
}
