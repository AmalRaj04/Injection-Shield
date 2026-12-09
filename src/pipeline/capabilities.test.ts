import type { APIResponse, Route } from '@forge/api';
import { describe, expect, it } from 'vitest';
import type { JiraRequest } from '../jira/client';
import { writeScanRecord } from '../storage/records';
import { defaultSettings } from '../storage/settings';
import { FakeStore } from '../storage/testing/fakeStore';
import type { AdminDeps } from './admin';
import { getCapabilities, setRecipeDone } from './capabilities';
import { FakeJira } from './testing/fakeJira';

const NOW = '2026-12-10T12:00:00.000Z';

const userRequest: JiraRequest = async (route: Route): Promise<APIResponse> =>
  route.value.startsWith('/rest/api/3/project/search')
    ? new Response(
        JSON.stringify({
          values: [
            { id: '1', key: 'SHLD' },
            { id: '2', key: 'OPS' },
          ],
        }),
      )
    : new Response(null, { status: 404 });

function setup() {
  const jira = new FakeJira();
  const store = new FakeStore();
  const deps: AdminDeps = {
    store,
    request: jira.request,
    clock: () => NOW,
    sink: { push: async () => undefined },
    settings: defaultSettings(),
    userRequest,
    accountId: 'admin-1',
  };
  return { jira, store, deps };
}

describe('getCapabilities', () => {
  it('reports a fresh site', async () => {
    const { jira, deps } = setup();
    jira.shieldFieldId = undefined;
    const res = await getCapabilities(deps);
    expect(res).toEqual({
      ok: true,
      data: {
        jsmProjects: 2,
        protectedProjects: [],
        activeProjects: [],
        fieldPresent: false,
        recipeDone: false,
      },
    });
  });

  it('reports protected, active, field, demo and recipe state', async () => {
    const { store, deps } = setup();
    await store.set('settings', { ...defaultSettings(), projects: ['SHLD', 'OPS'] });
    await store.set('demo:last', { projectKey: 'SHLD', keys: ['SHLD-1'], at: NOW });
    await writeScanRecord(store, {
      issueId: '1',
      issueKey: 'SHLD-1',
      projectKey: 'SHLD',
      sourceType: 'description',
      sourceId: 'description',
      verdict: 'clean',
      action: 'none',
      maxSeverity: 'none',
      tiers: [],
      ruleIds: [],
      findingCount: 0,
      authorTrust: 'untrusted',
      trigger: 'event',
      engineVersion: 'e',
      rulesetVersion: 'r',
      durationMs: 1,
      createdAt: '2026-12-09T00:00:00.000Z',
    });
    expect(await setRecipeDone(deps, { done: true })).toEqual({
      ok: true,
      data: { recipeDone: true },
    });
    const res = await getCapabilities(deps);
    expect(res).toMatchObject({
      ok: true,
      data: {
        protectedProjects: ['SHLD', 'OPS'],
        activeProjects: ['SHLD'],
        fieldPresent: true,
        demoLast: { projectKey: 'SHLD' },
        recipeDone: true,
      },
    });
    expect(await setRecipeDone(deps, { done: 'yes' })).toEqual({
      ok: true,
      data: { recipeDone: false },
    });
  });
});
