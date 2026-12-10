import type { AdfDoc } from '../engine/index';
import { orGone } from '../jira/client';
import { getIssueForScan } from '../jira/issues';
import { contentHash } from '../lib/hash';
import { writeAuditEvent } from '../storage/audit';
import { loadOriginal } from '../storage/originals';
import { loadState } from '../storage/state';
import { applySourcePatch } from './applyOutcome';
import type { PipelineDeps } from './deps';
import {
  parseReviewKey,
  parseSourceKey,
  type ConfirmJob,
  type RestoreJob,
  type ScanTextJob,
} from './jobs';
import { loadSource, writeSource } from './sources';

// Restore and confirm jobs (SPEC §7.7). Both run on the per-issue queue, so no scan of the same
// issue can interleave. The resolver already checked the actor's EDIT_ISSUES permission.

export type ReviewResult =
  | { status: 'restored' | 'confirmed' }
  | { status: 'conflict' }
  | { status: 'skipped'; reason: 'not-restorable' | 'unknown-source' }
  | { status: 'gone' };

function textJob(job: RestoreJob | ConfirmJob): ScanTextJob | undefined {
  const parsed = parseSourceKey(job.sourceKey);
  if (!parsed) return undefined;
  return {
    v: 1,
    kind: 'scan-text',
    issueId: job.issueId,
    trigger: 'manual',
    enqueuedAt: job.enqueuedAt,
    ...parsed,
  };
}

export async function processRestore(deps: PipelineDeps, job: RestoreJob): Promise<ReviewResult> {
  const scanJob = textJob(job);
  const prev = (await loadState(deps.store, job.issueId))?.sources[job.sourceKey];
  if (!scanJob || !prev) return { status: 'skipped', reason: 'unknown-source' };
  if (prev.verdict !== 'cleaned' || !prev.origKey) {
    return { status: 'skipped', reason: 'not-restorable' };
  }
  const current = await loadSource(deps.request, scanJob);
  if (!current) return { status: 'gone' };
  const base = {
    issue: current.issue,
    sourceKey: job.sourceKey,
    sourceType: scanJob.sourceType,
    sourceId: scanJob.sourceId,
    trigger: job.trigger,
  };
  // Someone edited after cleaning: putting the original back would lose their edit.
  if (contentHash(current.content) !== prev.cleanedHash) {
    await applySourcePatch(deps, { ...base, action: 'none', patch: { restoreConflict: true } });
    return { status: 'conflict' };
  }
  const original = await loadOriginal(deps.store, prev.origKey);
  if (!original) return { status: 'skipped', reason: 'not-restorable' };
  const content = original.content as AdfDoc | string;
  await writeSource(deps.request, job.issueId, scanJob.sourceType, scanJob.sourceId, content);
  await writeAuditEvent(deps.store, {
    type: 'restore',
    actorAccountId: job.actorAccountId,
    issueId: job.issueId,
    details: { sourceKey: job.sourceKey },
    createdAt: deps.clock(),
  });
  await applySourcePatch(deps, {
    ...base,
    action: 'restored',
    patch: { verdict: 'restored', restoredHash: contentHash(content), restoreConflict: false },
  });
  return { status: 'restored' };
}

export async function processConfirm(deps: PipelineDeps, job: ConfirmJob): Promise<ReviewResult> {
  const parsed = parseReviewKey(job.sourceKey);
  const prev = (await loadState(deps.store, job.issueId))?.sources[job.sourceKey];
  if (!parsed || !prev) return { status: 'skipped', reason: 'unknown-source' };
  // Attachments are never changed, so only the issue must still exist.
  const scanJob = textJob(job);
  const current = scanJob
    ? await loadSource(deps.request, scanJob)
    : await orGone(getIssueForScan(deps.request, job.issueId)).then((issue) =>
        issue
          ? {
              issue: {
                id: issue.id,
                key: issue.key,
                projectKey: issue.projectKey,
                labels: issue.labels,
              },
            }
          : undefined,
      );
  if (!current) return { status: 'gone' };
  const now = deps.clock();
  await writeAuditEvent(deps.store, {
    type: 'confirm',
    actorAccountId: job.actorAccountId,
    issueId: job.issueId,
    details: { sourceKey: job.sourceKey },
    createdAt: now,
  });
  await applySourcePatch(deps, {
    issue: current.issue,
    sourceKey: job.sourceKey,
    sourceType: parsed.sourceType,
    sourceId: parsed.sourceId,
    trigger: job.trigger,
    action: 'confirmed',
    patch: { confirmedBy: job.actorAccountId, confirmedAt: now },
  });
  return { status: 'confirmed' };
}
