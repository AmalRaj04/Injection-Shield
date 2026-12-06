import { describe, expect, it } from 'vitest';
import { defaultSettings, type Settings } from '../storage/settings';
import { withDevOverride } from './config';
import { handleEvent } from './intake';
import { batches, toPushEvent, type JobSink, type QueuedJob, type QueueName } from './jobs';

const NOW = '2026-12-10T08:00:00.000Z';

function collector(): { sink: JobSink; pushed: [QueueName, QueuedJob[]][] } {
  const pushed: [QueueName, QueuedJob[]][] = [];
  return { sink: { push: async (q, jobs) => void pushed.push([q, jobs]) }, pushed };
}

const protectedSettings: Settings = { ...defaultSettings(), projects: ['SHLD'] };
const issue = { id: '10014', key: 'SHLD-15', fields: { project: { key: 'SHLD', id: '10000' } } };

async function run(
  event: unknown,
  settings = protectedSettings,
  projectKeyOf: (issueId: string) => Promise<string | undefined> = async () => 'SHLD',
) {
  const c = collector();
  const result = await handleEvent(event, {
    settings,
    sink: c.sink,
    clock: () => NOW,
    projectKeyOf,
  });
  return { result, pushed: c.pushed };
}

describe('handleEvent (SPEC §7.2)', () => {
  it('queues summary and description for a new request', async () => {
    const { result, pushed } = await run({
      eventType: 'avi:jira:created:issue',
      issue,
      atlassianId: 'c1',
    });
    expect(result).toEqual({ queued: 2 });
    expect(pushed).toEqual([
      [
        'scan',
        [
          {
            job: {
              v: 1,
              issueId: '10014',
              trigger: 'event',
              enqueuedAt: NOW,
              actorAccountId: 'c1',
              kind: 'scan-text',
              eventType: 'avi:jira:created:issue',
              sourceType: 'summary',
              sourceId: 'summary',
            },
          },
          {
            job: expect.objectContaining({
              sourceType: 'description',
              sourceId: 'description',
            }) as QueuedJob['job'],
          },
        ],
      ],
    ]);
  });

  it('queues a comment with its author as actor', async () => {
    const { pushed } = await run({
      eventType: 'avi:jira:commented:issue',
      issue,
      comment: { id: '10001', author: { accountId: 'c2' } },
    });
    expect(pushed[0]?.[1][0]?.job).toMatchObject({
      sourceType: 'comment',
      sourceId: '10001',
      actorAccountId: 'c2',
    });
  });

  it('rescans updates only when summary or description changed (FR-IN-5)', async () => {
    const update = (items: unknown[]) => ({
      eventType: 'avi:jira:updated:issue',
      issue,
      changelog: { items },
    });
    expect((await run(update([{ field: 'status' }, { field: 'labels' }]))).result).toEqual({
      queued: 0,
      reason: 'no-relevant-change',
    });
    const { pushed } = await run(
      update([{ fieldId: 'description' }, { field: 'Summary' }, { field: 'summary' }]),
    );
    expect(pushed[0]?.[1].map((j) => j.job.kind === 'scan-text' && j.job.sourceType)).toEqual([
      'description',
      'summary',
    ]);
    expect((await run({ eventType: 'avi:jira:updated:issue', issue })).result.reason).toBe(
      'no-relevant-change',
    );
  });

  it('queues attachments on the attachment queue', async () => {
    const { pushed } = await run({
      eventType: 'avi:jira:created:attachment',
      attachment: { id: '10002', issueId: '10014', author: { accountId: 'c1' } },
    });
    expect(pushed).toEqual([
      [
        'attachment',
        [
          {
            job: expect.objectContaining({
              kind: 'scan-attachment',
              attachmentId: '10002',
              actorAccountId: 'c1',
            }) as QueuedJob['job'],
          },
        ],
      ],
    ]);
    expect(
      (await run({ eventType: 'avi:jira:created:attachment', attachment: { issueId: '1' } })).result
        .reason,
    ).toBe('unsupported');
  });

  it('ignores unprotected projects, deletions, unknown events and missing ids', async () => {
    expect(
      (await run({ eventType: 'avi:jira:created:issue', issue }, defaultSettings())).result.reason,
    ).toBe('not-protected');
    expect((await run({ eventType: 'avi:jira:deleted:issue', issue })).result.reason).toBe(
      'deleted',
    );
    expect((await run({ eventType: 'avi:jira:viewed:issue', issue })).result.reason).toBe(
      'unsupported',
    );
    expect(
      (await run({ eventType: 'avi:jira:commented:issue', issue, comment: {} })).result.reason,
    ).toBe('unsupported');
    expect((await run({ eventType: 'avi:jira:created:issue' })).result.reason).toBe('no-issue');
  });

  it('looks up the project when the payload lacks it', async () => {
    const lookedUp: string[] = [];
    const { result } = await run(
      { eventType: 'avi:jira:created:issue', issue: { id: '5' } },
      protectedSettings,
      async (id) => (lookedUp.push(id), 'SHLD'),
    );
    expect(result.queued).toBe(2);
    expect(lookedUp).toEqual(['5']);
    expect(
      (
        await run(
          { eventType: 'avi:jira:created:issue', issue: { id: '5' } },
          protectedSettings,
          async () => undefined,
        )
      ).result.reason,
    ).toBe('not-protected');
  });
});

describe('jobs', () => {
  it('splits pushes at 50 events or 200 KB', () => {
    expect(batches(Array(120).fill(1), () => 10).map((b) => b.length)).toEqual([50, 50, 20]);
    expect(batches([1, 2, 3], () => 150_000).map((b) => b.length)).toEqual([1, 1, 1]);
    expect(batches([], () => 1)).toEqual([]);
  });

  it('serializes every job on its issue concurrency key', () => {
    const job = {
      v: 1 as const,
      issueId: '7',
      trigger: 'event' as const,
      enqueuedAt: NOW,
      kind: 'scan-text' as const,
      sourceType: 'comment' as const,
      sourceId: '1',
    };
    expect(toPushEvent({ job })).toEqual({ body: job, concurrency: { key: 'issue-7', limit: 1 } });
    expect(toPushEvent({ job, delayInSeconds: 5 }).delayInSeconds).toBe(5);
  });
});

describe('withDevOverride', () => {
  it('applies Forge variables only while no projects are stored', () => {
    const base = defaultSettings();
    expect(withDevOverride(base, {})).toBe(base);
    expect(withDevOverride(base, { SHIELD_DEV_PROJECTS: ' shld, it ,bad key' })).toMatchObject({
      projects: ['SHLD', 'IT'],
      mode: 'clean',
    });
    expect(
      withDevOverride(base, { SHIELD_DEV_PROJECTS: 'SHLD', SHIELD_DEV_MODE: 'flag-only' }).mode,
    ).toBe('flag-only');
    expect(withDevOverride(protectedSettings, { SHIELD_DEV_PROJECTS: 'OTHER' })).toBe(
      protectedSettings,
    );
  });
});
