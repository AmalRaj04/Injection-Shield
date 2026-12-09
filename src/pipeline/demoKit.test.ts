import type { APIResponse, Route } from '@forge/api';
import { describe, expect, it } from 'vitest';
import { defaultEngineSettings, scanAdf, type AdfDoc } from '../engine/index';
import { demoTicketE, demoTickets } from '../jira/demoTickets';
import type { JiraRequest } from '../jira/client';
import { listAuditEvents } from '../storage/audit';
import { defaultSettings, loadSettings } from '../storage/settings';
import { FakeStore } from '../storage/testing/fakeStore';
import type { AdminDeps } from './admin';
import { runDemoKit } from './demoKit';
import type { QueuedJob } from './jobs';
import { FakeJira } from './testing/fakeJira';

const NOW = '2026-12-10T12:00:00.000Z';

const userRequest: JiraRequest = async (route: Route): Promise<APIResponse> =>
  route.value.startsWith('/rest/api/3/project/search')
    ? new Response(JSON.stringify({ values: [{ id: '10000', key: 'SHLD', name: 'Shield' }] }))
    : new Response(null, { status: 404 });

function setup() {
  const jira = new FakeJira();
  jira.addIssue({ id: '10001', key: 'SHLD-1' });
  const store = new FakeStore();
  const pushed: QueuedJob[] = [];
  const deps: AdminDeps = {
    store,
    request: jira.request,
    clock: () => NOW,
    sink: { push: async (_q, jobs) => void pushed.push(...jobs) },
    settings: defaultSettings(),
    userRequest,
    accountId: 'admin-1',
  };
  return { jira, store, deps, pushed };
}

const ctx = {
  sourceType: 'description' as const,
  format: 'adf' as const,
  settings: defaultEngineSettings(),
};

describe('demo ticket templates', () => {
  it('produce the verdicts SPEC §9.4 expects', () => {
    const rules = (d: AdfDoc) => scanAdf(d, ctx).ruleIds;
    const [a, b, c, d] = demoTickets();
    expect(rules(a!.description)).toEqual(expect.arrayContaining(['H1']));
    expect(rules(b!.description)).toEqual(expect.arrayContaining(['H3', 'L1']));
    expect(rules(c!.description)).toEqual(expect.arrayContaining(['I1']));
    expect(scanAdf(d!.description, ctx).findings.filter((f) => f.severity !== 'info')).toEqual([]);
    expect(rules(demoTicketE('SHLD-9').description)).toContain('H1');
    const text = JSON.stringify(demoTickets());
    for (const host of text.match(/https?:\/\/[^/"]+/g) ?? [])
      expect(host).toMatch(/example\.(com|net)$/);
  });
});

describe('runDemoKit', () => {
  it('protects the project, creates A–E, links E to A, queues scans and audits', async () => {
    const { jira, store, deps, pushed } = setup();
    const res = await runDemoKit(deps, { projectKey: 'SHLD' });
    if (!res.ok) throw new Error(res.error.message);
    expect(res.data.protectedNow).toBe(true);
    expect(res.data.tickets.map((t) => t.id)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(res.data.tickets.map((t) => t.expected)).toEqual([
      'cleaned',
      'cleaned',
      'flagged',
      'clean',
      'cleaned',
    ]);
    const [a, , , , e] = res.data.tickets;
    expect(jira.links).toEqual([[a?.key, e?.key, 'Relates']]);
    const created = [...jira.issues.values()].filter((i) => i.labels.includes('shield-demo'));
    expect(created).toHaveLength(5);
    expect(pushed).toHaveLength(10);
    expect(pushed.every((q) => q.job.trigger === 'demo')).toBe(true);
    expect((await loadSettings(store)).projects).toEqual(['SHLD']);
    expect(await store.get('demo:last')).toMatchObject({ projectKey: 'SHLD', at: NOW });
    const audit = (await listAuditEvents(store)).items.map((i) => i.value);
    expect(audit.map((x) => x.type)).toEqual(
      expect.arrayContaining(['demo-run', 'settings-change']),
    );
  });

  it('rejects bad or invisible projects', async () => {
    const { deps } = setup();
    expect(await runDemoKit(deps, { projectKey: 'shld' })).toMatchObject({
      error: { code: 'invalid-input' },
    });
    expect(await runDemoKit(deps, { projectKey: 'OPS' })).toMatchObject({
      error: { code: 'invalid-input' },
    });
    expect(await runDemoKit(deps, null)).toMatchObject({ error: { code: 'invalid-input' } });
  });

  it('records a partial run when Jira fails midway', async () => {
    const { jira, store, deps, pushed } = setup();
    jira.fail('POST', '/rest/api/3/issue', 400, 1);
    // First POST fails: nothing created.
    const res = await runDemoKit(deps, { projectKey: 'SHLD' });
    expect(res).toMatchObject({ ok: false, error: { code: 'failed' } });
    expect(pushed).toEqual([]);
    const audit = (await listAuditEvents(store)).items.map((i) => i.value);
    expect(audit.find((x) => x.type === 'demo-run')?.details).toMatchObject({
      status: 'partial',
      created: [],
    });
  });
});
