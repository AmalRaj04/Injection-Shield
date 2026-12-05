import { log } from '../lib/log';
import { summarizeEvent } from './eventSummary';

/** Phase 0 spike (V-1, V-6): logs event structure, ids and delivery delay only. */
export async function handler(event: unknown): Promise<void> {
  const s = summarizeEvent(event, Date.now());
  log.info('spike.event', {
    kind: s.kind,
    issueId: s.issueId,
    sourceKey: s.sourceKey,
    action: s.action,
    ms: s.ms,
    reason: s.reason,
  });
}
