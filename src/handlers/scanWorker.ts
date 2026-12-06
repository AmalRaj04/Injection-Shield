import type { AsyncEvent, InvocationError } from '@forge/events';
import { log } from '../lib/log';
import { handleFailure } from '../pipeline/errors';
import type { Job } from '../pipeline/jobs';
import { processText } from '../pipeline/processText';
import { forgeDeps } from '../pipeline/runtime';

// scan-queue consumer (thin): run one text job; failures become retries or an `error` outcome.
export async function handler(event: AsyncEvent): Promise<InvocationError | undefined> {
  const job = event.body as unknown as Job;
  if (job.kind !== 'scan-text') return undefined;
  const retryCount = event.retryContext?.retryCount ?? 0;
  const t0 = Date.now();
  const deps = await forgeDeps();
  try {
    const res = await processText(deps, job);
    log.info('scan.done', {
      issueId: job.issueId,
      sourceKey: `${job.sourceType}:${job.sourceId}`,
      status: res.status,
      verdict: res.status === 'scanned' ? res.verdict : undefined,
      ruleIds: res.status === 'scanned' ? res.ruleIds.join(',') : undefined,
      findingCount: res.status === 'scanned' ? res.findingCount : undefined,
      reason: res.status === 'skipped' ? res.reason : undefined,
      attempt: retryCount,
      ms: Date.now() - t0,
    });
    return undefined;
  } catch (err) {
    return handleFailure(deps, job, err, retryCount);
  }
}
