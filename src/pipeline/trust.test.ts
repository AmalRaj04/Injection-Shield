import { describe, expect, it } from 'vitest';
import { FakeStore } from '../storage/testing/fakeStore';
import { FakeJira } from './testing/fakeJira';
import { resolveTrust } from './trust';

const NOW = '2026-12-10T08:00:00.000Z';

function setup() {
  const jira = new FakeJira();
  jira.users.set('cust1', { accountType: 'customer', agentIn: [] });
  jira.users.set('cust2', { accountType: 'customer', agentIn: [] });
  jira.users.set('agent', { accountType: 'atlassian', agentIn: ['SHLD'] });
  jira.users.set('other', { accountType: 'atlassian', agentIn: [] });
  jira.users.set('bot', { accountType: 'app', agentIn: [] });
  let now = NOW;
  const deps = { store: new FakeStore(), request: jira.request, clock: () => now };
  return { jira, deps, setNow: (t: string) => (now = t) };
}

const input = (accountId: string | undefined, labels: string[] = []) => ({
  accountId,
  projectKey: 'SHLD',
  labels,
});

describe('resolveTrust (SPEC §7.3)', () => {
  it('classifies customers, agents, non-agents, apps, unknown and anonymous authors', async () => {
    const { deps } = setup();
    expect(await resolveTrust(deps, input('cust1'))).toBe('untrusted');
    expect(await resolveTrust(deps, input('agent'))).toBe('trusted');
    expect(await resolveTrust(deps, input('other'))).toBe('untrusted');
    expect(await resolveTrust(deps, input('bot'))).toBe('trusted');
    expect(await resolveTrust(deps, input('ghost'))).toBe('untrusted');
    expect(await resolveTrust(deps, input(undefined))).toBe('untrusted');
  });

  it('treats demo tickets as demo regardless of author', async () => {
    const { deps } = setup();
    expect(await resolveTrust(deps, input('agent', ['shield-demo']))).toBe('demo');
  });

  it('caches lookups for 24 hours and per project', async () => {
    const { jira, deps, setNow } = setup();
    await resolveTrust(deps, input('agent'));
    await resolveTrust(deps, input('cust1'));
    const before = jira.calls.length;
    expect(await resolveTrust(deps, input('agent'))).toBe('trusted');
    expect(await resolveTrust(deps, input('cust1'))).toBe('untrusted');
    expect(jira.calls.length).toBe(before);

    expect(await resolveTrust(deps, { ...input('agent'), projectKey: 'IT' })).toBe('untrusted');
    expect(jira.calls.slice(before).map((c) => c.path.split('?')[0])).toEqual([
      '/rest/api/3/user/permission/search',
    ]);
    expect(await resolveTrust(deps, input('agent'))).toBe('trusted');

    setNow('2026-12-11T09:00:00.000Z');
    const n = jira.calls.length;
    await resolveTrust(deps, input('agent'));
    expect(jira.calls.length).toBeGreaterThan(n);
  });
});
