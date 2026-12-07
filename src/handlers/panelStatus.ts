import { at, str } from '../jira/client';
import { log } from '../lib/log';
import { loadPanelStatus, statusFor, type PanelStatus } from '../pipeline/panelStatus';
import { forgeDeps } from '../pipeline/runtime';

const NOT_SCANNED = statusFor({
  state: undefined,
  isProtected: true,
  createdAt: undefined,
  now: '',
});

// dynamicProperties for the issue panel (thin): the issue id comes from the extension context.
export async function handler(payload: unknown): Promise<PanelStatus> {
  const issueId =
    str(at(payload, 'extension', 'issue', 'id')) ??
    str(at(payload, 'context', 'extension', 'issue', 'id'));
  if (!issueId) return NOT_SCANNED;
  try {
    return await loadPanelStatus(await forgeDeps(), issueId);
  } catch {
    log.warn('panel.status-failed', { issueId });
    return NOT_SCANNED;
  }
}
