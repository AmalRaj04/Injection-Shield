import { route } from '@forge/api';
import { at, jiraJson, json, str, type JiraRequest } from './client';

export interface SearchPage {
  issues: { id: string; key: string; fields: unknown }[];
  nextPageToken?: string;
}

/** Enhanced JQL search (SPEC §7.9), one page at a time. */
export async function searchJql(
  request: JiraRequest,
  q: { jql: string; fields: string[]; maxResults: number; nextPageToken?: string },
): Promise<SearchPage> {
  const body = await jiraJson(request, route`/rest/api/3/search/jql`, json('POST', q));
  const issues = at(body, 'issues');
  const page: SearchPage = {
    issues: Array.isArray(issues)
      ? issues.map((i) => ({
          id: str(at(i, 'id')) ?? '',
          key: str(at(i, 'key')) ?? '',
          fields: at(i, 'fields') ?? null,
        }))
      : [],
  };
  const token = str(at(body, 'nextPageToken'));
  if (token) page.nextPageToken = token;
  return page;
}
