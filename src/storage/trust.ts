import { hoursBetween } from '../lib/time';
import { keys } from './keys';
import type { Store } from './store';

// Cache for author-trust lookups (SPEC §7.3). Resolution itself is pipeline work (Phase 4.2).

export const TRUST_CACHE_HOURS = 24;

export interface AccountCache {
  accountType: string;
  /** projectId → whether the account can work on issues there. */
  agentByProject: Record<string, boolean>;
  checkedAt: string;
}

/** The cached entry when it is younger than 24 hours. */
export async function getCachedAccount(
  store: Store,
  accountId: string,
  now: string,
): Promise<AccountCache | undefined> {
  const entry = await store.get<AccountCache>(keys.account(accountId));
  if (!entry || hoursBetween(entry.checkedAt, now) >= TRUST_CACHE_HOURS) return undefined;
  return entry;
}

export async function cacheAccount(
  store: Store,
  accountId: string,
  entry: AccountCache,
): Promise<void> {
  await store.set(keys.account(accountId), entry);
}
