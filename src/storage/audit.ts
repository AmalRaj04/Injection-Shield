import { randomUUID } from 'node:crypto';
import { keys } from './keys';
import type { Page, Store } from './store';

export type AuditType =
  | 'restore'
  | 'confirm'
  | 'settings-change'
  | 'backfill-start'
  | 'backfill-cancel'
  | 'demo-run'
  | 'retention-purge';

/** `issueId` for events not about one issue: Forge rejects an empty indexed attribute. */
export const NO_ISSUE = '-';

/** Entity `audit-event` (manifest). `details` never holds ticket text. */
export interface AuditEvent {
  type: AuditType;
  actorAccountId: string;
  issueId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export async function writeAuditEvent(store: Store, event: AuditEvent): Promise<string> {
  const key = keys.auditEvent(event.createdAt, randomUUID());
  await store.entity<AuditEvent>('audit-event').set(key, event);
  return key;
}

export interface AuditQuery {
  issueId?: string;
  from?: string;
  to?: string;
  limit?: number;
  cursor?: string;
}

/** Newest first; uses the issue index when an issue is given. */
export function listAuditEvents(store: Store, q: AuditQuery = {}): Promise<Page<AuditEvent>> {
  return store.entity<AuditEvent>('audit-event').query({
    index: q.issueId ? 'by-issue-created' : 'by-created',
    ...(q.issueId ? { partition: [q.issueId] } : {}),
    ...(q.from ? { from: q.from } : {}),
    ...(q.to ? { to: q.to } : {}),
    order: 'desc',
    limit: Math.min(Math.max(q.limit ?? 50, 1), 50),
    ...(q.cursor ? { cursor: q.cursor } : {}),
  });
}
