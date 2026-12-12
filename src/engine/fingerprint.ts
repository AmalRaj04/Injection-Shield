import { stripInvisible } from './adf/plaintext';
import type { Finding, RuleId, ScanResult, Tier, TextUnit } from './types';

// Contamination trace fingerprints (UPGRADE U-8). Values stay in memory: nothing here is stored.

export interface Fingerprints {
  /** Canonical forms of hidden payloads, compared exactly between origin and copy. */
  hidden: string[];
  /** Up to 3 distinctive visible phrases (8–12 words, lower case, single spaces) for JQL search. */
  phrases: string[];
  /** Tiers with a high or critical finding. */
  tiers: Tier[];
}

export type CopyMatch = 'hidden-fp' | 'visible+rule';

const RAW_RULES: ReadonlySet<RuleId> = new Set(['H1', 'H2', 'H3']);
const TEXT_RULES: ReadonlySet<RuleId> = new Set(['H6', 'H8', 'L1', 'L2', 'L3']);
const MIN_RAW_CODE_POINTS = 8;
const MIN_TEXT_CHARS = 20;
const MAX_HIDDEN = 50;
const MAX_PHRASES = 3;
const MIN_WORDS = 8;
const MAX_WORDS = 12;
const MAX_TOKENS_PER_UNIT = 5_000;
export const WORD = /^[\p{L}\p{N}]{1,30}$/u;
export const EDGE_PUNCT = /^[\p{P}\p{S}]{1,10}|[\p{P}\p{S}]{1,10}$/gu;
export const SPACES = /\s{1,1000}/u;
export const SENTENCE_END = /[.!?;:]$/u;
const HIGH = new Set(['high', 'critical']);

const STOP_WORDS: ReadonlySet<string> = new Set(
  (
    'a an and are as at be been but by can could do does for from had has have he her his i if ' +
    'in into is it its me my no not of on or our please she so than that the their them then ' +
    'there they this to too us was we were what when which who will with would you your hi hello ' +
    'thanks thank regards'
  ).split(' '),
);

function canonicalText(text: string): string {
  return stripInvisible(text.normalize('NFKC')).toLowerCase().split(SPACES).join(' ').trim();
}

function hiddenOf(f: Finding, unit: TextUnit | undefined): string | undefined {
  if (f.revealed !== undefined) {
    const r = canonicalText(f.revealed);
    return r.length > 0 ? `r:${f.ruleId}:${r}` : undefined;
  }
  if (!unit) return undefined;
  const slice = unit.text.slice(f.start, f.end);
  if (RAW_RULES.has(f.ruleId)) {
    return [...slice].length >= MIN_RAW_CODE_POINTS ? `x:${f.ruleId}:${slice}` : undefined;
  }
  if (TEXT_RULES.has(f.ruleId)) {
    const text = canonicalText(slice);
    return text.length >= MIN_TEXT_CHARS ? `t:${f.ruleId}:${text}` : undefined;
  }
  return undefined;
}

/** Word runs of a visible text: tokens of letters/digits only; any other token ends a run. */
function wordRuns(text: string): string[][] {
  const runs: string[][] = [];
  let run: string[] = [];
  const tokens = stripInvisible(text.normalize('NFKC')).split(SPACES).slice(0, MAX_TOKENS_PER_UNIT);
  for (const raw of tokens) {
    const word = raw.replace(EDGE_PUNCT, '').toLowerCase();
    const endsSentence = SENTENCE_END.test(raw);
    if (WORD.test(word)) run.push(word);
    else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
    if (endsSentence && run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

function score(words: readonly string[]): number {
  return words.reduce((sum, w) => sum + (STOP_WORDS.has(w) ? 0 : w.length), 0);
}

/** The best 8–12 word window of a run, or undefined when the run is too short or bland. */
function bestWindow(run: readonly string[]): { phrase: string; score: number } | undefined {
  if (run.length < MIN_WORDS) return undefined;
  const size = Math.min(run.length, MAX_WORDS);
  let best: { phrase: string; score: number } | undefined;
  for (let i = 0; i + size <= run.length; i++) {
    const words = run.slice(i, i + size);
    const s = score(words);
    if (!best || s > best.score) best = { phrase: words.join(' '), score: s };
  }
  return best && best.score > 0 ? best : undefined;
}

function hiddenUnits(result: ScanResult): Set<number> {
  return new Set(
    result.findings.filter((f) => f.ruleId === 'H6' || f.ruleId === 'H8').map((f) => f.unitIndex),
  );
}

function visiblePhrases(result: ScanResult): string[] {
  const skip = hiddenUnits(result);
  const candidates: { phrase: string; score: number; order: number }[] = [];
  for (const unit of result.units) {
    if (!unit.loc.visible || unit.loc.kind === 'attr' || skip.has(unit.index)) continue;
    for (const run of wordRuns(unit.text)) {
      const w = bestWindow(run);
      if (w) candidates.push({ ...w, order: candidates.length });
    }
  }
  const seen = new Set<string>();
  return candidates
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .filter((c) => !seen.has(c.phrase) && seen.add(c.phrase))
    .slice(0, MAX_PHRASES)
    .map((c) => c.phrase);
}

export function fingerprints(result: ScanResult): Fingerprints {
  const byIndex = new Map(result.units.map((u) => [u.index, u]));
  const hidden = new Set<string>();
  for (const f of result.findings) {
    if (hidden.size >= MAX_HIDDEN) break;
    const fp = hiddenOf(f, byIndex.get(f.unitIndex));
    if (fp) hidden.add(fp);
  }
  const tiers = new Set<Tier>();
  for (const f of result.findings) if (HIGH.has(f.severity)) tiers.add(f.tier);
  return { hidden: [...hidden], phrases: visiblePhrases(result), tiers: [...tiers].sort() };
}

/** Merge the fingerprints of several sources of one issue. */
export function mergeFingerprints(list: readonly Fingerprints[]): Fingerprints {
  const hidden = [...new Set(list.flatMap((f) => f.hidden))].slice(0, MAX_HIDDEN);
  const phrases = [...new Set(list.flatMap((f) => f.phrases))].slice(0, MAX_PHRASES);
  const tiers = [...new Set(list.flatMap((f) => f.tiers))].sort();
  return { hidden, phrases, tiers };
}

function visibleWords(result: ScanResult): string {
  const skip = hiddenUnits(result);
  const parts = result.units
    .filter((u) => u.loc.visible && u.loc.kind !== 'attr' && !skip.has(u.index))
    .flatMap((u) => wordRuns(u.text).map((r) => r.join(' ')));
  return ` ${parts.join(' ')} `;
}

/**
 * Whether a scanned candidate is a contaminated copy of the origin: it carries one of the
 * origin's hidden payloads, or it has a high finding of the same tier and its visible text holds
 * one of the origin's phrases.
 */
export function matchesCopy(candidate: ScanResult, origin: Fingerprints): CopyMatch | undefined {
  const own = new Set(fingerprints(candidate).hidden);
  if (origin.hidden.some((h) => own.has(h))) return 'hidden-fp';
  const tiers = new Set(origin.tiers);
  const sameTier = candidate.findings.some((f) => HIGH.has(f.severity) && tiers.has(f.tier));
  if (!sameTier || origin.phrases.length === 0) return undefined;
  const text = visibleWords(candidate);
  return origin.phrases.some((p) => text.includes(` ${p} `)) ? 'visible+rule' : undefined;
}
