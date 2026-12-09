import api from '@forge/api';
import { at, str } from '../jira/client';
import { log } from '../lib/log';
import { checkTicket, safeGetTicket, scanTextTool } from '../pipeline/aiTools';
import { forgeDeps } from '../pipeline/runtime';
import { fail, type SafeReadDeps } from '../pipeline/safeRead';

// Rovo actions and MCP tools (thin). Authorization is Jira's: every read uses asUser().
// Payload fields come from a model; the pipeline validates them.

async function deps(): Promise<SafeReadDeps> {
  const user = api.asUser();
  return { ...(await forgeDeps()), userRequest: (path, init) => user.requestJira(path, init) };
}

/** Where the invoking user's account id arrives is unconfirmed (Phase 5.5); log presence only. */
function notePrincipal(payload: unknown, context: unknown, kind: string): void {
  const id =
    str(at(context, 'principal', 'accountId')) ??
    str(at(context, 'accountId')) ??
    str(at(payload, 'context', 'principal', 'accountId')) ??
    str(at(payload, 'context', 'accountId'));
  log.info('action.called', { kind, reason: id ? 'account-id-present' : 'account-id-missing' });
}

async function guarded<T>(kind: string, run: () => Promise<T>): Promise<T | ReturnType<typeof fail>> {
  try {
    return await run();
  } catch {
    log.error('action.failed', { kind });
    return fail('failed');
  }
}

export async function checkTicketAction(payload: unknown, context?: unknown): Promise<unknown> {
  notePrincipal(payload, context, 'check-ticket');
  return guarded('check-ticket', async () =>
    checkTicket(await deps(), {
      issueKey: at(payload, 'issueKey'),
      contextIssueKey: at(payload, 'context', 'jira', 'issueKey'),
    }),
  );
}

export async function safeGetTicketAction(payload: unknown, context?: unknown): Promise<unknown> {
  notePrincipal(payload, context, 'safe-get-ticket');
  return guarded('safe-get-ticket', async () =>
    safeGetTicket(await deps(), {
      issueKey: at(payload, 'issueKey'),
      includeComments: at(payload, 'includeComments'),
    }),
  );
}

/** Engine-only: no Jira access, nothing stored, the text is never logged. */
export async function scanTextAction(payload: unknown, context?: unknown): Promise<unknown> {
  notePrincipal(payload, context, 'scan-text');
  return guarded('scan-text', async () => {
    const { settings } = await forgeDeps();
    return scanTextTool({ settings }, { text: at(payload, 'text') });
  });
}
