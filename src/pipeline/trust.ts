import type { AuthorTrust } from '../engine/index';
import type { JiraRequest } from '../jira/client';
import { isProjectAgent } from '../jira/permissions';
import { getAccountType } from '../jira/users';
import type { Clock } from '../lib/time';
import type { Store } from '../storage/store';
import { cacheAccount, getCachedAccount, type AccountCache } from '../storage/trust';

// Author trust (SPEC §7.3, FR-IN-4). Agents are identified with the permission search (V-5).

export interface TrustDeps {
  store: Store;
  request: JiraRequest;
  clock: Clock;
}

export interface TrustInput {
  accountId: string | undefined;
  projectKey: string;
  labels: readonly string[];
}

function fromCache(entry: AccountCache, projectKey: string): AuthorTrust | undefined {
  if (entry.accountType === 'customer') return 'untrusted';
  if (entry.accountType === 'app') return 'trusted';
  if (entry.accountType !== 'atlassian') return 'untrusted';
  const agent = entry.agentByProject[projectKey];
  if (agent === undefined) return undefined;
  return agent ? 'trusted' : 'untrusted';
}

export async function resolveTrust(deps: TrustDeps, input: TrustInput): Promise<AuthorTrust> {
  if (input.labels.includes('shield-demo')) return 'demo';
  if (!input.accountId) return 'untrusted';
  const now = deps.clock();
  const cached = await getCachedAccount(deps.store, input.accountId, now);
  const hit = cached && fromCache(cached, input.projectKey);
  if (hit) return hit;

  const accountType = cached?.accountType ?? (await getAccountType(deps.request, input.accountId));
  const entry: AccountCache = {
    accountType: accountType ?? 'unknown',
    agentByProject: { ...(cached?.agentByProject ?? {}) },
    checkedAt: cached?.checkedAt ?? now,
  };
  if (entry.accountType === 'atlassian') {
    entry.agentByProject[input.projectKey] = await isProjectAgent(
      deps.request,
      input.accountId,
      input.projectKey,
    );
  }
  await cacheAccount(deps.store, input.accountId, entry);
  return fromCache(entry, input.projectKey) ?? 'untrusted';
}
