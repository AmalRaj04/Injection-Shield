import type {
  Action,
  AuthorTrust,
  Finding,
  RuleId,
  Severity,
  Tier,
  Verdict,
} from '../engine/index';
import { keys } from './keys';
import type { Store } from './store';

/** SPEC §8.2, plus `findingsDigest` from §7.6 for the panel. */
export interface SourceState {
  verdict: Verdict;
  action: Action;
  maxSeverity: Severity | null;
  tiers: Tier[];
  ruleIds: RuleId[];
  findingCount: number;
  contentHash: string;
  cleanedHash?: string;
  restoredHash?: string;
  origKey?: string;
  confirmedBy?: string;
  confirmedAt?: string;
  restoreConflict?: boolean;
  /** 'Description', 'Comment by <displayName>', 'Attachment report.pdf'. Stored, never logged. */
  label: string;
  author?: { accountId: string; trust: AuthorTrust };
  extra?: {
    filename?: string;
    kind?: string;
    truncated?: boolean;
    pages?: number;
    skipped?: string;
  };
  findingsDigest?: Finding[];
  /** When the first job for this source was queued (panel timeline, U-3). */
  receivedAt?: string;
  lastScanAt: string;
}

export interface IssueState {
  issueId: string;
  issueKey: string;
  projectKey: string;
  issueVerdict: Verdict;
  sources: Record<string, SourceState>;
  firstScannedAt?: string;
  /** Hash of the last gate (property, labels, note) written to Jira; skips identical rewrites. */
  gateHash?: string;
  /** Last value written to the Shield status field (U-4); rewritten when the verdict differs. */
  shieldStatus?: 'Clean' | 'Cleaned' | 'Flagged' | 'Restored' | 'Error';
  updatedAt: string;
}

/**
 * Only the gate was written: every change so far came from a trusted author and was skipped
 * (SPEC §7.4). Real scans always add a source before the gate is written.
 */
export function onlySkipped(state: IssueState): boolean {
  return (
    state.issueVerdict === 'pending' &&
    Object.keys(state.sources).length === 0 &&
    state.gateHash !== undefined
  );
}

/** Display order for the issue verdict (SPEC §7.6): worst first. */
const VERDICT_ORDER: readonly Verdict[] = [
  'error',
  'cleaned',
  'flagged',
  'restored',
  'clean',
  'pending',
];

export function rollUpVerdict(sources: Record<string, SourceState>): Verdict {
  let best: Verdict = 'pending';
  for (const s of Object.values(sources)) {
    if (VERDICT_ORDER.indexOf(s.verdict) < VERDICT_ORDER.indexOf(best)) best = s.verdict;
  }
  return best;
}

export function emptyState(
  issue: { issueId: string; issueKey: string; projectKey: string },
  now: string,
): IssueState {
  return { ...issue, issueVerdict: 'pending', sources: {}, updatedAt: now };
}

export function loadState(store: Store, issueId: string): Promise<IssueState | undefined> {
  return store.get<IssueState>(keys.state(issueId));
}

const DIGEST_MAX = 50;
const DIGEST_REVEALED_MAX = 500;

/** At most 50 findings with `revealed` cut to 500 characters, for the panel. */
export function findingsDigest(findings: readonly Finding[]): Finding[] {
  return findings
    .slice(0, DIGEST_MAX)
    .map((f) =>
      f.revealed !== undefined && f.revealed.length > DIGEST_REVEALED_MAX
        ? { ...f, revealed: `${Array.from(f.revealed).slice(0, DIGEST_REVEALED_MAX).join('')}…` }
        : f,
    );
}

/** A copy of `state` with one source replaced and the issue verdict recomputed. */
export function withSource(
  state: IssueState,
  sourceKey: string,
  source: SourceState,
  now: string,
): IssueState {
  const sources = { ...state.sources, [sourceKey]: source };
  return {
    ...state,
    sources,
    issueVerdict: rollUpVerdict(sources),
    firstScannedAt: state.firstScannedAt ?? now,
    updatedAt: now,
  };
}

export async function saveState(store: Store, state: IssueState): Promise<void> {
  await store.set(keys.state(state.issueId), state);
}
