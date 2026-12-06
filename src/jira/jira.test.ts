import type { APIResponse, RequestInit, Route } from '@forge/api';
import { describe, expect, it } from 'vitest';
import { buildInternalNote, noteSummary } from './adfTemplates';
import { downloadAttachment, getAttachmentMeta } from './attachments';
import {
  at,
  classifyError,
  classifyStatus,
  JiraError,
  jiraJson,
  retryDelaySeconds,
  type JiraRequest,
} from './client';
import { createInternalNote, getComment, updateComment } from './comments';
import {
  createIssue,
  getIssueForScan,
  getProject,
  updateIssueFields,
  updateLabels,
} from './issues';
import { isProjectAgent, userHasPermission } from './permissions';
import { getShieldProperty, putShieldProperty } from './properties';
import { searchJql } from './search';
import { getAccountType } from './users';

interface Call {
  path: string;
  method: string;
  body?: unknown;
}

/** A requestJira stand-in that records calls and replies with queued responses. */
function fakeJira(...replies: (Response | Error)[]): { request: JiraRequest; calls: Call[] } {
  const calls: Call[] = [];
  const request: JiraRequest = async (path: Route, init?: RequestInit) => {
    const call: Call = { path: path.value, method: init?.method ?? 'GET' };
    if (typeof init?.body === 'string') call.body = JSON.parse(init.body) as unknown;
    calls.push(call);
    const next = replies.shift() ?? new Response(null, { status: 204 });
    if (next instanceof Error) throw next;
    return next as APIResponse;
  };
  return { request, calls };
}

const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const status = (code: number, headers: Record<string, string> = {}) =>
  new Response('{"errorMessages":["secret detail"]}', { status: code, headers });

describe('classification (SPEC §7.8)', () => {
  it.each([
    [200, 'ok'],
    [204, 'ok'],
    [429, 'retry'],
    [502, 'retry'],
    [503, 'retry'],
    [504, 'retry'],
    [404, 'gone'],
    [403, 'forbidden'],
    [400, 'invalid'],
    [401, 'fatal'],
    [500, 'fatal'],
    [409, 'fatal'],
  ])('%i → %s', (code, kind) => {
    expect(classifyStatus(code)).toBe(kind);
  });

  it('throws JiraError with Retry-After seconds and no body text', async () => {
    const { request } = fakeJira(status(429, { 'Retry-After': '12' }));
    const err = await jiraJson(request, { value: '/x' } as Route).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(JiraError);
    expect(err).toMatchObject({ kind: 'retry', status: 429, retryAfterHeader: 12 });
    expect(String(err)).not.toContain('secret detail');
  });

  it('ignores HTTP-date Retry-After values and uses the schedule', async () => {
    const { request } = fakeJira(status(503, { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' }));
    const err = (await jiraJson(request, { value: '/x' } as Route).catch(
      (e: unknown) => e,
    )) as JiraError;
    expect(err.retryAfterHeader).toBeUndefined();
    expect([0, 1, 2, 3, 4, 9, -1].map((a) => retryDelaySeconds(undefined, a))).toEqual([
      5, 15, 45, 120, 300, 300, 5,
    ]);
    expect(retryDelaySeconds(12, 3)).toBe(12);
  });

  it('treats network errors as retryable and bad JSON as fatal', async () => {
    const net = fakeJira(new Error('socket hang up'));
    await expect(jiraJson(net.request, { value: '/x' } as Route)).rejects.toMatchObject({
      kind: 'retry',
      status: 0,
    });
    const bad = fakeJira(new Response('not json', { status: 200 }));
    await expect(jiraJson(bad.request, { value: '/x' } as Route)).rejects.toMatchObject({
      kind: 'fatal',
    });
  });

  it('classifies thrown errors, including KVS rate limiting', () => {
    expect(classifyError(new JiraError('gone', 404))).toEqual({ kind: 'gone' });
    expect(classifyError(new JiraError('retry', 429, 7))).toEqual({
      kind: 'retry',
      retryAfterHeader: 7,
    });
    expect(classifyError({ code: 'TOO_MANY_REQUESTS' })).toEqual({ kind: 'retry' });
    expect(classifyError({ responseDetails: { status: 429 } })).toEqual({ kind: 'retry' });
    expect(classifyError(new Error('boom'))).toEqual({ kind: 'fatal' });
    expect(classifyError(null)).toEqual({ kind: 'fatal' });
  });

  it('narrows untyped JSON safely', () => {
    expect(at({ a: [{ b: 1 }] }, 'a', 0, 'b')).toBe(1);
    expect(at({ a: 1 }, 'a', 'b')).toBeUndefined();
    expect(at([1], 'x')).toBeUndefined();
  });
});

describe('issues', () => {
  it('reads the fields a scan needs', async () => {
    const { request, calls } = fakeJira(
      ok({
        id: '10014',
        key: 'SHLD-15',
        fields: {
          summary: 'V1 portal',
          description: { type: 'doc', version: 1, content: [] },
          labels: ['a', 7],
          reporter: { accountId: 'r1' },
          project: { id: '10000', key: 'SHLD' },
        },
      }),
      ok({ id: '1', fields: {} }),
    );
    expect(await getIssueForScan(request, '10014')).toEqual({
      id: '10014',
      key: 'SHLD-15',
      projectId: '10000',
      projectKey: 'SHLD',
      summary: 'V1 portal',
      description: { type: 'doc', version: 1, content: [] },
      labels: ['a'],
      reporterAccountId: 'r1',
    });
    expect(calls[0]?.path).toBe(
      '/rest/api/3/issue/10014?fields=summary%2Cdescription%2Clabels%2Creporter%2Cproject',
    );
    expect(await getIssueForScan(request, '1')).toMatchObject({
      description: null,
      labels: [],
      key: '',
    });
  });

  it('writes fields and labels without notifications', async () => {
    const { request, calls } = fakeJira(
      new Response(null, { status: 204 }),
      new Response(null, { status: 204 }),
    );
    await updateIssueFields(request, '7', { description: { type: 'doc' } });
    await updateLabels(request, '7', ['shield-scanned'], ['shield-error']);
    await updateLabels(request, '7', [], []);
    expect(calls).toEqual([
      {
        path: '/rest/api/3/issue/7?notifyUsers=false',
        method: 'PUT',
        body: { fields: { description: { type: 'doc' } } },
      },
      {
        path: '/rest/api/3/issue/7?notifyUsers=false',
        method: 'PUT',
        body: { update: { labels: [{ add: 'shield-scanned' }, { remove: 'shield-error' }] } },
      },
    ]);
  });

  it('reads project types and creates issues', async () => {
    const { request, calls } = fakeJira(
      ok({
        id: '10000',
        key: 'SHLD',
        projectTypeKey: 'service_desk',
        issueTypes: [{ id: '1', subtask: true }, { id: '2' }],
      }),
      ok({ id: '99', key: 'SHLD-99' }, 201),
    );
    expect(await getProject(request, 'SHLD')).toEqual({
      id: '10000',
      key: 'SHLD',
      projectTypeKey: 'service_desk',
      issueTypeIds: ['2'],
    });
    expect(
      await createIssue(request, {
        projectId: '10000',
        issueTypeId: '2',
        summary: 's',
        description: null,
        labels: ['shield-demo'],
      }),
    ).toEqual({ id: '99', key: 'SHLD-99' });
    expect(calls[1]).toMatchObject({ path: '/rest/api/3/issue', method: 'POST' });
    expect(at(calls[1]?.body, 'fields', 'labels')).toEqual(['shield-demo']);
  });
});

describe('comments', () => {
  it('reads, updates silently, and creates internal notes', async () => {
    const { request, calls } = fakeJira(
      ok({
        id: '10001',
        body: { type: 'doc' },
        author: { accountId: 'c1', displayName: 'Ann' },
        jsdPublic: true,
      }),
      new Response(null, { status: 200 }),
      ok({ id: '10004', jsdPublic: false }, 201),
    );
    expect(await getComment(request, '1', '10001')).toEqual({
      id: '10001',
      body: { type: 'doc' },
      authorAccountId: 'c1',
      authorDisplayName: 'Ann',
      jsdPublic: true,
    });
    await updateComment(request, '1', '10001', { type: 'doc' });
    expect(await createInternalNote(request, '1', { type: 'doc' })).toBe('10004');
    expect(calls.map((c) => [c.method, c.path])).toEqual([
      ['GET', '/rest/api/3/issue/1/comment/10001'],
      ['PUT', '/rest/api/3/issue/1/comment/10001?notifyUsers=false'],
      ['POST', '/rest/api/3/issue/1/comment'],
    ]);
    expect(calls[2]?.body).toMatchObject({
      properties: [{ key: 'sd.public.comment', value: { internal: true } }],
    });
  });
});

describe('attachments', () => {
  it('reads metadata and downloads bytes within the cap', async () => {
    const { request, calls } = fakeJira(
      ok({ id: '10000', filename: 'a.txt', size: 5, mimeType: 'text/plain' }),
      new Response('hello', { status: 200 }),
      new Response('x'.repeat(20), { status: 200, headers: { 'Content-Length': '20' } }),
      new Response('y'.repeat(20), { status: 200 }),
    );
    expect(await getAttachmentMeta(request, '10000')).toEqual({
      id: '10000',
      filename: 'a.txt',
      size: 5,
      mimeType: 'text/plain',
    });
    expect(
      new TextDecoder().decode((await downloadAttachment(request, '10000', 10)) as Uint8Array),
    ).toBe('hello');
    expect(await downloadAttachment(request, '10000', 10)).toBe('too-large');
    expect(await downloadAttachment(request, '10000', 10)).toBe('too-large');
    expect(calls[1]?.path).toBe('/rest/api/3/attachment/content/10000');
  });
});

describe('users and permissions', () => {
  it('returns account types and treats missing accounts as undefined', async () => {
    const { request } = fakeJira(ok({ accountType: 'customer' }), status(404), status(403));
    expect(await getAccountType(request, '557058:x')).toBe('customer');
    expect(await getAccountType(request, 'gone')).toBeUndefined();
    await expect(getAccountType(request, 'x')).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('checks agents with the permission search (V-5)', async () => {
    const { request, calls } = fakeJira(ok([{ accountId: 'a' }]), ok([]), ok({}));
    expect(await isProjectAgent(request, 'a', 'SHLD')).toBe(true);
    expect(await isProjectAgent(request, 'b', 'SHLD')).toBe(false);
    expect(await isProjectAgent(request, 'c', 'SHLD')).toBe(false);
    expect(calls[0]?.path).toBe(
      '/rest/api/3/user/permission/search?permissions=WORK_ON_ISSUES&projectKey=SHLD&accountId=a&maxResults=1',
    );
  });

  it('checks the calling user’s permissions', async () => {
    const { request, calls } = fakeJira(
      ok({ permissions: { EDIT_ISSUES: { havePermission: true } } }),
      ok({ permissions: { ADMINISTER: { havePermission: false } } }),
    );
    expect(await userHasPermission(request, 'EDIT_ISSUES', { issueId: '10014' })).toBe(true);
    expect(await userHasPermission(request, 'ADMINISTER')).toBe(false);
    expect(calls.map((c) => c.path)).toEqual([
      '/rest/api/3/mypermissions?permissions=EDIT_ISSUES&issueId=10014',
      '/rest/api/3/mypermissions?permissions=ADMINISTER',
    ]);
  });
});

describe('issue property and search', () => {
  it('puts and gets the shield property', async () => {
    const value = {
      status: 'scanned' as const,
      verdict: 'cleaned' as const,
      tiers: ['H' as const],
      findingCount: 2,
      scannedAt: '2026-12-10T08:00:00Z',
      engineVersion: '0.1.0',
      sources: 1,
    };
    const { request, calls } = fakeJira(
      new Response(null, { status: 200 }),
      ok({ key: 'injection-shield', value }),
      status(404),
    );
    await putShieldProperty(request, '7', value);
    expect(await getShieldProperty(request, '7')).toEqual(value);
    expect(await getShieldProperty(request, '8')).toBeUndefined();
    expect(calls[0]).toEqual({
      path: '/rest/api/3/issue/7/properties/injection-shield',
      method: 'PUT',
      body: value,
    });
  });

  it('pages JQL search results', async () => {
    const { request, calls } = fakeJira(
      ok({ issues: [{ id: '1', key: 'SHLD-1', fields: { summary: 's' } }], nextPageToken: 't2' }),
      ok({}),
    );
    const q = { jql: 'project = SHLD', fields: ['summary'], maxResults: 50 };
    expect(await searchJql(request, q)).toEqual({
      issues: [{ id: '1', key: 'SHLD-1', fields: { summary: 's' } }],
      nextPageToken: 't2',
    });
    expect(await searchJql(request, { ...q, nextPageToken: 't2' })).toEqual({ issues: [] });
    expect(calls[1]).toMatchObject({
      path: '/rest/api/3/search/jql',
      method: 'POST',
      body: { nextPageToken: 't2' },
    });
  });
});

describe('internal note template (SPEC §9.1)', () => {
  it('lists one line per source and never includes payload text', () => {
    const note = buildInternalNote([
      { label: 'Description', summary: noteSummary.hiddenTextRemoved(53) },
      { label: 'Comment by Ann', summary: noteSummary.instructionFound() },
    ]);
    const json = JSON.stringify(note);
    expect(note.content[0]).toMatchObject({ type: 'panel', attrs: { panelType: 'warning' } });
    expect(json).toContain('Description: hidden text removed (53 characters)');
    expect(json).toContain('Comment by Ann: instruction-like text found (not changed)');
    expect(json).toContain('Note for AI assistants');
    expect([
      noteSummary.hiddenTextFlagOnly(),
      noteSummary.attachmentHiddenText(),
      noteSummary.restored(),
    ]).toEqual([
      'hidden text found (flag-only mode, not changed)',
      'attachment contains hidden text (file not changed)',
      'original restored by an agent (accepted risk)',
    ]);
    expect(noteSummary.externalImageRemoved('e.example')).toBe(
      'external image removed (e.example)',
    );
    expect(noteSummary.linkRemoved('e.example')).toBe('link removed (e.example)');
  });
});
