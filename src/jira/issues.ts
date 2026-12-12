import { route } from '@forge/api';
import { at, GET, isRecord, jiraJson, json, str, type JiraRequest } from './client';

export interface IssueForScan {
  id: string;
  key: string;
  projectId: string;
  projectKey: string;
  summary: string;
  /** ADF doc, or null when the issue has no description. */
  description: unknown;
  labels: string[];
  reporterAccountId?: string;
}

const SCAN_FIELDS = 'summary,description,labels,reporter,project';

export async function getIssueForScan(
  request: JiraRequest,
  issueId: string,
): Promise<IssueForScan> {
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}?fields=${SCAN_FIELDS}`,
    GET,
  );
  const labels = at(body, 'fields', 'labels');
  const issue: IssueForScan = {
    id: str(at(body, 'id')) ?? issueId,
    key: str(at(body, 'key')) ?? '',
    projectId: str(at(body, 'fields', 'project', 'id')) ?? '',
    projectKey: str(at(body, 'fields', 'project', 'key')) ?? '',
    summary: str(at(body, 'fields', 'summary')) ?? '',
    description: at(body, 'fields', 'description') ?? null,
    labels: Array.isArray(labels) ? labels.filter((l): l is string => typeof l === 'string') : [],
  };
  const reporter = str(at(body, 'fields', 'reporter', 'accountId'));
  if (reporter) issue.reporterAccountId = reporter;
  return issue;
}

/** One custom field of an issue with its display name (`expand=names`), plus the scan basics. */
export async function getIssueCustomField(
  request: JiraRequest,
  issueId: string,
  fieldId: string,
): Promise<{ issue: IssueForScan; value: unknown; name?: string }> {
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}?fields=${`${SCAN_FIELDS},${fieldId}`}&expand=names`,
    GET,
  );
  const labels = at(body, 'fields', 'labels');
  const issue: IssueForScan = {
    id: str(at(body, 'id')) ?? issueId,
    key: str(at(body, 'key')) ?? '',
    projectId: str(at(body, 'fields', 'project', 'id')) ?? '',
    projectKey: str(at(body, 'fields', 'project', 'key')) ?? '',
    summary: str(at(body, 'fields', 'summary')) ?? '',
    description: at(body, 'fields', 'description') ?? null,
    labels: Array.isArray(labels) ? labels.filter((l): l is string => typeof l === 'string') : [],
  };
  const reporter = str(at(body, 'fields', 'reporter', 'accountId'));
  if (reporter) issue.reporterAccountId = reporter;
  const name = str(at(body, 'names', fieldId));
  return { issue, value: at(body, 'fields', fieldId) ?? null, ...(name ? { name } : {}) };
}

export interface IssueForSafeRead extends IssueForScan {
  status?: string;
  created?: string;
  /** Returned to the caller's AI client only; never logged or stored. */
  reporterDisplayName?: string;
}

const SAFE_READ_FIELDS = `${SCAN_FIELDS},status,created`;

/** The issue as the caller sees it (call with the user's request so Jira enforces access). */
export async function getIssueForSafeRead(
  request: JiraRequest,
  issueIdOrKey: string,
): Promise<IssueForSafeRead> {
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueIdOrKey}?fields=${SAFE_READ_FIELDS}`,
    GET,
  );
  const labels = at(body, 'fields', 'labels');
  const issue: IssueForSafeRead = {
    id: str(at(body, 'id')) ?? '',
    key: str(at(body, 'key')) ?? issueIdOrKey,
    projectId: str(at(body, 'fields', 'project', 'id')) ?? '',
    projectKey: str(at(body, 'fields', 'project', 'key')) ?? '',
    summary: str(at(body, 'fields', 'summary')) ?? '',
    description: at(body, 'fields', 'description') ?? null,
    labels: Array.isArray(labels) ? labels.filter((l): l is string => typeof l === 'string') : [],
  };
  const reporter = str(at(body, 'fields', 'reporter', 'accountId'));
  if (reporter) issue.reporterAccountId = reporter;
  const reporterName = str(at(body, 'fields', 'reporter', 'displayName'));
  if (reporterName) issue.reporterDisplayName = reporterName;
  const status = str(at(body, 'fields', 'status', 'name'));
  if (status) issue.status = status;
  const created = str(at(body, 'fields', 'created'));
  if (created) issue.created = created;
  return issue;
}

/** Rewrite summary and/or description without notifying anyone (V-3). */
export async function updateIssueFields(
  request: JiraRequest,
  issueId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}?notifyUsers=false`,
    json('PUT', { fields }),
  );
}

export async function updateLabels(
  request: JiraRequest,
  issueId: string,
  add: readonly string[],
  remove: readonly string[],
): Promise<void> {
  if (add.length === 0 && remove.length === 0) return;
  const labels = [...add.map((l) => ({ add: l })), ...remove.map((l) => ({ remove: l }))];
  await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}?notifyUsers=false`,
    json('PUT', { update: { labels } }),
  );
}

/** Project key and creation time, for the panel status of an issue with no scan state. */
export async function getIssueBasics(
  request: JiraRequest,
  issueId: string,
): Promise<{ projectKey: string; created?: string }> {
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}?fields=project,created`,
    GET,
  );
  const created = str(at(body, 'fields', 'created'));
  const projectKey = str(at(body, 'fields', 'project', 'key')) ?? '';
  return created ? { projectKey, created } : { projectKey };
}

export interface ProjectInfo {
  id: string;
  key: string;
  projectTypeKey: string;
  /** Non-subtask issue type ids, in Jira's order. */
  issueTypeIds: string[];
}

export async function getProject(request: JiraRequest, projectKey: string): Promise<ProjectInfo> {
  const body = await jiraJson(request, route`/rest/api/3/project/${projectKey}`, GET);
  const types = at(body, 'issueTypes');
  return {
    id: str(at(body, 'id')) ?? '',
    key: str(at(body, 'key')) ?? projectKey,
    projectTypeKey: str(at(body, 'projectTypeKey')) ?? '',
    issueTypeIds: Array.isArray(types)
      ? types
          .filter((t) => isRecord(t) && t.subtask !== true)
          .flatMap((t) => str(at(t, 'id')) ?? [])
      : [],
  };
}

/** Create an issue as the app (demo kit, V-8). */
export async function createIssue(
  request: JiraRequest,
  issue: {
    projectId: string;
    issueTypeId: string;
    summary: string;
    description: unknown;
    labels: string[];
  },
): Promise<{ id: string; key: string }> {
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue`,
    json('POST', {
      fields: {
        project: { id: issue.projectId },
        issuetype: { id: issue.issueTypeId },
        summary: issue.summary,
        description: issue.description,
        labels: issue.labels,
      },
    }),
  );
  return { id: str(at(body, 'id')) ?? '', key: str(at(body, 'key')) ?? '' };
}
