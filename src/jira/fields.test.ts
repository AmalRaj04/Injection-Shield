import type { APIResponse, Route } from '@forge/api';
import { describe, expect, it } from 'vitest';
import { FakeStore } from '../storage/testing/fakeStore';
import { findShieldField, setShieldStatus, shieldStatusFor } from './fields';

describe('Shield status field', () => {
  it('maps verdicts to field values; pending has none', () => {
    expect(shieldStatusFor('clean')).toBe('Clean');
    expect(shieldStatusFor('cleaned')).toBe('Cleaned');
    expect(shieldStatusFor('flagged')).toBe('Flagged');
    expect(shieldStatusFor('restored')).toBe('Restored');
    expect(shieldStatusFor('error')).toBe('Error');
    expect(shieldStatusFor('pending')).toBeUndefined();
  });

  it('finds the field by module key, caches it, and handles a missing field', async () => {
    const calls: string[] = [];
    let body: unknown = [
      { id: 'customfield_1', schema: { custom: 'com.atlassian:other' } },
      { id: 'customfield_2', schema: { custom: 'ari:x/static/shield-status-field' } },
    ];
    const request = async (path: Route): Promise<APIResponse> => {
      calls.push(path.value);
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const store = new FakeStore();
    expect(await findShieldField(request, store)).toBe('customfield_2');
    expect(await findShieldField(request, store)).toBe('customfield_2');
    expect(calls).toHaveLength(1);

    body = [{ id: 'summary' }];
    expect(await findShieldField(request, new FakeStore())).toBeUndefined();
    body = { not: 'a list' };
    expect(await findShieldField(request, new FakeStore())).toBeUndefined();
  });

  it('writes with the V-15 payload', async () => {
    let seen: { path: string; init?: RequestInit } | undefined;
    const request = async (path: Route, init?: RequestInit): Promise<APIResponse> => {
      seen = { path: path.value, ...(init ? { init } : {}) };
      return new Response(null, { status: 204 });
    };
    await setShieldStatus(request, 'customfield_10058', '10038', 'Restored');
    expect(seen?.path).toBe('/rest/api/3/app/field/customfield_10058/value');
    expect(seen?.init?.method).toBe('PUT');
    expect(JSON.parse(String(seen?.init?.body))).toEqual({
      updates: [{ issueIds: [10038], value: 'Restored' }],
    });
  });
});
