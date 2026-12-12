import { Queue, type PushEvent } from '@forge/events';

// Job types and queues (SPEC §4, §7.1).

/** `customfield`: an admin-chosen text custom field; its source id is the field id. */
export type TextSourceType = 'summary' | 'description' | 'comment' | 'customfield';

interface BaseJob {
  v: 1;
  issueId: string;
  /** `propagation`: a copy found by the contamination trace; scanned as untrusted (U-8). */
  trigger: 'event' | 'backfill' | 'demo' | 'manual' | 'propagation';
  enqueuedAt: string;
}

export interface ScanTextJob extends BaseJob {
  kind: 'scan-text';
  sourceType: TextSourceType;
  /** 'summary' | 'description' | comment id. */
  sourceId: string;
  actorAccountId?: string;
  eventType?: string;
  forceClean?: boolean;
  flagOnly?: boolean;
}

export interface ScanAttachmentJob extends BaseJob {
  kind: 'scan-attachment';
  attachmentId: string;
  actorAccountId?: string;
}

/** Put the stored original back (SPEC §7.7); the actor was permission-checked by the resolver. */
export interface RestoreJob extends BaseJob {
  kind: 'restore';
  sourceKey: string;
  actorAccountId: string;
}

/** Mark a source reviewed (SPEC §7.7). */
export interface ConfirmJob extends BaseJob {
  kind: 'confirm';
  sourceKey: string;
  actorAccountId: string;
}

/** Look for copies of this issue's hidden content in other issues (UPGRADE U-8). */
export interface TraceJob extends BaseJob {
  kind: 'trace';
}

/** The issue was deleted in Jira: remove what the app stored for it (SPEC §7.10). */
export interface CleanupJob extends BaseJob {
  kind: 'cleanup';
}

/** One page of a backfill run (SPEC §7.9), on the backfill queue. */
export interface BackfillPageJob extends BaseJob {
  kind: 'backfill-page';
  runId: string;
  nextPageToken?: string;
}

export type Job =
  | ScanTextJob
  | ScanAttachmentJob
  | RestoreJob
  | ConfirmJob
  | TraceJob
  | CleanupJob
  | BackfillPageJob;

const TEXT_SOURCES: ReadonlySet<string> = new Set([
  'summary',
  'description',
  'comment',
  'customfield',
]);
const CUSTOM_FIELD_ID = /^customfield_\d{5,20}$/;

/** A source the panel may show or confirm: a text source key or `attachment:<id>`. */
export function parseReviewKey(
  key: unknown,
): { sourceType: TextSourceType | 'attachment'; sourceId: string } | undefined {
  if (typeof key === 'string' && key.length <= 100 && key.startsWith('attachment:')) {
    const sourceId = key.slice('attachment:'.length);
    return /^\d{1,20}$/.test(sourceId) ? { sourceType: 'attachment', sourceId } : undefined;
  }
  return parseSourceKey(key);
}

/** `description:description` → its parts; undefined for anything that is not a text source key. */
export function parseSourceKey(
  key: unknown,
): { sourceType: TextSourceType; sourceId: string } | undefined {
  if (typeof key !== 'string' || key.length > 100) return undefined;
  const sep = key.indexOf(':');
  const sourceType = key.slice(0, sep);
  const sourceId = key.slice(sep + 1);
  if (sep < 1 || !TEXT_SOURCES.has(sourceType) || sourceId.length === 0) return undefined;
  if (sourceType === 'customfield' && !CUSTOM_FIELD_ID.test(sourceId)) return undefined;
  return { sourceType: sourceType as TextSourceType, sourceId };
}

export type QueueName = 'scan' | 'attachment' | 'backfill';

export interface QueuedJob {
  job: Job;
  delayInSeconds?: number;
}

/** Where jobs go. Production pushes to Forge queues; tests collect them. */
export interface JobSink {
  push(queue: QueueName, jobs: QueuedJob[]): Promise<void>;
}

/** All work on one issue is serialized across queues (FR-IN-7). */
export const issueConcurrency = (issueId: string) => ({ key: `issue-${issueId}`, limit: 1 });

export const MAX_EVENTS_PER_PUSH = 50;
export const MAX_PUSH_BYTES = 200_000;

/** Split events into pushes of at most 50 events and 200 KB. */
export function batches<T>(events: readonly T[], size: (e: T) => number): T[][] {
  const out: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const e of events) {
    const n = size(e);
    if (
      current.length > 0 &&
      (current.length >= MAX_EVENTS_PER_PUSH || bytes + n > MAX_PUSH_BYTES)
    ) {
      out.push(current);
      current = [];
      bytes = 0;
    }
    current.push(e);
    bytes += n;
  }
  if (current.length > 0) out.push(current);
  return out;
}

const queues: Record<QueueName, Queue> = {
  scan: new Queue({ key: 'scan-queue' }),
  attachment: new Queue({ key: 'attachment-queue' }),
  backfill: new Queue({ key: 'backfill-queue' }),
};

export function toPushEvent(q: QueuedJob): PushEvent {
  const event: PushEvent = {
    body: q.job as unknown as Record<string, unknown>,
    concurrency: issueConcurrency(q.job.issueId),
  };
  if (q.delayInSeconds !== undefined) event.delayInSeconds = q.delayInSeconds;
  return event;
}

export const forgeSink: JobSink = {
  async push(queue, jobs) {
    const events = jobs.map(toPushEvent);
    for (const batch of batches(events, (e) => JSON.stringify(e).length)) {
      await queues[queue].push(batch);
    }
  },
};
