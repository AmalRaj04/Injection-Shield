import { route } from '@forge/api';
import type { Tier, Verdict } from '../engine/index';
import { at, GET, jiraJson, json, orGone, type JiraRequest } from './client';

export const PROPERTY_KEY = 'injection-shield';

/** Issue property read by JQL / automation (SPEC §7.6 step 3; manifest entity property). */
export interface ShieldProperty {
  status: 'scanned' | 'error';
  verdict: Verdict;
  tiers: Tier[];
  findingCount: number;
  scannedAt: string;
  engineVersion: string;
  sources: number;
}

export async function putShieldProperty(
  request: JiraRequest,
  issueId: string,
  value: ShieldProperty,
): Promise<void> {
  await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}/properties/${PROPERTY_KEY}`,
    json('PUT', value),
  );
}

export async function getShieldProperty(
  request: JiraRequest,
  issueId: string,
): Promise<ShieldProperty | undefined> {
  const body = await orGone(
    jiraJson(request, route`/rest/api/3/issue/${issueId}/properties/${PROPERTY_KEY}`, GET),
  );
  const value = at(body, 'value');
  return value === undefined ? undefined : (value as ShieldProperty);
}
