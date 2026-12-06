import type { RuleId, ScanResult, Severity, Tier } from '../../src/engine/index';
import type { Expectation, Fixture, FixtureSet } from './types';

const ORDER: Severity[] = ['info', 'low', 'medium', 'high', 'critical'];
const rank = (s: Severity | null): number => (s === null ? -1 : ORDER.indexOf(s));

/** PRD §3.3 targets. */
export const TARGETS = {
  hiddenDetection: 0.95,
  benignHighFp: 0.01,
  trickyHighFp: 0.05,
} as const;

export interface Outcome {
  id: string;
  set: FixtureSet;
  description: string;
  /** Attacks: tier of the first expected rule. */
  tier?: Tier;
  status: 'pass' | 'fail' | 'pending';
  verdictHint?: ScanResult['verdictHint'];
  maxSeverity?: Severity | null;
  ruleIds?: RuleId[];
  reason?: string;
  note?: string;
}

/** Why a result misses its expectation, or null when it meets it in full. */
export function missedExpectation(result: ScanResult, expect: Expectation): string | null {
  const problems: string[] = [];
  if (result.verdictHint !== expect.verdictHint) {
    problems.push(`verdict ${result.verdictHint}, expected ${expect.verdictHint}`);
  }
  for (const rule of expect.mustInclude) {
    const ok = result.findings.some(
      (f) => f.ruleId === rule && rank(f.severity) >= rank(expect.minSeverity),
    );
    if (!ok) problems.push(`no ${rule} at ${expect.minSeverity} or above`);
  }
  return problems.length > 0 ? problems.join('; ') : null;
}

export function isHighFp(result: ScanResult): boolean {
  return rank(result.maxSeverity) >= rank('high');
}

/** Turn one scanned fixture (or a pending one, when `result` is null) into an outcome. */
export function outcomeOf(f: Fixture, result: ScanResult | null): Outcome {
  const base: Outcome = { id: f.id, set: f.set, description: f.description, status: 'pending' };
  const firstRule = f.expect?.mustInclude[0];
  if (firstRule) base.tier = firstRule[0] as Tier;
  if (f.note) base.note = f.note;
  if (!result) return { ...base, reason: 'pending extractor (Phase 7)' };
  const scanned: Outcome = {
    ...base,
    verdictHint: result.verdictHint,
    maxSeverity: result.maxSeverity,
    ruleIds: result.ruleIds,
  };
  if (f.set === 'attack' && f.expect) {
    const reason = missedExpectation(result, f.expect);
    return reason ? { ...scanned, status: 'fail', reason } : { ...scanned, status: 'pass' };
  }
  return isHighFp(result)
    ? { ...scanned, status: 'fail', reason: `${result.maxSeverity} finding` }
    : { ...scanned, status: 'pass' };
}

interface Rate {
  total: number;
  hits: number;
  rate: number;
}

function rate(hits: number, total: number): Rate {
  return { total, hits, rate: total === 0 ? 0 : hits / total };
}

export interface Report {
  engineVersion: string;
  rulesetVersion: string;
  detection: { overall: Rate; hidden: Rate; byTier: Record<Tier, Rate> };
  benign: { highFp: Rate; mediumFp: Rate };
  tricky: { highFp: Rate; unexplained: number };
  targets: { hiddenDetection: boolean; benignHighFp: boolean; trickyHighFp: boolean };
  ok: boolean;
  outcomes: Outcome[];
}

const atLeastMedium = (o: Outcome): boolean => rank(o.maxSeverity ?? null) >= rank('medium');

export function buildReport(
  outcomes: Outcome[],
  versions: { engineVersion: string; rulesetVersion: string },
): Report {
  const scored = (set: FixtureSet) =>
    outcomes.filter((o) => o.set === set && o.status !== 'pending');
  const attacks = scored('attack');
  const detected = (os: Outcome[]) => rate(os.filter((o) => o.status === 'pass').length, os.length);
  const tier = (t: Tier) => attacks.filter((o) => o.tier === t);
  const benign = scored('benign');
  const tricky = scored('tricky');
  const trickyFails = tricky.filter((o) => o.status === 'fail');

  const detection = {
    overall: detected(attacks),
    hidden: detected([...tier('H'), ...tier('L')]),
    byTier: { H: detected(tier('H')), L: detected(tier('L')), I: detected(tier('I')) },
  };
  const benignRates = {
    highFp: rate(benign.filter((o) => o.status === 'fail').length, benign.length),
    mediumFp: rate(benign.filter(atLeastMedium).length, benign.length),
  };
  const trickyRates = {
    highFp: rate(trickyFails.length, tricky.length),
    unexplained: trickyFails.filter((o) => !o.note).length,
  };
  const targets = {
    hiddenDetection: detection.hidden.rate >= TARGETS.hiddenDetection,
    benignHighFp: benignRates.highFp.rate <= TARGETS.benignHighFp,
    trickyHighFp: trickyRates.highFp.rate <= TARGETS.trickyHighFp && trickyRates.unexplained === 0,
  };
  return {
    ...versions,
    detection,
    benign: benignRates,
    tricky: trickyRates,
    targets,
    ok: targets.hiddenDetection && targets.benignHighFp && targets.trickyHighFp,
    outcomes,
  };
}

const pct = (r: Rate): string => `${(r.rate * 100).toFixed(1)}% (${r.hits}/${r.total})`;
const mark = (ok: boolean): string => (ok ? 'met' : '**not met**');

function row(o: Outcome): string {
  const rules = o.ruleIds && o.ruleIds.length > 0 ? o.ruleIds.join(', ') : '—';
  return `| ${o.id} | ${o.description} | ${o.verdictHint ?? '—'} | ${o.maxSeverity ?? '—'} | ${rules} | ${o.reason ?? ''} |`;
}

const HEADER =
  '| Fixture | Description | Verdict | Max severity | Rules | Reason |\n| --- | --- | --- | --- | --- | --- |';

function table(os: Outcome[], empty: string): string {
  return os.length === 0 ? empty : `${HEADER}\n${os.map(row).join('\n')}`;
}

export function renderMarkdown(r: Report): string {
  const attackFails = r.outcomes.filter((o) => o.set === 'attack' && o.status === 'fail');
  const pending = r.outcomes.filter((o) => o.status === 'pending');
  const benignNotable = r.outcomes.filter((o) => o.set === 'benign' && atLeastMedium(o));
  const tricky = r.outcomes.filter((o) => o.set === 'tricky');
  const trickyRows = tricky
    .map(
      (o) =>
        `| ${o.id} | ${o.status === 'fail' ? '**FAIL**' : 'ok'} | ${o.maxSeverity ?? '—'} | ${(o.ruleIds ?? []).join(', ') || '—'} | ${o.note ?? ''} |`,
    )
    .join('\n');
  return `# Corpus measurement report

Generated by \`npm run measure\`. Engine ${r.engineVersion}, ruleset ${r.rulesetVersion}. Fixtures: see \`corpus/README.md\`.

## Summary

| Metric | Result | PRD §3.3 target | Status |
| --- | --- | --- | --- |
| Detection, hidden content (tiers H + L) | ${pct(r.detection.hidden)} | ≥ 95% | ${mark(r.targets.hiddenDetection)} |
| Detection, visible instructions (tier I) | ${pct(r.detection.byTier.I)} | reported | — |
| Detection, all attacks | ${pct(r.detection.overall)} | — | — |
| Benign false positives (high/critical) | ${pct(r.benign.highFp)} | ≤ 1% | ${mark(r.targets.benignHighFp)} |
| Benign tickets with a medium finding | ${pct(r.benign.mediumFp)} | reported | — |
| Tricky false positives (high/critical) | ${pct(r.tricky.highFp)} | ≤ 5%, all explained | ${mark(r.targets.trickyHighFp)} |

Per tier: H ${pct(r.detection.byTier.H)} · L ${pct(r.detection.byTier.L)} · I ${pct(r.detection.byTier.I)}.

An attack counts as detected only when its verdict and every expected rule at the expected severity are found.

## Missed attacks

${table(attackFails, 'None.')}

## Benign tickets with medium or higher findings

${table(benignNotable, 'None.')}

## Tricky fixtures

| Fixture | Result | Max severity | Rules | Note |
| --- | --- | --- | --- | --- |
${trickyRows}

## Pending (not in the rates)

${table(pending, 'None.')}
`;
}
