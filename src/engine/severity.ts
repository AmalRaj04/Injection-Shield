import type { InstructionMatch } from './rules/instructions';
import { rank } from './rules/registry';
import type { Finding, RuleId, ScanResult, Severity, Tier } from './types';

const ACTIONABLE: ReadonlySet<RuleId> = new Set(['I1', 'I2', 'I3']);
const DECODED_NOTE = ' Decoded text contains instructions aimed at AI.';
const HIDDEN_NOTE = ' The hidden text contains instructions aimed at AI.';

function overlaps(a: Finding, b: Finding): boolean {
  return a.unitIndex === b.unitIndex && a.start < b.end && b.start < a.end;
}

/** Hidden I1–I3 matches that should escalate (SPEC §5.9 rule 1). */
export function hiddenInstructions(matches: readonly InstructionMatch[]): InstructionMatch[] {
  return matches.filter((m) => m.hidden && ACTIONABLE.has(m.finding.ruleId));
}

/**
 * SPEC §5.9: a hidden I1–I3 match becomes critical, and so does the H finding it came from (the
 * H7 source, or an H/H8 finding overlapping it in the same unit). Mutates the findings.
 */
export function escalate(findings: Finding[], matches: readonly InstructionMatch[]): void {
  for (const m of hiddenInstructions(matches)) {
    m.finding.severity = 'critical';
    for (const f of findings) {
      if (f.tier !== 'H') continue;
      const source = m.sourceFindingId === f.id;
      if (!source && (m.sourceFindingId !== undefined || !overlaps(f, m.finding))) continue;
      if (f.severity !== 'critical') {
        f.severity = 'critical';
        f.explanation += source ? DECODED_NOTE : HIDDEN_NOTE;
      }
    }
  }
}

/** Keep one finding per id, the most severe. */
export function dedupe(findings: readonly Finding[]): Finding[] {
  const byId = new Map<string, Finding>();
  for (const f of findings) {
    const prev = byId.get(f.id);
    if (!prev || rank(f.severity) > rank(prev.severity)) byId.set(f.id, f);
  }
  return [...byId.values()].sort(
    (a, b) =>
      a.unitIndex - b.unitIndex ||
      a.start - b.start ||
      a.end - b.end ||
      a.ruleId.localeCompare(b.ruleId),
  );
}

export function verdictHint(findings: readonly Finding[]): ScanResult['verdictHint'] {
  const serious = (f: Finding): boolean => rank(f.severity) >= rank('high');
  if (findings.some((f) => f.neutralizable && serious(f))) return 'neutralizable';
  if (findings.some((f) => rank(f.severity) >= rank('medium'))) return 'suspicious';
  return 'clean';
}

export function summarize(
  findings: readonly Finding[],
): Pick<ScanResult, 'maxSeverity' | 'tiers' | 'ruleIds' | 'verdictHint'> {
  let maxSeverity: Severity | null = null;
  for (const f of findings) {
    if (maxSeverity === null || rank(f.severity) > rank(maxSeverity)) maxSeverity = f.severity;
  }
  const tiers = [...new Set(findings.map((f) => f.tier))].sort() as Tier[];
  const ruleIds = [...new Set(findings.map((f) => f.ruleId))].sort() as RuleId[];
  return { maxSeverity, tiers, ruleIds, verdictHint: verdictHint(findings) };
}
