import type { AsyncEvent, InvocationError } from '@forge/events';
import { log } from '../lib/log';
import type { PipelineDeps } from '../pipeline/deps';
import { handleFailure, type WorkerJob } from '../pipeline/errors';
import type { Job } from '../pipeline/jobs';
import { processConfirm, processRestore } from '../pipeline/processReview';
import { processText } from '../pipeline/processText';
import { forgeDeps } from '../pipeline/runtime';
import { cleanupIssue } from '../pipeline/retention';
import { runTrace } from '../pipeline/trace';

// scan-queue consumer (thin): text scans, restores, confirms and contamination traces.
// Scan failures become retries; a failed trace is logged and can be re-run from the panel.

async function run(deps: PipelineDeps, job: WorkerJob, attempt: number, t0: number) {
  if (job.kind === 'scan-text') {
    const res = await processText(deps, job);
    log.info('scan.done', {
      issueId: job.issueId,
      sourceKey: `${job.sourceType}:${job.sourceId}`,
      status: res.status,
      verdict: res.status === 'scanned' ? res.verdict : undefined,
      ruleIds: res.status === 'scanned' ? res.ruleIds.join(',') : undefined,
      findingCount: res.status === 'scanned' ? res.findingCount : undefined,
      reason: res.status === 'skipped' ? res.reason : undefined,
      attempt,
      ms: Date.now() - t0,
    });
    return;
  }
  if (job.kind === 'scan-attachment') return;
  const res =
    job.kind === 'restore' ? await processRestore(deps, job) : await processConfirm(deps, job);
  log.info('review.done', {
    issueId: job.issueId,
    sourceKey: job.sourceKey,
    kind: job.kind,
    status: res.status,
    reason: res.status === 'skipped' ? res.reason : undefined,
    attempt,
    ms: Date.now() - t0,
  });
}

export async function handler(event: AsyncEvent): Promise<InvocationError | undefined> {
  const job = event.body as unknown as Job;
  if (job.kind === 'scan-attachment' || job.kind === 'backfill-page') return undefined;
  const attempt = event.retryContext?.retryCount ?? 0;
  const t0 = Date.now();
  const deps = await forgeDeps();
  if (job.kind === 'cleanup') {
    const removed = await cleanupIssue(deps.store, job.issueId);
    log.info('cleanup.done', { issueId: job.issueId, count: removed, ms: Date.now() - t0 });
    return undefined;
  }
  if (job.kind === 'trace') {
    try {
      const res = await runTrace(deps, job);
      // count: candidates checked; findingCount: copies found.
      log.info('trace.done', {
        issueId: job.issueId,
        status: res.status,
        reason: res.status === 'skipped' ? res.reason : undefined,
        count: res.status === 'done' ? res.candidates : undefined,
        findingCount: res.status === 'done' ? res.copies : undefined,
        ms: Date.now() - t0,
      });
    } catch {
      log.error('trace.failed', { issueId: job.issueId, attempt, ms: Date.now() - t0 });
    }
    return undefined;
  }
  try {
    await run(deps, job, attempt, t0);
    return undefined;
  } catch (err) {
    return handleFailure(deps, job, err, attempt);
  }
}
