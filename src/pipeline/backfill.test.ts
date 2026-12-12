import { describe, expect, it } from 'vitest';
import { listAuditEvents } from '../storage/audit';
import { defaultSettings } from '../storage/settings';
import { FakeStore } from '../storage/testing/fakeStore';
import type { AdminDeps } from './admin';
import {
  cancelBackfill,
  getBackfill,
  MAX_ISSUES,
  processBackfillPage,
  startBackfill,
} from './backfill';
import type { BackfillPageJob, QueuedJob, QueueName, ScanTextJob } from './jobs';
import { FakeJira } from './testing/fakeJira';

const NOW = '2026-12-12T08:00:00.000Z';

function setup(issues = 3) {
  const jira = new FakeJira();
  for (let i = 0; i < issues; i++) {
    jira.addIssue({ id: String(10000 + i), key: `SHLD-${i + 1}` });
  }
  jira.addIssue({ id: '20000', key: 'OPS-1', projectKey: 'OPS' });
  jira.addComment('10000', { id: '501', body: null, authorAccountId: 'c', authorName: 'c' });
  jira.addAttachment({
    id: '901',
    issueId: '10001',
    filename: 'a.pdf',
    mimeType: 'application/pdf',
    bytes: new Uint8Array(1),
  });
  const store = new FakeStore();
  const pushed: { queue: QueueName; jobs: QueuedJob[] }[] = [];
  const deps: AdminDeps = {
    store,
    request: jira.request,
    clock: () => NOW,
    sink: { push: async (queue, jobs) => void pushed.push({ queue, jobs }) },
    settings: { ...defaultSettings(), projects: ['SHLD'] },
    userRequest: jira.request,
    accountId: 'admin-1',
  };
  const jobsOn = (queue: QueueName) =>
    pushed.filter((p) => p.queue === queue).flatMap((p) => p.jobs);
  /** Run queued backfill pages until none are left. */
  const drain = async () => {
    for (let n = 0; n < 50; n++) {
      const next = jobsOn('backfill')[n];
      if (!next) return;
      await processBackfillPage(deps, next.job as BackfillPageJob);
    }
  };
  return { jira, store, deps, pushed, jobsOn, drain };
}

describe('backfill (SPEC §7.9)', () => {
  it('validates the request', async () => {
    const { deps } = setup();
    for (const bad of [
      undefined,
      { projectKey: 'shld', days: 7 },
      { projectKey: 'OPS', days: 7 },
      { projectKey: 'SHLD', days: 0 },
      { projectKey: 'SHLD', days: 31 },
      { projectKey: 'SHLD', days: 2.5 },
    ]) {
      expect(await startBackfill(deps, bad)).toMatchObject({
        ok: false,
        error: { code: 'invalid-input' },
      });
    }
  });

  it('queues flag-only scans for every text source and attachment of recent tickets', async () => {
    const s = setup();
    const res = await startBackfill(s.deps, { projectKey: 'SHLD', days: 7 });
    expect(res).toMatchObject({
      ok: true,
      data: { status: 'running', projectKey: 'SHLD', clean: false },
    });
    await s.drain();

    expect(s.jira.jqlQueries).toEqual([
      'project = "SHLD" AND updated >= -7d ORDER BY updated DESC',
    ]);
    const scans = s.jobsOn('scan').map((q) => q.job as ScanTextJob);
    expect(scans).toHaveLength(7);
    expect(
      scans.every((j) => j.trigger === 'backfill' && j.flagOnly === true && !j.forceClean),
    ).toBe(true);
    expect(scans.filter((j) => j.sourceType === 'comment').map((j) => j.sourceId)).toEqual(['501']);
    expect(s.jobsOn('attachment').map((q) => q.job)).toEqual([
      expect.objectContaining({ kind: 'scan-attachment', issueId: '10001', attachmentId: '901' }),
    ]);
    expect(scans.some((j) => j.issueId === '20000')).toBe(false);

    const run = await getBackfill(s.deps);
    expect(run).toMatchObject({
      ok: true,
      data: { status: 'done', pages: 1, issues: 3, jobsQueued: 8, capped: false },
    });
    expect((await listAuditEvents(s.store)).items[0]?.value).toMatchObject({
      type: 'backfill-start',
      details: { projectKey: 'SHLD', days: 7, clean: false },
    });
  });

  it('cleans when asked, pages through results and stops at the issue cap', async () => {
    const s = setup(MAX_ISSUES + 20);
    await startBackfill(s.deps, { projectKey: 'SHLD', days: 30, clean: true });
    await s.drain();
    const run = await getBackfill(s.deps);
    expect(run).toMatchObject({
      ok: true,
      data: { status: 'done', pages: 10, issues: MAX_ISSUES, capped: true },
    });
    const scans = s.jobsOn('scan').map((q) => q.job as ScanTextJob);
    expect(scans.every((j) => j.forceClean === true && !j.flagOnly)).toBe(true);
  });

  it('refuses a second run while one is running, and stops after cancel', async () => {
    const s = setup(120);
    await startBackfill(s.deps, { projectKey: 'SHLD', days: 7 });
    expect(await startBackfill(s.deps, { projectKey: 'SHLD', days: 7 })).toMatchObject({
      ok: false,
    });
    await processBackfillPage(s.deps, s.jobsOn('backfill')[0]?.job as BackfillPageJob);
    expect(await cancelBackfill(s.deps)).toMatchObject({
      ok: true,
      data: { status: 'cancelled', issues: 50 },
    });
    expect(
      await processBackfillPage(s.deps, s.jobsOn('backfill')[1]?.job as BackfillPageJob),
    ).toEqual({
      status: 'cancelled',
      issues: 0,
    });
    expect(s.jobsOn('scan')).toHaveLength(101); // 50 tickets × 2 + one comment
    expect((await listAuditEvents(s.store)).items.map((i) => i.value.type)).toContain(
      'backfill-cancel',
    );
  });
});
