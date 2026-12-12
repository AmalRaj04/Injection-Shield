import type { AsyncEvent } from '@forge/events';
import { log } from '../lib/log';
import { processBackfillPage } from '../pipeline/backfill';
import type { Job } from '../pipeline/jobs';
import { forgeDeps } from '../pipeline/runtime';

// backfill-queue consumer (thin): one page of a backfill run; counts only in logs.
export async function handler(event: AsyncEvent): Promise<void> {
  const job = event.body as unknown as Job;
  if (job.kind !== 'backfill-page') return;
  const t0 = Date.now();
  try {
    const res = await processBackfillPage(await forgeDeps(), job);
    log.info('backfill.page', { status: res.status, count: res.issues, ms: Date.now() - t0 });
  } catch {
    log.error('backfill.failed', {
      attempt: event.retryContext?.retryCount ?? 0,
      ms: Date.now() - t0,
    });
    throw new Error('backfill page failed');
  }
}
