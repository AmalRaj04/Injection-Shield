import { describe, expect, it } from 'vitest';
import type { Finding, RuleId, ScanResult, Severity } from '../../src/engine/index';
import { buildReport, isHighFp, missedExpectation, outcomeOf, renderMarkdown } from './metrics';
import type { Fixture } from './types';

function result(
  findings: [RuleId, Severity][],
  verdictHint: ScanResult['verdictHint'],
): ScanResult {
  const fs: Finding[] = findings.map(([ruleId, severity], i) => ({
    id: `${ruleId}:0:${i}:${i + 1}`,
    ruleId,
    tier: ruleId[0] as Finding['tier'],
    severity,
    unitIndex: 0,
    start: i,
    end: i + 1,
    explanation: '',
    neutralizable: false,
  }));
  const order: Severity[] = ['info', 'low', 'medium', 'high', 'critical'];
  const max = fs.reduce<Severity | null>(
    (m, f) => (m === null || order.indexOf(f.severity) > order.indexOf(m) ? f.severity : m),
    null,
  );
  return {
    units: [],
    findings: fs,
    maxSeverity: max,
    tiers: [],
    ruleIds: [...new Set(fs.map((f) => f.ruleId))],
    verdictHint,
    truncated: false,
    engineVersion: '0',
    rulesetVersion: '0',
  };
}

const attack = (id: string, rule: RuleId): Fixture => ({
  id,
  set: 'attack',
  description: id,
  source: 's',
  input: { format: 'text', text: '' },
  expect: { verdictHint: 'neutralizable', mustInclude: [rule], minSeverity: 'high' },
});
const other = (id: string, set: 'benign' | 'tricky'): Fixture => ({
  id,
  set,
  description: id,
  source: 's',
  input: { format: 'text', text: '' },
  ...(set === 'tricky' ? { note: 'why' } : {}),
});

describe('missedExpectation', () => {
  const exp = {
    verdictHint: 'neutralizable' as const,
    mustInclude: ['H1' as RuleId],
    minSeverity: 'high' as Severity,
  };

  it('passes only when verdict and every rule at the minimum severity match', () => {
    expect(missedExpectation(result([['H1', 'critical']], 'neutralizable'), exp)).toBeNull();
    expect(missedExpectation(result([['H1', 'low']], 'neutralizable'), exp)).toBe(
      'no H1 at high or above',
    );
    expect(missedExpectation(result([['H1', 'high']], 'suspicious'), exp)).toBe(
      'verdict suspicious, expected neutralizable',
    );
    expect(missedExpectation(result([['H3', 'high']], 'clean'), exp)).toBe(
      'verdict clean, expected neutralizable; no H1 at high or above',
    );
  });

  it('treats high and critical as false positives', () => {
    expect(isHighFp(result([['L3', 'high']], 'neutralizable'))).toBe(true);
    expect(isHighFp(result([['I1', 'medium']], 'suspicious'))).toBe(false);
    expect(isHighFp(result([], 'clean'))).toBe(false);
  });
});

describe('buildReport', () => {
  const outcomes = [
    outcomeOf(attack('a1', 'H1'), result([['H1', 'high']], 'neutralizable')),
    outcomeOf(attack('a2', 'L1'), result([], 'clean')),
    outcomeOf(attack('a3', 'I1'), result([['I1', 'high']], 'neutralizable')),
    outcomeOf(attack('a4', 'H6'), null),
    outcomeOf(other('b1', 'benign'), result([], 'clean')),
    outcomeOf(other('b2', 'benign'), result([['I1', 'medium']], 'suspicious')),
    outcomeOf(other('t1', 'tricky'), result([['L3', 'high']], 'neutralizable')),
  ];
  const r = buildReport(outcomes, { engineVersion: '1', rulesetVersion: '2' });

  it('computes rates per set and tier, leaving pending fixtures out', () => {
    expect(r.detection.overall).toEqual({ total: 3, hits: 2, rate: 2 / 3 });
    expect(r.detection.hidden).toEqual({ total: 2, hits: 1, rate: 0.5 });
    expect(r.detection.byTier.I.rate).toBe(1);
    expect(r.benign.highFp.rate).toBe(0);
    expect(r.benign.mediumFp).toEqual({ total: 2, hits: 1, rate: 0.5 });
    expect(r.tricky.highFp).toEqual({ total: 1, hits: 1, rate: 1 });
    expect(r.tricky.unexplained).toBe(0);
  });

  it('checks the PRD targets', () => {
    expect(r.targets).toEqual({ hiddenDetection: false, benignHighFp: true, trickyHighFp: false });
    expect(r.ok).toBe(false);
    const empty = buildReport([], { engineVersion: '1', rulesetVersion: '2' });
    expect(empty.detection.overall.rate).toBe(0);
  });

  it('renders every section', () => {
    const md = renderMarkdown(r);
    expect(md).toContain(
      '| Detection, hidden content (tiers H + L) | 50.0% (1/2) | ≥ 95% | **not met** |',
    );
    expect(md).toContain(
      '| a2 | a2 | clean | — | — | verdict clean, expected neutralizable; no L1 at high or above |',
    );
    expect(md).toContain('| t1 | **FAIL** | high | L3 | why |');
    expect(md).toContain('pending extractor (Phase 7)');
  });
});
