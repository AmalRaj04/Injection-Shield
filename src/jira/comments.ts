import { route } from '@forge/api';
import { at, GET, jiraJson, json, str, type JiraRequest } from './client';

export interface CommentForScan {
  id: string;
  body: unknown;
  authorAccountId?: string;
  /** Stored in issue state for the panel label; never logged. */
  authorDisplayName?: string;
  /** False for internal (agent-only) comments in JSM. */
  jsdPublic?: boolean;
}

export async function getComment(
  request: JiraRequest,
  issueId: string,
  commentId: string,
): Promise<CommentForScan> {
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}/comment/${commentId}`,
    GET,
  );
  return toComment(body, commentId);
}

function toComment(body: unknown, fallbackId: string): CommentForScan {
  const comment: CommentForScan = {
    id: str(at(body, 'id')) ?? fallbackId,
    body: at(body, 'body') ?? null,
  };
  const author = str(at(body, 'author', 'accountId'));
  if (author) comment.authorAccountId = author;
  const name = str(at(body, 'author', 'displayName'));
  if (name) comment.authorDisplayName = name;
  const pub = at(body, 'jsdPublic');
  if (typeof pub === 'boolean') comment.jsdPublic = pub;
  return comment;
}

/** The newest `max` comments (1–50), newest first, as the caller of `request` can see them. */
export async function listRecentComments(
  request: JiraRequest,
  issueId: string,
  max: number,
): Promise<{ comments: CommentForScan[]; total: number }> {
  const limit = Math.min(50, Math.max(1, Math.floor(max)));
  const body = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}/comment?orderBy=-created&maxResults=${String(limit)}`,
    GET,
  );
  const list = at(body, 'comments');
  const comments = Array.isArray(list) ? list.map((c) => toComment(c, '')) : [];
  const total = at(body, 'total');
  return { comments, total: typeof total === 'number' ? total : comments.length };
}

/** Replace a comment body without notifying anyone (V-2, V-3). Visibility is kept by Jira. */
export async function updateComment(
  request: JiraRequest,
  issueId: string,
  commentId: string,
  body: unknown,
): Promise<void> {
  await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}/comment/${commentId}?notifyUsers=false`,
    json('PUT', { body }),
  );
}

/** Agent-only comment (V-4: `sd.public.comment {internal: true}`). Returns the comment id. */
export async function createInternalNote(
  request: JiraRequest,
  issueId: string,
  body: unknown,
): Promise<string> {
  const res = await jiraJson(
    request,
    route`/rest/api/3/issue/${issueId}/comment`,
    json('POST', { body, properties: [{ key: 'sd.public.comment', value: { internal: true } }] }),
  );
  return str(at(res, 'id')) ?? '';
}
