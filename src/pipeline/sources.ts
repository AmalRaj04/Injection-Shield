import type { AdfDoc } from '../engine/index';
import { orGone, type JiraRequest } from '../jira/client';
import { getComment, updateComment } from '../jira/comments';
import { getIssueForScan, updateIssueFields } from '../jira/issues';
import type { IssueRef } from './applyOutcome';
import type { ScanTextJob, TextSourceType } from './jobs';

// Reading and writing one scannable source (SPEC §7.4 loadSource / writeSource).

export interface LoadedSource {
  issue: IssueRef & { projectId: string };
  format: 'adf' | 'text';
  content: AdfDoc | string;
  authorAccountId?: string;
  /** Stored in state for the panel and note; never logged. */
  label: string;
}

const EMPTY_DOC: AdfDoc = { type: 'doc', version: 1, content: [] };

function asDoc(value: unknown): AdfDoc {
  return typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'doc'
    ? (value as AdfDoc)
    : EMPTY_DOC;
}

/** The source as it is now, or undefined when the issue or comment no longer exists. */
export async function loadSource(
  request: JiraRequest,
  job: ScanTextJob,
): Promise<LoadedSource | undefined> {
  const issue = await orGone(getIssueForScan(request, job.issueId));
  if (!issue) return undefined;
  const ref = {
    id: issue.id,
    key: issue.key,
    projectKey: issue.projectKey,
    projectId: issue.projectId,
    labels: issue.labels,
  };
  const actor = job.actorAccountId ?? issue.reporterAccountId;
  const withActor = actor ? { authorAccountId: actor } : {};
  if (job.sourceType === 'summary') {
    return { issue: ref, format: 'text', content: issue.summary, label: 'Summary', ...withActor };
  }
  if (job.sourceType === 'description') {
    return {
      issue: ref,
      format: 'adf',
      content: asDoc(issue.description),
      label: 'Description',
      ...withActor,
    };
  }
  const comment = await orGone(getComment(request, job.issueId, job.sourceId));
  if (!comment) return undefined;
  const source: LoadedSource = {
    issue: ref,
    format: 'adf',
    content: asDoc(comment.body),
    // Only the account id is stored; the panel looks up the display name when it is shown.
    label: 'Comment',
  };
  if (comment.authorAccountId) source.authorAccountId = comment.authorAccountId;
  return source;
}

/** Write cleaned content back as the app, without notifications (V-2, V-3). */
export async function writeSource(
  request: JiraRequest,
  issueId: string,
  sourceType: TextSourceType,
  sourceId: string,
  content: AdfDoc | string,
): Promise<void> {
  if (sourceType === 'summary') {
    await updateIssueFields(request, issueId, { summary: String(content) });
  } else if (sourceType === 'description') {
    await updateIssueFields(request, issueId, { description: content });
  } else {
    await updateComment(request, issueId, sourceId, content);
  }
}
