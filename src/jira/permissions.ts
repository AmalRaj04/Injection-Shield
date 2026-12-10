import { route } from '@forge/api';
import { at, GET, jiraJson, json, type JiraRequest } from './client';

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

export type UserPermission =
  | 'EDIT_ISSUES'
  | 'ADMINISTER'
  | 'ADMINISTER_PROJECTS'
  | 'BROWSE_PROJECTS';

/** The calling user's permission (resolvers pass `asUser().requestJira`). */
export async function userHasPermission(
  userRequest: JiraRequest,
  permission: UserPermission,
  scope: { issueId?: string; projectKey?: string } = {},
): Promise<boolean> {
  const path = scope.issueId
    ? route`/rest/api/3/mypermissions?permissions=${permission}&issueId=${scope.issueId}`
    : scope.projectKey
      ? route`/rest/api/3/mypermissions?permissions=${permission}&projectKey=${scope.projectKey}`
      : route`/rest/api/3/mypermissions?permissions=${permission}`;
  const body = await jiraJson(userRequest, path, GET);
  return at(body, 'permissions', permission, 'havePermission') === true;
}

/**
 * Which of `issueIds` the calling user can browse (bulk permission check, run as the user).
 * Deleted or unknown ids are simply absent from the answer.
 */
export async function browsableIssueIds(
  userRequest: JiraRequest,
  issueIds: readonly string[],
): Promise<Set<string>> {
  if (issueIds.length === 0) return new Set();
  const body = await jiraJson(
    userRequest,
    route`/rest/api/3/permissions/check`,
    json('POST', {
      projectPermissions: [
        { permissions: ['BROWSE_PROJECTS'], issues: issueIds.map((id) => Number(id)) },
      ],
    }),
  );
  const granted = at(body, 'projectPermissions');
  const ids = new Set<string>();
  if (Array.isArray(granted)) {
    for (const g of granted) {
      const issues = at(g, 'issues');
      if (Array.isArray(issues)) for (const i of issues) ids.add(String(i));
    }
  }
  return ids;
}
