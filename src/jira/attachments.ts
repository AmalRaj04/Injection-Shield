import { route } from '@forge/api';
import { at, GET, jiraBytes, jiraJson, str, type JiraRequest } from './client';

export interface AttachmentMeta {
  id: string;
  /** Stored in issue state for the panel; never logged. */
  filename: string;
  size: number;
  mimeType: string;
  authorAccountId?: string;
}

export async function getAttachmentMeta(
  request: JiraRequest,
  attachmentId: string,
): Promise<AttachmentMeta> {
  const body = await jiraJson(request, route`/rest/api/3/attachment/${attachmentId}`, GET);
  const size = at(body, 'size');
  const meta: AttachmentMeta = {
    id: str(at(body, 'id')) ?? attachmentId,
    filename: str(at(body, 'filename')) ?? '',
    size: typeof size === 'number' ? size : 0,
    mimeType: str(at(body, 'mimeType')) ?? '',
  };
  const author = str(at(body, 'author', 'accountId'));
  if (author) meta.authorAccountId = author;
  return meta;
}

/** Attachment bytes as the app (V-7), or 'too-large' beyond `maxBytes`. Never modified. */
export function downloadAttachment(
  request: JiraRequest,
  attachmentId: string,
  maxBytes: number,
): Promise<Uint8Array | 'too-large'> {
  return jiraBytes(request, route`/rest/api/3/attachment/content/${attachmentId}`, maxBytes);
}
