import { at, str } from '../jira/client';
import type { Clock } from '../lib/time';
import type { Settings } from '../storage/settings';
import type { JobSink, QueuedJob, TextSourceType } from './jobs';

// Intake (SPEC §7.2): turn a Jira product event into queued jobs. No content is read here.

export interface IntakeDeps {
  settings: Settings;
  sink: JobSink;
  clock: Clock;
  /** Fallback when the event payload has no project key. */
  projectKeyOf: (issueId: string) => Promise<string | undefined>;
}

export interface IntakeResult {
  queued: number;
  reason?: 'deleted' | 'not-protected' | 'no-relevant-change' | 'unsupported' | 'no-issue';
}

const TEXT_FIELDS: Record<string, TextSourceType> = {
  summary: 'summary',
  description: 'description',
};

/** Sources changed according to the changelog (FR-IN-5). */
function changedSources(event: unknown): TextSourceType[] {
  const items = at(event, 'changelog', 'items');
  if (!Array.isArray(items)) return [];
  const found = new Set<TextSourceType>();
  for (const item of items) {
    const name = str(at(item, 'fieldId')) ?? str(at(item, 'field')) ?? '';
    const source = TEXT_FIELDS[name.toLowerCase()];
    if (source) found.add(source);
  }
  return [...found];
}

export async function handleEvent(event: unknown, deps: IntakeDeps): Promise<IntakeResult> {
  const eventType = str(at(event, 'eventType')) ?? '';
  if (eventType === 'avi:jira:deleted:issue') {
    // Cleanup runs for every deleted issue: protection may have been turned off since.
    const deletedId = str(at(event, 'issue', 'id'));
    if (!deletedId) return { queued: 0, reason: 'no-issue' };
    await deps.sink.push('scan', [
      {
        job: {
          v: 1,
          kind: 'cleanup',
          issueId: deletedId,
          trigger: 'event',
          enqueuedAt: deps.clock(),
        },
      },
    ]);
    return { queued: 1, reason: 'deleted' };
  }

  const issueId = str(at(event, 'issue', 'id')) ?? str(at(event, 'attachment', 'issueId'));
  if (!issueId) return { queued: 0, reason: 'no-issue' };
  const projectKey =
    str(at(event, 'issue', 'fields', 'project', 'key')) ?? (await deps.projectKeyOf(issueId));
  if (!projectKey || !deps.settings.projects.includes(projectKey)) {
    return { queued: 0, reason: 'not-protected' };
  }

  const actor =
    str(at(event, 'atlassianId')) ??
    str(at(event, 'comment', 'author', 'accountId')) ??
    str(at(event, 'attachment', 'author', 'accountId'));
  const base = { v: 1 as const, issueId, trigger: 'event' as const, enqueuedAt: deps.clock() };
  const withActor = actor ? { actorAccountId: actor } : {};

  if (eventType === 'avi:jira:created:attachment') {
    const attachmentId = str(at(event, 'attachment', 'id'));
    if (!attachmentId) return { queued: 0, reason: 'unsupported' };
    await deps.sink.push('attachment', [
      { job: { ...base, ...withActor, kind: 'scan-attachment', attachmentId } },
    ]);
    return { queued: 1 };
  }

  let sources: { sourceType: TextSourceType; sourceId: string }[];
  if (eventType === 'avi:jira:created:issue') {
    sources = [
      { sourceType: 'summary', sourceId: 'summary' },
      { sourceType: 'description', sourceId: 'description' },
    ];
  } else if (eventType === 'avi:jira:updated:issue') {
    sources = changedSources(event).map((s) => ({ sourceType: s, sourceId: s }));
    if (sources.length === 0) return { queued: 0, reason: 'no-relevant-change' };
  } else if (eventType === 'avi:jira:commented:issue') {
    const commentId = str(at(event, 'comment', 'id'));
    if (!commentId) return { queued: 0, reason: 'unsupported' };
    sources = [{ sourceType: 'comment', sourceId: commentId }];
  } else {
    return { queued: 0, reason: 'unsupported' };
  }

  const jobs: QueuedJob[] = sources.map((s) => ({
    job: { ...base, ...withActor, kind: 'scan-text', eventType, ...s },
  }));
  await deps.sink.push('scan', jobs);
  return { queued: jobs.length };
}
