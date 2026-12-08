import { route } from '@forge/api';
import type { Verdict } from '../engine/index';
import { keys } from '../storage/keys';
import type { Store } from '../storage/store';
import { at, GET, jiraJson, json, str, type JiraRequest } from './client';

// The read-only "Shield status" custom field (UPGRADE U-4), set with the app field value API
// (V-15: PUT /rest/api/3/app/field/{id}/value). Only the app can write it.

const FIELD_MODULE = 'shield-status-field';

export type ShieldStatus = 'Clean' | 'Cleaned' | 'Flagged' | 'Restored' | 'Error';

const STATUS: Partial<Record<Verdict, ShieldStatus>> = {
  clean: 'Clean',
  cleaned: 'Cleaned',
  flagged: 'Flagged',
  restored: 'Restored',
  error: 'Error',
};

/** Field value for an issue verdict; `pending` has none. */
export function shieldStatusFor(verdict: Verdict): ShieldStatus | undefined {
  return STATUS[verdict];
}

/** `customfield_NNNNN` of our field, cached in KVS after the first lookup. */
export async function findShieldField(
  request: JiraRequest,
  store: Store,
): Promise<string | undefined> {
  const cached = await store.get<string>(keys.shieldField());
  if (cached) return cached;
  const fields = await jiraJson(request, route`/rest/api/3/field`, GET);
  if (!Array.isArray(fields)) return undefined;
  const id = fields
    .filter((f) => (str(at(f, 'schema', 'custom')) ?? '').endsWith(`/${FIELD_MODULE}`))
    .map((f) => str(at(f, 'id')))
    .find((x) => x !== undefined);
  if (id) await store.set(keys.shieldField(), id);
  return id;
}

export async function setShieldStatus(
  request: JiraRequest,
  fieldId: string,
  issueId: string,
  value: ShieldStatus,
): Promise<void> {
  await jiraJson(
    request,
    route`/rest/api/3/app/field/${fieldId}/value`,
    json('PUT', { updates: [{ issueIds: [Number(issueId)], value }] }),
  );
}
