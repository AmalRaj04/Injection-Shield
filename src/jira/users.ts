import { route } from '@forge/api';
import { at, GET, jiraJson, orGone, str, type JiraRequest } from './client';

/** Display name for the panel, looked up live so the app never stores names. */
export async function getDisplayName(
  request: JiraRequest,
  accountId: string,
): Promise<string | undefined> {
  const body = await orGone(jiraJson(request, route`/rest/api/3/user?accountId=${accountId}`, GET));
  return str(at(body, 'displayName'));
}

/** 'atlassian' | 'customer' | 'app', or undefined when the account does not exist. */
export async function getAccountType(
  request: JiraRequest,
  accountId: string,
): Promise<string | undefined> {
  const body = await orGone(jiraJson(request, route`/rest/api/3/user?accountId=${accountId}`, GET));
  return str(at(body, 'accountType'));
}
