import api from '@forge/api';
import { getIssueForScan } from '../jira/issues';
import { log } from '../lib/log';
import { systemClock } from '../lib/time';
import { withDevOverride } from '../pipeline/config';
import { handleEvent } from '../pipeline/intake';
import { forgeSink } from '../pipeline/jobs';
import { forgeStore } from '../storage/forgeStore';
import { loadSettings } from '../storage/settings';

// Product-event trigger (thin): load settings, queue jobs, log counts only.
export async function handler(event: unknown): Promise<void> {
  const t0 = Date.now();
  const app = api.asApp();
  const settings = withDevOverride(await loadSettings(forgeStore), process.env);
  const result = await handleEvent(event, {
    settings,
    sink: forgeSink,
    clock: systemClock,
    projectKeyOf: async (issueId) =>
      (await getIssueForScan((p, i) => app.requestJira(p, i), issueId)).projectKey || undefined,
  });
  log.info('intake.done', { count: result.queued, reason: result.reason, ms: Date.now() - t0 });
}
