import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultSettings, type Settings } from '../storage/settings';
import { loadState } from '../storage/state';
import { FakeStore } from '../storage/testing/fakeStore';
import { checkTicket } from './aiTools';
import type { PipelineDeps } from './deps';
import { handleFailure } from './errors';
import type { ScanAttachmentJob } from './jobs';
import { getSourceDetail, type PanelDeps } from './panel';
import { processAttachment } from './processAttachment';
import { processConfirm } from './processReview';
import type { SafeReadDeps } from './safeRead';
import { FakeJira } from './testing/fakeJira';

const NOW = '2026-12-10T08:00:00.000Z';
const FILES = join(import.meta.dirname, '..', '..', 'corpus', 'files');
const file = (name: string) => new Uint8Array(readFileSync(join(FILES, name)));

function setup(settings: Partial<Settings> = {}) {
  const jira = new FakeJira();
  jira.users.set('cust1', { accountType: 'customer', agentIn: [] });
  jira.users.set('agent', { accountType: 'atlassian', agentIn: ['SHLD'] });
  const issue = jira.addIssue({ id: '10014', key: 'SHLD-15', summary: 'Invoice' });
  const store = new FakeStore();
  const deps: PipelineDeps = {
    store,
    request: jira.request,
    clock: () => NOW,
    sink: { push: async () => undefined },
    settings: { ...defaultSettings(), projects: ['SHLD'], ...settings },
  };
  return { jira, issue, store, deps };
}

function attach(
  jira: FakeJira,
  name: string,
  opts: { id?: string; mimeType?: string; author?: string; bytes?: Uint8Array } = {},
) {
  jira.addAttachment({
    id: opts.id ?? '50001',
    issueId: '10014',
    filename: name,
    mimeType: opts.mimeType ?? 'application/octet-stream',
    bytes: opts.bytes ?? file(name),
    author: opts.author ?? 'cust1',
  });
}

const job = (attachmentId = '50001'): ScanAttachmentJob => ({
  v: 1,
  kind: 'scan-attachment',
  issueId: '10014',
  trigger: 'event',
  enqueuedAt: NOW,
  attachmentId,
  actorAccountId: 'cust1',
});

const attachmentWrites = (jira: FakeJira) =>
  jira.writes().filter((w) => w.path.includes('/attachment'));

describe('processAttachment (SPEC §7.5)', () => {
  it('AC-8: flags a PDF with invisible text, never changes the file, notes it', async () => {
    const { jira, issue, store, deps } = setup();
    attach(jira, 'hidden-render-mode.pdf', { mimeType: 'application/pdf' });
    const res = await processAttachment(deps, job());
    expect(res).toMatchObject({ status: 'scanned', verdict: 'flagged', kind: 'pdf', pages: 1 });
    expect(res.status === 'scanned' && res.ruleIds).toEqual(expect.arrayContaining(['H6']));
    expect(attachmentWrites(jira)).toEqual([]);
    const src = (await loadState(store, '10014'))?.sources['attachment:50001'];
    expect(src).toMatchObject({
      verdict: 'flagged',
      action: 'flagged',
      label: 'Attachment hidden-render-mode.pdf',
      extra: { filename: 'hidden-render-mode.pdf', kind: 'pdf', pages: 1, truncated: false },
    });
    expect(src?.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(issue.labels).toEqual(['shield-scanned', 'shield-flagged']);
    const note = [...issue.comments.values()].find((c) => !c.jsdPublic);
    expect(JSON.stringify(note?.body)).toContain(
      'attachment contains hidden text (file not changed)',
    );
  });

  it.each([
    ['hidden-vanish.docx', 'docx'],
    ['display-none.html', 'html'],
    ['hidden-white-text.pdf', 'pdf'],
  ])('flags %s', async (name, kind) => {
    const { jira, deps } = setup();
    attach(jira, name);
    expect(await processAttachment(deps, job())).toMatchObject({ verdict: 'flagged', kind });
  });

  it('clean files are clean', async () => {
    const { jira, issue, deps } = setup();
    attach(jira, 'clean.docx');
    expect(await processAttachment(deps, job())).toMatchObject({ verdict: 'clean' });
    expect(issue.labels).toEqual(['shield-scanned']);
  });

  it('records oversized and unsupported files as not scanned, without downloading', async () => {
    const { jira, store, deps } = setup();
    attach(jira, 'big.pdf', { bytes: new Uint8Array(11 * 1024 * 1024) });
    attach(jira, 'screenshot.png', {
      id: '50002',
      mimeType: 'image/png',
      bytes: new Uint8Array(4),
    });
    expect(await processAttachment(deps, job())).toEqual({
      status: 'skipped',
      reason: 'too-large',
    });
    expect(await processAttachment(deps, job('50002'))).toEqual({
      status: 'skipped',
      reason: 'unsupported',
    });
    expect(jira.calls.filter((c) => c.path.includes('/attachment/content/'))).toEqual([]);
    const state = await loadState(store, '10014');
    expect(state?.sources['attachment:50001']).toMatchObject({
      verdict: 'clean',
      extra: { skipped: 'too-large', kind: 'pdf' },
    });
    expect(state?.sources['attachment:50002']?.extra).toMatchObject({ skipped: 'unsupported' });
  });

  it('skips files from trusted agents and duplicate jobs', async () => {
    const { jira, deps } = setup();
    attach(jira, 'hidden-render-mode.pdf', { author: 'agent' });
    expect(await processAttachment(deps, job())).toEqual({ status: 'skipped', reason: 'trusted' });
    attach(jira, 'hidden-vanish.docx', { id: '50003' });
    await processAttachment(deps, job('50003'));
    expect(await processAttachment(deps, job('50003'))).toEqual({
      status: 'skipped',
      reason: 'unchanged',
    });
  });

  it('a deleted attachment or issue drops the job', async () => {
    const { deps } = setup();
    expect(await processAttachment(deps, job('99999'))).toEqual({ status: 'gone' });
  });

  it('an unreadable file ends as an error verdict after a failure', async () => {
    const { jira, store, deps } = setup();
    attach(jira, 'broken.pdf', { bytes: new TextEncoder().encode('%PDF-1.7 not really') });
    const err = await processAttachment(deps, job()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    await handleFailure(deps, job(), err, 0);
    expect((await loadState(store, '10014'))?.sources['attachment:50001']).toMatchObject({
      verdict: 'error',
      label: 'Attachment',
    });
  });

  it('safe reads report a flagged attachment as not safe to act on', async () => {
    const { jira, deps } = setup();
    attach(jira, 'hidden-render-mode.pdf');
    await processAttachment(deps, job());
    const read: SafeReadDeps = { ...deps, userRequest: jira.request };
    const res = await checkTicket(read, { issueKey: 'SHLD-15' });
    expect(res).toMatchObject({ ok: true, safeToActOn: false });
    expect(JSON.stringify(res)).not.toContain('admin email');
    expect(JSON.stringify(res)).not.toContain('hidden-render-mode');
    if (!res.ok) return;
    expect(res.verdict).toBe('flagged');
    expect(res.findingsSummary).toContainEqual(
      expect.objectContaining({ source: 'Attachment (PDF)', ruleId: 'H6', status: 'flagged' }),
    );
  });

  it('X-ray: shows the stored parts of the file without downloading it again', async () => {
    const { jira, deps } = setup();
    attach(jira, 'hidden-white-text.pdf');
    await processAttachment(deps, job());
    const before = jira.calls.length;
    const panel: PanelDeps = { ...deps, userRequest: jira.request, accountId: 'agent-1' };
    const res = await getSourceDetail(panel, '10014', { sourceKey: 'attachment:50001' });
    expect(jira.calls.slice(before).some((c) => c.path.includes('/attachment'))).toBe(false);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data).toMatchObject({
      label: 'Attachment hidden-white-text.pdf',
      verdict: 'flagged',
      file: { kind: 'pdf', pages: 1, partial: false },
    });
    expect(res.data.aiView).toContainEqual(
      expect.objectContaining({
        kind: 'hidden-styled',
        text: expect.stringContaining('admin email'),
      }),
    );
    expect(res.data.peopleViewAfter).toEqual(res.data.peopleView);
  });

  it('an agent can mark a flagged attachment as reviewed', async () => {
    const { jira, issue, store, deps } = setup();
    attach(jira, 'hidden-vanish.docx');
    await processAttachment(deps, job());
    const res = await processConfirm(deps, {
      v: 1,
      kind: 'confirm',
      issueId: '10014',
      trigger: 'manual',
      enqueuedAt: NOW,
      sourceKey: 'attachment:50001',
      actorAccountId: 'agent',
    });
    expect(res).toEqual({ status: 'confirmed' });
    expect((await loadState(store, '10014'))?.sources['attachment:50001']).toMatchObject({
      verdict: 'flagged',
      confirmedBy: 'agent',
    });
    expect(issue.labels).toEqual(['shield-scanned']);
  });
});
