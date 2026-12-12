import { route } from '@forge/api';
import { at, GET, jiraJson, json, orGone, str, type JiraRequest } from './client';

// Issue links and remote links for the contamination trace (UPGRADE U-8). URLs are read to find
// issue keys only; they are never stored or logged.

export interface IssueRefLite {
  id?: string;
  key: string;
}

/** Issues linked to `issueId` with Jira issue links (both directions). */
export async function getLinkedIssues(
  request: JiraRequest,
  issueId: string,
): Promise<IssueRefLite[]> {
  const body = await jiraJson(request, route`/rest/api/3/issue/${issueId}?fields=issuelinks`, GET);
  const links = at(body, 'fields', 'issuelinks');
  if (!Array.isArray(links)) return [];
  const out: IssueRefLite[] = [];
  for (const link of links) {
    for (const side of ['inwardIssue', 'outwardIssue'] as const) {
      const id = str(at(link, side, 'id'));
      const key = str(at(link, side, 'key'));
      if (id && key) out.push({ id, key });
    }
  }
  return out;
}

export const ORIGIN_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,12}$/;
export const BROWSE_KEY = /\/browse\/([A-Z][A-Z0-9_]{0,49}-\d{1,12})(?:$|[/?#])/;

/** Issue keys named by the issue's remote links (`…/browse/KEY-123`); other links are ignored. */
export async function getRemoteLinkedKeys(
  request: JiraRequest,
  issueId: string,
): Promise<IssueRefLite[]> {
  const body = await jiraJson(request, route`/rest/api/3/issue/${issueId}/remotelink`, GET);
  if (!Array.isArray(body)) return [];
  const out: IssueRefLite[] = [];
  for (const link of body) {
    const url = str(at(link, 'object', 'url'));
    const key = url && url.length <= 2_000 ? BROWSE_KEY.exec(url)?.[1] : undefined;
    if (key) out.push({ key });
  }
  return out;
}

export const COPY_PROPERTY_KEY = 'injection-shield-copy';
export const COPY_LABEL = 'shield-copy-found';

/** Flag a copy in a project the app does not protect: label + property naming the origin. */
export async function flagCopy(
  request: JiraRequest,
  issueId: string,
  value: { originKey: string; match: string; foundAt: string },
): Promise<void> {
  await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}/properties/${COPY_PROPERTY_KEY}`,
    json('PUT', value),
  );
  await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}?notifyUsers=false`,
    json('PUT', { update: { labels: [{ add: COPY_LABEL }] } }),
  );
}

/** The origin key recorded on a flagged copy, if this issue is one. */
export async function getCopyOrigin(
  request: JiraRequest,
  issueId: string,
): Promise<string | undefined> {
  const body = await orGone(
    jiraJson(request, route`/rest/api/3/issue/${issueId}/properties/${COPY_PROPERTY_KEY}`, GET),
  );
  const key = str(at(body, 'value', 'originKey'));
  return key && ORIGIN_KEY.test(key) ? key : undefined;
}
