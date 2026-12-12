import { log } from '../lib/log';
import { purgeExpired } from '../pipeline/retention';
import { forgeDeps } from '../pipeline/runtime';

// Daily scheduled trigger (thin): purge data older than the retention period; counts only.
export async function handler(): Promise<void> {
  const t0 = Date.now();
  try {
    const c = await purgeExpired(await forgeDeps());
    log.info('retention.done', {
      count: c.originals + c.findings + c.traces + c.records + c.audit,
      ms: Date.now() - t0,
    });
  } catch {
    log.error('retention.failed', { ms: Date.now() - t0 });
  }
}
