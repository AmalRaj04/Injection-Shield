import { route } from '@forge/api';
import { at, GET, jiraJson, type JiraRequest } from './client';

/**
 * Whether the account can work on issues in the project (an agent). V-5: `permissions/check` is
 * refused for apps (403), so this uses the permission search, which returns matching users.
 */
export async function isProjectAgent(
  appRequest: JiraRequest,
  accountId: string,
  projectKey: string,
): Promise<boolean> {
  const body = await jiraJson(
    appRequest,
    route`/rest/api/3/user/permission/search?permissions=WORK_ON_ISSUES&projectKey=${projectKey}&accountId=${accountId}&maxResults=1`,
    GET,
  );
  return Array.isArray(body) && body.length > 0;
}

export type UserPermission = 'EDIT_ISSUES' | 'ADMINISTER' | 'BROWSE_PROJECTS';

/** The calling user's permission (resolvers pass `asUser().requestJira`). */
export async function userHasPermission(
  userRequest: JiraRequest,
  permission: UserPermission,
  scope: { issueId?: string } = {},
): Promise<boolean> {
  const path = scope.issueId
    ? route`/rest/api/3/mypermissions?permissions=${permission}&issueId=${scope.issueId}`
    : route`/rest/api/3/mypermissions?permissions=${permission}`;
  const body = await jiraJson(userRequest, path, GET);
  return at(body, 'permissions', permission, 'havePermission') === true;
}
