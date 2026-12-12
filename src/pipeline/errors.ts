import { InvocationError, InvocationErrorCode } from '@forge/events';
import { classifyError, orGone, retryDelaySeconds } from '../jira/client';
import { getIssueForScan } from '../jira/issues';
import { log } from '../lib/log';
import { loadState } from '../storage/state';
import { applyOutcome } from './applyOutcome';
import type { PipelineDeps } from './deps';
import type { ConfirmJob, RestoreJob, ScanAttachmentJob, ScanTextJob } from './jobs';

// Errors and retries (SPEC §7.8, NFR-4, FR-GATE-5).

export const MAX_RETRIES = 5;

export type FailureAction =
  | { kind: 'retry'; retryAfter: number; rateLimited: boolean }
  | { kind: 'drop' }
  | { kind: 'error'; reason: 'retries-exhausted' | 'forbidden' | 'invalid-adf' | 'failed' };

/** What to do after a job threw, given how many retries already happened. */
export function decideFailure(err: unknown, retryCount: number): FailureAction {
  const c = classifyError(err);
  if (c.kind === 'gone') return { kind: 'drop' };
  if (c.kind === 'retry') {
    if (retryCount >= MAX_RETRIES) return { kind: 'error', reason: 'retries-exhausted' };
    return {
      kind: 'retry',
      retryAfter: retryDelaySeconds(c.retryAfterHeader, retryCount),
      rateLimited: c.retryAfterHeader !== undefined,
    };
  }
  if (c.kind === 'forbidden') return { kind: 'error', reason: 'forbidden' };
  if (c.kind === 'invalid') return { kind: 'error', reason: 'invalid-adf' };
  return { kind: 'error', reason: 'failed' };
}

const LABELS: Record<ScanTextJob['sourceType'] | 'attachment', string> = {
  summary: 'Summary',
  description: 'Description',
  comment: 'Comment',
  customfield: 'Custom field',
  attachment: 'Attachment',
};

/** Mark the source `error` so gated automations stop (FR-GATE-5). Content is never touched. */
export async function markSourceError(
  deps: PipelineDeps,
  job: ScanTextJob | ScanAttachmentJob,
  reason: string,
): Promise<void> {
  const issue = await orGone(getIssueForScan(deps.request, job.issueId));
  if (!issue) return;
  const { sourceType, sourceId } =
    job.kind === 'scan-text'
      ? job
      : { sourceType: 'attachment' as const, sourceId: job.attachmentId };
  const sourceKey = `${sourceType}:${sourceId}`;
  const prev = (await loadState(deps.store, issue.id))?.sources[sourceKey];
  await applyOutcome(deps, {
    issue: { id: issue.id, key: issue.key, projectKey: issue.projectKey, labels: issue.labels },
    sourceType,
    sourceId,
    sourceKey,
    label: prev?.label ?? LABELS[sourceType],
    verdict: 'error',
    action: 'none',
    contentHash: prev?.contentHash ?? '',
    trust: prev?.author?.trust ?? 'untrusted',
    trigger: job.trigger,
    ...(job.enqueuedAt ? { receivedAt: job.enqueuedAt } : {}),
    durationMs: 0,
    reason,
  });
}

export type WorkerJob = ScanTextJob | ScanAttachmentJob | RestoreJob | ConfirmJob;

/**
 * Turn a failed job into a Forge retry, a silent drop, or an `error` outcome. Failed restore and
 * confirm jobs only log: the source's content and verdict are still valid.
 */
export async function handleFailure(
  deps: PipelineDeps,
  job: WorkerJob,
  err: unknown,
  retryCount: number,
): Promise<InvocationError | undefined> {
  const action = decideFailure(err, retryCount);
  const sourceKey =
    job.kind === 'scan-text'
      ? `${job.sourceType}:${job.sourceId}`
      : job.kind === 'scan-attachment'
        ? `attachment:${job.attachmentId}`
        : job.sourceKey;
  if (action.kind === 'retry') {
    log.warn('scan.retry', {
      issueId: job.issueId,
      sourceKey,
      attempt: retryCount,
      ms: action.retryAfter * 1000,
    });
    return new InvocationError({
      retryAfter: action.retryAfter,
      retryReason: action.rateLimited
        ? InvocationErrorCode.FUNCTION_UPSTREAM_RATE_LIMITED
        : InvocationErrorCode.FUNCTION_RETRY_REQUEST,
      retryData: { attempt: retryCount + 1 },
    });
  }
  if (action.kind === 'drop') {
    log.info('scan.dropped', { issueId: job.issueId, sourceKey, reason: 'gone' });
    return undefined;
  }
  log.error('scan.failed', {
    issueId: job.issueId,
    sourceKey,
    reason: action.reason,
    attempt: retryCount,
    kind: job.kind,
  });
  if (job.kind !== 'scan-text' && job.kind !== 'scan-attachment') return undefined;
  try {
    await markSourceError(deps, job, action.reason);
  } catch {
    log.error('scan.mark-error-failed', { issueId: job.issueId, sourceKey });
  }
  return undefined;
}
