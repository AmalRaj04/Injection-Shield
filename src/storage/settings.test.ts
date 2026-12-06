import { describe, expect, it } from 'vitest';
import { DEFAULT_ALLOWED_DOMAINS } from '../engine/index';
import { listAuditEvents } from './audit';
import { checkKey, keys, sourceKey } from './keys';
import {
  defaultSettings,
  loadSettings,
  normalizeDomain,
  saveSettings,
  settingsDiff,
  toEngineSettings,
  validateSettings,
} from './settings';
import { FakeStore } from './testing/fakeStore';

const clock = () => '2026-12-10T08:00:00.000Z';

describe('keys', () => {
  it('builds SPEC §8.1 keys', () => {
    const src = sourceKey('comment', '10001');
    expect(src).toBe('comment:10001');
    expect(keys.state('10014')).toBe('state:10014');
    expect(keys.findings('10014', src)).toBe('findings:10014:comment:10001');
    expect(keys.original('10014', src, 2)).toBe('orig:10014:comment:10001:2');
    expect(keys.originalChunk('orig:1:description:description:1', 0)).toBe(
      'orig:1:description:description:1:c0',
    );
    expect(keys.account('557058:abc-def')).toBe('acct:557058:abc-def');
    expect(keys.scanRecord('1', src, '2026-12-10T08:00:00.000Z')).toBe(
      'sr:1:comment:10001:2026-12-10T08:00:00.000Z',
    );
    expect(keys.settings()).toBe('settings');
    expect(keys.demoLast()).toBe('demo:last');
    expect(keys.note('1')).toBe('note:1');
    expect(keys.backfill('run-1')).toBe('backfill:run-1');
  });

  it('rejects keys the KVS would refuse', () => {
    expect(() => checkKey('   ')).toThrow();
    expect(() => checkKey('a/b')).toThrow();
    expect(() => checkKey('x'.repeat(501))).toThrow();
    expect(() => keys.state('1?2')).toThrow();
  });
});

describe('loadSettings', () => {
  it('returns defaults when nothing is stored', async () => {
    expect(await loadSettings(new FakeStore())).toEqual(defaultSettings());
  });

  it('fills missing rules and thresholds into older documents', async () => {
    const store = new FakeStore();
    await store.set('settings', {
      mode: 'flag-only',
      enabledRules: { H1: false },
      thresholds: { zeroWidthRunMin: 3 },
    });
    const s = await loadSettings(store);
    expect(s.mode).toBe('flag-only');
    expect(s.enabledRules.H1).toBe(false);
    expect(s.enabledRules.H2).toBe(true);
    expect(s.thresholds.zeroWidthRunMin).toBe(3);
    expect(s.thresholds.base64BlobMinChars).toBe(200);
    expect(s.version).toBe(1);
  });
});

describe('validateSettings', () => {
  const base = defaultSettings();
  const errors = (input: unknown) => {
    const r = validateSettings(input, base);
    return r.ok ? [] : r.errors;
  };

  it('accepts a full valid payload and normalizes domains', () => {
    const r = validateSettings(
      {
        mode: 'flag-only',
        projects: ['SHLD', 'SHLD', 'IT_2'],
        allowedDomains: ['*.Example.COM', 'docs.example.org'],
        customFieldIds: ['customfield_10050'],
        markerText: '[removed]',
        retentionDays: 30,
        scanAgentContent: true,
        enabledRules: { I4: false },
      },
      base,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.projects).toEqual(['SHLD', 'IT_2']);
    expect(r.value.allowedDomains).toEqual(['example.com', 'docs.example.org']);
    expect(r.value.enabledRules.I4).toBe(false);
    expect(r.value.enabledRules.H1).toBe(true);
    expect(base.mode).toBe('clean');
  });

  it('rejects each invalid field with a message', () => {
    expect(errors(null)).toEqual(['settings must be an object']);
    expect(errors({ mode: 'off' })).toHaveLength(1);
    expect(errors({ projects: ['shld'] })).toEqual(['projects: invalid project key']);
    expect(errors({ projects: Array(51).fill('AB') })).toHaveLength(1);
    expect(errors({ allowedDomains: ['not a domain', 'ok.example'] })).toEqual([
      'allowedDomains: 1 invalid domain(s)',
    ]);
    expect(errors({ allowedDomains: Array(101).fill('a.example') })).toHaveLength(1);
    expect(errors({ customFieldIds: ['customfield_1'] })).toHaveLength(1);
    expect(errors({ markerText: '' })).toHaveLength(1);
    expect(errors({ markerText: 'a\nb' })).toHaveLength(1);
    expect(errors({ markerText: '<b>' })).toHaveLength(1);
    expect(errors({ markerText: 'x'.repeat(121) })).toHaveLength(1);
    expect(errors({ retentionDays: 6 })).toHaveLength(1);
    expect(errors({ retentionDays: 7.5 })).toHaveLength(1);
    expect(errors({ scanAgentContent: 'yes' })).toHaveLength(1);
    expect(errors({ enabledRules: [] })).toEqual(['enabledRules must be an object']);
    expect(errors({ enabledRules: { Z9: true, H1: 'no' } })).toHaveLength(2);
  });

  it('normalizes domains', () => {
    expect(normalizeDomain(' *.Acme.CO.uk ')).toBe('acme.co.uk');
    expect(normalizeDomain('localhost')).toBeNull();
    expect(normalizeDomain(`${'a'.repeat(64)}.com`)).toBeNull();
  });

  it('domain regex stays fast on 100 KB adversarial input', () => {
    for (const input of ['a.'.repeat(50_000), `${'a'.repeat(100_000)}.`, 'a-'.repeat(50_000)]) {
      const start = performance.now();
      normalizeDomain(input);
      expect(performance.now() - start).toBeLessThan(100);
    }
  });
});

describe('saveSettings', () => {
  it('saves, stamps and audits changed keys without domain values', async () => {
    const store = new FakeStore();
    const r = await saveSettings(
      { store, clock, invalidProjects: async () => [] },
      { mode: 'flag-only', allowedDomains: ['secret-partner.example'], markerText: 'x' },
      'acc-1',
    );
    expect(r.ok).toBe(true);
    const saved = await loadSettings(store);
    expect(saved).toMatchObject({ mode: 'flag-only', updatedBy: 'acc-1', updatedAt: clock() });
    const audit = await listAuditEvents(store);
    expect(audit.items).toHaveLength(1);
    const event = audit.items[0]?.value;
    expect(event).toMatchObject({ type: 'settings-change', actorAccountId: 'acc-1', issueId: '-' });
    expect(event?.details).toEqual({
      mode: ['clean', 'flag-only'],
      allowedDomains: { count: [0, 1] },
      markerText: 'changed',
    });
    expect(JSON.stringify(event)).not.toContain('secret-partner');
  });

  it('refuses projects that are not service projects, and invalid input, without saving', async () => {
    const store = new FakeStore();
    const deps = {
      store,
      clock,
      invalidProjects: async (k: string[]) => k.filter((x) => x !== 'SHLD'),
    };
    expect(await saveSettings(deps, { projects: ['SHLD', 'SW'] }, 'a')).toEqual({
      ok: false,
      errors: ['projects: not a service project: SW'],
    });
    expect((await saveSettings(deps, { mode: 'x' }, 'a')).ok).toBe(false);
    expect(store.data.has('settings')).toBe(false);
  });

  it('reports no diff for unchanged settings', () => {
    expect(settingsDiff(defaultSettings(), defaultSettings())).toEqual({});
  });
});

describe('toEngineSettings', () => {
  it('always includes the built-in domains (incl. Outlook safelinks)', () => {
    const s = { ...defaultSettings(), allowedDomains: ['example.com', 'atlassian.net'] };
    const e = toEngineSettings(s);
    expect(e.allowedDomains).toEqual([...DEFAULT_ALLOWED_DOMAINS, 'example.com']);
    expect(e.allowedDomains).toContain('safelinks.protection.outlook.com');
    expect(e.thresholds).toEqual(s.thresholds);
  });
});
