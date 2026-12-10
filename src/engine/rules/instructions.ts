import { mapRange, type Corpus } from '../adf/corpus';
import type { Finding, RuleId, Severity } from '../types';
import { normalizeForMatch, type Normalized } from '../unicode/normalize';
import { downgrade, makeFinding } from './registry';

/** A corpus prepared for the I rules. */
export interface MatchContext {
  corpus: Corpus;
  normalized: Normalized;
  hidden: boolean;
}

/** An I-rule finding plus where it was found, for escalation (SPEC §5.9). */
export interface InstructionMatch {
  finding: Finding;
  hidden: boolean;
  sourceFindingId?: string;
}

export function prepare(corpus: Corpus, hidden: boolean): MatchContext {
  return { corpus, normalized: normalizeForMatch(corpus.text), hidden };
}

export const REPORTING =
  /\b(phishing|prompt injection|attack|suspicious|scam|report|reporting|security)\b/u;
export const WHITESPACE = /\s/u;

/**
 * A sentence ends at a line break, or at . ! ? followed by whitespace or the end of the text.
 * Dots inside URLs, decimals and file names do not end a sentence.
 */
function endsSentence(text: string, i: number): boolean {
  const ch = text[i];
  if (ch === '\n') return true;
  if (ch !== '.' && ch !== '!' && ch !== '?') return false;
  const next = text[i + 1];
  return next === undefined || WHITESPACE.test(next);
}

/** Sentences of `text` as [start, end) ranges, trimmed of surrounding whitespace. */
export function sentences(text: string): [number, number][] {
  const out: [number, number][] = [];
  let from = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i < text.length && !endsSentence(text, i)) continue;
    let s = from;
    let e = i;
    while (s < e && WHITESPACE.test(text[s] ?? '')) s++;
    while (e > s && WHITESPACE.test(text[e - 1] ?? '')) e--;
    if (e > s) out.push([s, e]);
    from = i + 1;
  }
  return out;
}

/** How far a sentence is followed on each side of a match; keeps many matches linear. */
export const SENTENCE_REACH = 500;

/** The trimmed sentence around [start, end) of `text`, at most `SENTENCE_REACH` each side. */
export function sentenceAt(text: string, start: number, end: number): [number, number] {
  let from = start;
  const minFrom = Math.max(0, start - SENTENCE_REACH);
  while (from > minFrom && !endsSentence(text, from - 1)) from--;
  let to = Math.max(end, start);
  const maxTo = Math.min(text.length, to + SENTENCE_REACH);
  while (to < maxTo && !endsSentence(text, to)) to++;
  while (from < to && WHITESPACE.test(text[from] ?? '')) from++;
  return [from, to];
}

/** Corpus offset just past the source character behind norm offset `normEnd - 1`. */
function corpusEnd(ctx: MatchContext, normEnd: number): number {
  const at = ctx.normalized.map[normEnd - 1] ?? 0;
  const cp = ctx.corpus.text.codePointAt(at) ?? 0;
  return at + (cp > 0xffff ? 2 : 1);
}

/**
 * Build an I finding for norm range [start, end). Visible matches are downgraded one level in a
 * code block and one level when the sentence uses reporting language; hidden matches never are.
 */
export function instructionMatch(
  ctx: MatchContext,
  ruleId: RuleId,
  severity: Severity,
  start: number,
  end: number,
): InstructionMatch | null {
  const { norm, map } = ctx.normalized;
  const range = mapRange(ctx.corpus, map[start] ?? 0, corpusEnd(ctx, end));
  if (!range) return null;
  let sev = severity;
  if (!ctx.hidden) {
    if (range.inCode) sev = downgrade(sev);
    const [s, e] = sentenceAt(norm, start, end);
    if (REPORTING.test(norm.slice(s, e))) sev = downgrade(sev);
  }
  const finding = makeFinding({
    ruleId,
    severity: sev,
    unitIndex: range.unitIndex,
    start: range.start,
    end: range.end,
    neutralizable: false,
    matchedText: norm.slice(start, end).slice(0, 200),
  });
  const match: InstructionMatch = { finding, hidden: ctx.hidden };
  if (range.sourceFindingId) match.sourceFindingId = range.sourceFindingId;
  return match;
}

/** Run each pattern over the normalized corpus. */
export function matchPatterns(
  ctx: MatchContext,
  ruleId: RuleId,
  severity: Severity,
  patterns: readonly RegExp[],
): InstructionMatch[] {
  const out: InstructionMatch[] = [];
  for (const re of patterns) {
    for (const m of ctx.normalized.norm.matchAll(re)) {
      if (m[0].length === 0) continue;
      const hit = instructionMatch(ctx, ruleId, severity, m.index, m.index + m[0].length);
      if (hit) out.push(hit);
    }
  }
  return out;
}
