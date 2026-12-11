import {
  ENGINE_VERSION,
  RULESET_VERSION,
  type Action,
  type AuthorTrust,
  type ScanResult,
  type SourceType,
  type Verdict,
} from '../engine/index';
import { saveFindings } from '../storage/findings';
import { writeOriginalRef } from '../storage/originals';
import { writeScanRecord } from '../storage/records';
import {
  emptyState,
  findingsDigest,
  loadState,
  saveState,
  withSource,
  type IssueState,
  type SourceState,
} from '../storage/state';
import type { FileExcerpt } from '../extractors/excerpt';
import type { PipelineDeps } from './deps';
import { applyGate } from './gate';
import type { ScanTextJob } from './jobs';

export interface IssueRef {
  id: string;
  key: string;
  projectKey: string;
  labels: string[];
}

export interface SourceOutcome {
  issue: IssueRef;
  sourceType: SourceType;
  sourceId: string;
  sourceKey: string;
  label: string;
  verdict: Verdict;
  action: Action;
  /** Absent when the source could not be scanned (error). */
  result?: ScanResult;
  contentHash: string;
  cleanedHash?: string;
  origKey?: string;
  trust: AuthorTrust;
  authorAccountId?: string;
  trigger: ScanTextJob['trigger'];
  /** When the job that produced this outcome was queued (first sight of the content). */
  receivedAt?: string;
  durationMs: number;
  reason?: string;
  /** Attachment details (filename, kind, pages, truncated) for the panel. */
  extra?: SourceState['extra'];
  /** Attachment parts for the X-ray, stored with the findings. */
  excerpt?: FileExcerpt;
}

function sourceState(o: SourceOutcome, prev: SourceState | undefined, now: string): SourceState {
  const r = o.result;
  const s: SourceState = {
    verdict: o.verdict,
    action: o.action,
    maxSeverity: r ? r.maxSeverity : (prev?.maxSeverity ?? null),
    tiers: r ? r.tiers : (prev?.tiers ?? []),
    ruleIds: r ? r.ruleIds : (prev?.ruleIds ?? []),
    findingCount: r ? r.findings.length : (prev?.findingCount ?? 0),
    contentHash: o.contentHash,
    label: o.label,
    lastScanAt: now,
  };
  if (r) s.findingsDigest = findingsDigest(r.findings);
  else if (prev?.findingsDigest) s.findingsDigest = prev.findingsDigest;
  if (o.cleanedHash) s.cleanedHash = o.cleanedHash;
  if (o.origKey) s.origKey = o.origKey;
  else if (!r && prev?.origKey) s.origKey = prev.origKey;
  if (o.authorAccountId) s.author = { accountId: o.authorAccountId, trust: o.trust };
  if (o.extra || o.reason) s.extra = { ...o.extra, ...(o.reason ? { skipped: o.reason } : {}) };
  const receivedAt = prev?.receivedAt ?? o.receivedAt;
  if (receivedAt) s.receivedAt = receivedAt;
  return s;
}

/**
 * SPEC §7.6: state, findings, scan record, original ref, then the gate (property, labels,
 * note). Content was already rewritten by the caller, so the gate never opens early.
 */
export async function applyOutcome(deps: PipelineDeps, o: SourceOutcome): Promise<IssueState> {
  const now = deps.clock();
  const state =
    (await loadState(deps.store, o.issue.id)) ??
    emptyState({ issueId: o.issue.id, issueKey: o.issue.key, projectKey: o.issue.projectKey }, now);
  const next = withSource(state, o.sourceKey, sourceState(o, state.sources[o.sourceKey], now), now);
  await saveState(deps.store, next);
  if (o.result)
    await saveFindings(deps.store, o.issue.id, o.sourceKey, o.result.findings, o.excerpt);
  await writeScanRecord(deps.store, {
    issueId: o.issue.id,
    issueKey: o.issue.key,
    projectKey: o.issue.projectKey,
    sourceType: o.sourceType,
    sourceId: o.sourceId,
    verdict: o.verdict,
    action: o.action,
    maxSeverity: o.result?.maxSeverity ?? 'none',
    tiers: o.result?.tiers ?? [],
    ruleIds: o.result?.ruleIds ?? [],
    findingCount: o.result?.findings.length ?? 0,
    authorTrust: o.trust,
    trigger: o.trigger,
    engineVersion: ENGINE_VERSION,
    rulesetVersion: RULESET_VERSION,
    durationMs: o.durationMs,
    createdAt: now,
  });
  if (o.origKey) {
    await writeOriginalRef(deps.store, {
      issueId: o.issue.id,
      sourceKey: o.sourceKey,
      kvsKey: o.origKey,
      storedAt: now,
    });
  }
  return applyGate(deps, next, o.issue.labels);
}

/** Gate consistency for skipped jobs (SPEC §7.6 step 9): open the gate from current state. */
export async function ensureGate(deps: PipelineDeps, issue: IssueRef): Promise<IssueState> {
  const now = deps.clock();
  const state =
    (await loadState(deps.store, issue.id)) ??
    emptyState({ issueId: issue.id, issueKey: issue.key, projectKey: issue.projectKey }, now);
  return applyGate(deps, state, issue.labels);
}

export interface SourcePatch {
  issue: IssueRef;
  sourceKey: string;
  sourceType: SourceType;
  sourceId: string;
  action: Action;
  trigger: ScanTextJob['trigger'];
  patch: Partial<SourceState>;
}

/**
 * Restore and confirm (SPEC §7.7): change an existing source's state without a new scan, record
 * the action, then refresh the gate. Undefined when the source has no state.
 */
export async function applySourcePatch(
  deps: PipelineDeps,
  p: SourcePatch,
): Promise<IssueState | undefined> {
  const now = deps.clock();
  const state = await loadState(deps.store, p.issue.id);
  const prev = state?.sources[p.sourceKey];
  if (!state || !prev) return undefined;
  const source: SourceState = { ...prev, ...p.patch, action: p.action };
  const next = withSource(state, p.sourceKey, source, now);
  await saveState(deps.store, next);
  await writeScanRecord(deps.store, {
    issueId: p.issue.id,
    issueKey: p.issue.key,
    projectKey: p.issue.projectKey,
    sourceType: p.sourceType,
    sourceId: p.sourceId,
    verdict: source.verdict,
    action: p.action,
    maxSeverity: source.maxSeverity ?? 'none',
    tiers: source.tiers,
    ruleIds: source.ruleIds,
    findingCount: source.findingCount,
    authorTrust: source.author?.trust ?? 'untrusted',
    trigger: p.trigger,
    engineVersion: ENGINE_VERSION,
    rulesetVersion: RULESET_VERSION,
    durationMs: 0,
    createdAt: now,
  });
  return applyGate(deps, next, p.issue.labels);
}
