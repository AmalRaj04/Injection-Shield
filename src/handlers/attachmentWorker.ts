import type { AsyncEvent, InvocationError } from '@forge/events';
import { log } from '../lib/log';
import { handleFailure } from '../pipeline/errors';
import type { Job } from '../pipeline/jobs';
import { processAttachment } from '../pipeline/processAttachment';
import { forgeDeps } from '../pipeline/runtime';

// attachment-queue consumer (thin): scan one file; failures become retries or an `error` verdict.
// Logs kind, counts and timings only, never the filename.

export async function handler(event: AsyncEvent): Promise<InvocationError | undefined> {
  const job = event.body as unknown as Job;
  if (job.kind !== 'scan-attachment') return undefined;
  const attempt = event.retryContext?.retryCount ?? 0;
  const t0 = Date.now();
  const deps = await forgeDeps();
  try {
    const res = await processAttachment(deps, job);
    log.info('attachment.done', {
      issueId: job.issueId,
      sourceKey: `attachment:${job.attachmentId}`,
      status: res.status,
      verdict: res.status === 'scanned' ? res.verdict : undefined,
      kind: res.status === 'scanned' ? res.kind : undefined,
      ruleIds: res.status === 'scanned' ? res.ruleIds.join(',') : undefined,
      findingCount: res.status === 'scanned' ? res.findingCount : undefined,
      pages: res.status === 'scanned' ? res.pages : undefined,
      bytes: res.status === 'scanned' ? res.bytes : undefined,
      reason:
        res.status === 'skipped'
          ? res.reason
          : res.status === 'scanned' && res.truncated
            ? 'truncated'
            : undefined,
      attempt,
      ms: Date.now() - t0,
    });
    return undefined;
  } catch (err) {
    return handleFailure(deps, job, err, attempt);
  }
}
