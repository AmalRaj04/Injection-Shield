import { Queue, type PushEvent } from '@forge/events';

// Job types and queues (SPEC §4, §7.1).

export type TextSourceType = 'summary' | 'description' | 'comment';

interface BaseJob {
  v: 1;
  issueId: string;
  trigger: 'event' | 'backfill' | 'demo' | 'manual';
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

export type Job = ScanTextJob | ScanAttachmentJob;

export type QueueName = 'scan' | 'attachment';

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
