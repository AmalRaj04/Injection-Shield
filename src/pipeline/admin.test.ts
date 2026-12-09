import type { APIResponse, Route } from '@forge/api';
import { describe, expect, it } from 'vitest';
import type { JiraRequest } from '../jira/client';
import { listAuditEvents } from '../storage/audit';
import { writeScanRecord, type ScanRecord } from '../storage/records';
import { defaultSettings, loadSettings } from '../storage/settings';
import { FakeStore } from '../storage/testing/fakeStore';
import {
  aggregate,
  getAudit,
  getDetectionInfo,
  getOverview,
  getSettings,
  isAdmin,
  listDetections,
  listServiceDeskProjects,
  updateSettings,
  type AdminDeps,
} from './admin';

const NOW = '2026-12-10T12:00:00.000Z';

function userJira(opts: { admin: boolean; projects?: string[] }) {
  const paths: string[] = [];
  const request: JiraRequest = async (route: Route): Promise<APIResponse> => {
    paths.push(route.value);
    if (route.value.startsWith('/rest/api/3/mypermissions')) {
      return new Response(
        JSON.stringify({ permissions: { ADMINISTER: { havePermission: opts.admin } } }),
      );
    }
    if (route.value.startsWith('/rest/api/3/project/search')) {
      return new Response(
        JSON.stringify({
          values: (opts.projects ?? ['SHLD']).map((key, i) => ({
            id: String(10000 + i),
            key,
            name: `${key} desk`,
          })),
        }),
      );
    }
    return new Response(null, { status: 404 });
  };
  return { request, paths };
}

function setup(admin = true) {
  const store = new FakeStore();
  const user = userJira({ admin });
  const deps: AdminDeps = {
    store,
    request: async () => new Response(null, { status: 404 }),
    clock: () => NOW,
    sink: { push: async () => undefined },
    settings: { ...defaultSettings(), projects: ['SHLD'] },
    userRequest: user.request,
    accountId: 'admin-1',
  };
  return { store, deps, user };
}

const record = (over: Partial<ScanRecord> = {}): ScanRecord => ({
  issueId: '10014',
  issueKey: 'SHLD-15',
  projectKey: 'SHLD',
  sourceType: 'description',
  sourceId: 'description',
  verdict: 'cleaned',
  action: 'cleaned',
  maxSeverity: 'critical',
  tiers: ['H'],
  ruleIds: ['H1', 'I1'],
  findingCount: 2,
  authorTrust: 'untrusted',
  trigger: 'event',
  engineVersion: '0.1.0',
  rulesetVersion: 'r',
  durationMs: 10,
  createdAt: '2026-12-10T08:00:00.000Z',
  ...over,
});

describe('admin authorization (AC-11)', () => {
  it('requires ADMINISTER and an account', async () => {
    expect(await isAdmin(setup(true).deps)).toBe(true);
    expect(await isAdmin(setup(false).deps)).toBe(false);
    expect(await isAdmin({ ...setup(true).deps, accountId: undefined })).toBe(false);
    const broken = { ...setup(true).deps, userRequest: async () => Promise.reject(new Error('x')) };
    expect(await isAdmin(broken)).toBe(false);
  });
});

describe('aggregate (overview)', () => {
  it('counts the period, the previous period, days, families, projects and recent', () => {
    const records = [
      record({ createdAt: '2026-12-10T08:00:00.000Z' }),
      record({
        createdAt: '2026-12-09T08:00:00.000Z',
        verdict: 'flagged',
        action: 'flagged',
        ruleIds: ['I1'],
        projectKey: 'OPS',
        issueKey: 'OPS-1',
      }),
      record({
        createdAt: '2026-12-08T08:00:00.000Z',
        verdict: 'clean',
        action: 'none',
        ruleIds: [],
        findingCount: 0,
      }),
      record({ createdAt: '2026-12-07T08:00:00.000Z', sourceType: 'attachment', ruleIds: ['H6'] }),
      record({ createdAt: '2026-12-06T08:00:00.000Z', verdict: 'error', action: 'none' }),
      record({ createdAt: '2026-12-01T08:00:00.000Z', action: 'restored', verdict: 'restored' }),
    ];
    const o = aggregate(records, 7, NOW);
    expect(o.totals).toEqual({ scanned: 5, cleaned: 2, flagged: 1, restored: 0, errors: 1 });
    expect(o.previous).toEqual({ scanned: 1, cleaned: 0, flagged: 0, restored: 1, errors: 0 });
    expect(o.byDay).toHaveLength(7);
    expect(o.byDay.at(-1)).toEqual({ date: '2026-12-10', cleaned: 1, flagged: 0 });
    expect(o.byDay.find((d) => d.date === '2026-12-09')).toMatchObject({ flagged: 1 });
    const fam = Object.fromEntries(o.byFamily.map((f) => [f.family, f.count]));
    expect(fam).toMatchObject({
      'tag-smuggling': 2,
      instructions: 3,
      'hidden-styling': 1,
      attachments: 1,
      bidi: 0,
    });
    expect(o.topProjects[0]).toEqual({ projectKey: 'SHLD', count: 3 });
    expect(o.recent.map((r) => r.issueKey)).toEqual(['SHLD-15', 'OPS-1', 'SHLD-15', 'SHLD-15']);
    expect(Object.keys(o.recent[0] ?? {})).not.toContain('durationMs');
  });

  it('getOverview reads stored records and reports mode and projects', async () => {
    const { store, deps } = setup();
    await writeScanRecord(store, record());
    await writeScanRecord(store, record({ createdAt: '2026-11-01T00:00:00.000Z' }));
    const res = await getOverview(deps, { days: 30 });
    if (!res.ok) throw new Error('expected ok');
    expect(res.data).toMatchObject({ days: 30, mode: 'clean', projects: ['SHLD'], capped: false });
    expect(res.data.totals.scanned).toBe(1);
    expect((await getOverview(deps, { days: 'x' })).ok && true).toBe(true);
  });
});

describe('listDetections', () => {
  it('validates filters', async () => {
    const { deps } = setup();
    for (const bad of [
      { projectKey: 'shld' },
      { verdict: 'nope' },
      { from: 'yesterday' },
      { cursor: 'has space' },
    ]) {
      expect(await listDetections(deps, bad)).toMatchObject({ error: { code: 'invalid-input' } });
    }
  });

  it('filters by verdict and project and strips internal fields', async () => {
    const { store, deps } = setup();
    await writeScanRecord(store, record());
    await writeScanRecord(
      store,
      record({ issueId: '2', verdict: 'flagged', action: 'flagged', createdAt: NOW }),
    );
    const res = await listDetections(deps, { verdict: 'flagged', projectKey: 'SHLD', limit: 500 });
    if (!res.ok) throw new Error('expected ok');
    expect(res.data.items).toHaveLength(1);
    expect(res.data.items[0]).not.toHaveProperty('durationMs');
    const all = await listDetections(deps, {});
    expect(all.ok && all.data.items).toHaveLength(2);
  });
});

describe('settings', () => {
  it('returns settings without thresholds and saves with an audit event', async () => {
    const { store, deps } = setup();
    const got = await getSettings(deps);
    expect(got.ok && got.data).not.toHaveProperty('thresholds');
    const saved = await updateSettings(deps, { projects: ['SHLD'], mode: 'flag-only' });
    expect(saved).toMatchObject({ ok: true, data: { mode: 'flag-only', projects: ['SHLD'] } });
    expect((await loadSettings(store)).updatedBy).toBe('admin-1');
    const audit = await listAuditEvents(store);
    expect(audit.items[0]?.value).toMatchObject({
      type: 'settings-change',
      actorAccountId: 'admin-1',
    });
  });

  it('rejects unknown projects, thresholds and bad values', async () => {
    const { deps } = setup();
    expect(await updateSettings(deps, { projects: ['OPS'] })).toMatchObject({
      error: { code: 'invalid-input', message: expect.stringContaining('OPS') },
    });
    expect(await updateSettings(deps, { thresholds: {} })).toMatchObject({
      error: { code: 'invalid-input' },
    });
    expect(await updateSettings(deps, { allowedDomains: ['not a domain'] })).toMatchObject({
      error: { code: 'invalid-input' },
    });
  });

  it('lists JSM projects as the user', async () => {
    const { deps, user } = setup();
    expect(await listServiceDeskProjects(deps)).toEqual({
      ok: true,
      data: [{ id: '10000', key: 'SHLD', name: 'SHLD desk' }],
    });
    expect(user.paths.some((p) => p.includes('typeKey=service_desk'))).toBe(true);
  });
});

describe('audit and detection info', () => {
  it('pages audit events and validates the cursor', async () => {
    const { deps } = setup();
    await updateSettings(deps, { mode: 'flag-only' });
    const res = await getAudit(deps, {});
    expect(res.ok && res.data.items).toHaveLength(1);
    expect(await getAudit(deps, { cursor: 5 })).toMatchObject({ error: { code: 'invalid-input' } });
  });

  it('lists every rule with its 30-day count and the versions', async () => {
    const { store, deps } = setup();
    await writeScanRecord(store, record());
    const res = await getDetectionInfo(deps);
    if (!res.ok) throw new Error('expected ok');
    expect(res.data.rules).toHaveLength(14);
    expect(res.data.rules.find((r) => r.ruleId === 'H1')).toMatchObject({
      tier: 'H',
      enabled: true,
      count30: 1,
    });
    expect(res.data.engineVersion).toMatch(/\d+\.\d+\.\d+/);
  });
});
