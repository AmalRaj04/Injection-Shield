import { beforeEach, describe, expect, it, vi } from 'vitest';

// Checks that forgeStore maps the Store interface onto @forge/kvs calls correctly.

const calls: unknown[][] = [];
const record =
  (name: string, result?: unknown) =>
  (...args: unknown[]) => {
    calls.push([name, ...args]);
    return result;
  };

function builder(result: unknown) {
  const b: Record<string, unknown> = {};
  for (const m of ['index', 'sort', 'limit', 'where', 'cursor']) {
    b[m] = (...args: unknown[]) => {
      calls.push([m, ...args]);
      return b;
    };
  }
  b.getMany = async () => result;
  return b;
}

vi.mock('@forge/kvs', () => {
  const tx = {
    set: (...a: unknown[]) => (calls.push(['tx.set', ...a]), tx),
    execute: async () => calls.push(['tx.execute']),
  };
  return {
    Sort: { ASC: 'ASC', DESC: 'DESC' },
    WhereConditions: {
      beginsWith: (v: string) => ({ condition: 'BEGINS_WITH', values: [v] }),
      between: (a: string, b: string) => ({ condition: 'BETWEEN', values: [a, b] }),
    },
    kvs: {
      get: async (k: string) => (calls.push(['get', k]), 'v'),
      set: async (...a: unknown[]) => void calls.push(['set', ...a]),
      delete: async (k: string) => void calls.push(['delete', k]),
      query: () => builder({ results: [{ key: 'orig:1', value: 1 }], nextCursor: 'n1' }),
      transact: () => tx,
      entity: (name: string) => ({
        get: record(`entity.get:${name}`, Promise.resolve({ a: 1 })),
        set: record(`entity.set:${name}`, Promise.resolve()),
        delete: record(`entity.delete:${name}`, Promise.resolve()),
        query: () => builder({ results: [{ key: 'k', value: { x: 1 } }] }),
      }),
    },
  };
});

const { forgeStore } = await import('./forgeStore');

beforeEach(() => {
  calls.length = 0;
});

describe('forgeStore', () => {
  it('passes plain operations through', async () => {
    expect(await forgeStore.get('settings')).toBe('v');
    await forgeStore.set('settings', { a: 1 });
    await forgeStore.delete('settings');
    expect(calls).toEqual([
      ['get', 'settings'],
      ['set', 'settings', { a: 1 }],
      ['delete', 'settings'],
    ]);
  });

  it('pages keys by prefix', async () => {
    expect(await forgeStore.keys('orig:', 'c0')).toEqual({ keys: ['orig:1'], nextCursor: 'n1' });
    expect(calls).toContainEqual(['where', 'key', { condition: 'BEGINS_WITH', values: ['orig:'] }]);
    expect(calls).toContainEqual(['cursor', 'c0']);
  });

  it('writes setAll in one transaction', async () => {
    await forgeStore.setAll([
      { key: 'a', value: 1 },
      { key: 'b', value: 2 },
    ]);
    expect(calls).toEqual([['tx.set', 'a', 1], ['tx.set', 'b', 2], ['tx.execute']]);
  });

  it('maps entity queries to index, sort, range, limit and cursor', async () => {
    const e = forgeStore.entity('scan-record');
    expect(await e.get('k')).toEqual({ a: 1 });
    await e.set('k', { b: 2 });
    await e.delete('k');
    const page = await e.query({
      index: 'by-project-created',
      partition: ['SHLD'],
      from: '2026-01-01',
      order: 'desc',
      limit: 10,
      cursor: 'x',
    });
    expect(page).toEqual({ items: [{ key: 'k', value: { x: 1 } }] });
    expect(calls).toEqual([
      ['entity.get:scan-record', 'k'],
      ['entity.set:scan-record', 'k', { b: 2 }],
      ['entity.delete:scan-record', 'k'],
      ['index', 'by-project-created', { partition: ['SHLD'] }],
      ['sort', 'DESC'],
      ['limit', 10],
      ['where', { condition: 'BETWEEN', values: ['2026-01-01', '\uffff'] }],
      ['cursor', 'x'],
    ]);
    calls.length = 0;
    await e.query({ index: 'by-created', order: 'asc', limit: 5 });
    expect(calls).toEqual([
      ['index', 'by-created', undefined],
      ['sort', 'ASC'],
      ['limit', 5],
    ]);
  });
});
