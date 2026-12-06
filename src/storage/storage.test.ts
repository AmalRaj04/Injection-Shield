import { describe, expect, it } from 'vitest';
import type { Finding } from '../engine/index';
import { contentHash } from '../lib/hash';
import { hoursBetween } from '../lib/time';
import { listAuditEvents, writeAuditEvent } from './audit';
import { FINDINGS_MAX_BYTES, fitFindings, loadFindings, saveFindings } from './findings';
import { checkKey } from './keys';
import {
  CHUNK_BYTES,
  listOriginalRefs,
  loadOriginal,
  OriginalIntegrityError,
  splitUtf8,
  storeOriginal,
  writeOriginalRef,
} from './originals';
import { listScanRecords, writeScanRecord, type ScanRecord } from './records';
import {
  emptyState,
  findingsDigest,
  loadState,
  rollUpVerdict,
  saveState,
  withSource,
  type SourceState,
} from './state';
import { FakeStore } from './testing/fakeStore';
import { cacheAccount, getCachedAccount } from './trust';

const NOW = '2026-12-10T08:00:00.000Z';
const doc = (text: string) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

function finding(i: number, extra: Partial<Finding> = {}): Finding {
  return {
    id: `H1:0:${i}:${i + 1}`,
    ruleId: 'H1',
    tier: 'H',
    severity: 'high',
    unitIndex: 0,
    start: i,
    end: i + 1,
    explanation: 'x',
    neutralizable: true,
    ...extra,
  };
}

function source(verdict: SourceState['verdict']): SourceState {
  return {
    verdict,
    action: 'none',
    maxSeverity: null,
    tiers: [],
    ruleIds: [],
    findingCount: 0,
    contentHash: 'h',
    label: 'Description',
    lastScanAt: NOW,
  };
}

describe('originals', () => {
  it('round-trips an ADF doc in one transaction', async () => {
    const store = new FakeStore();
    const content = doc('Hello \u{1F600}');
    const origKey = await storeOriginal(store, {
      issueId: '10014',
      sourceKey: 'description:description',
      content,
      hash: contentHash(content),
      format: 'adf',
      now: NOW,
    });
    expect(origKey).toBe('orig:10014:description:description:1');
    expect(store.transactions).toBe(1);
    const loaded = await loadOriginal(store, origKey);
    expect(loaded?.content).toEqual(content);
    expect(loaded?.manifest).toMatchObject({ chunks: 1, format: 'adf', storedAt: NOW });
  });

  it('chunks CJK text by bytes and gives each store a new sequence number', async () => {
    const store = new FakeStore();
    const text = '漢'.repeat(150_000);
    const args = {
      issueId: '1',
      sourceKey: 'comment:5',
      content: text,
      hash: contentHash(text),
      format: 'text' as const,
      now: NOW,
    };
    const first = await storeOriginal(store, args);
    const second = await storeOriginal(store, args);
    expect([first, second]).toEqual(['orig:1:comment:5:1', 'orig:1:comment:5:2']);
    const loaded = await loadOriginal(store, second);
    expect(loaded?.content).toBe(text);
    expect(loaded?.manifest.chunks).toBe(3);
    for (const [k, v] of store.data) {
      if (k.includes(':c'))
        expect(Buffer.byteLength(String(v), 'utf8')).toBeLessThanOrEqual(CHUNK_BYTES);
    }
  });

  it('writes chunks first and the manifest last when a transaction would be too big', async () => {
    const store = new FakeStore();
    const text = 'a'.repeat(CHUNK_BYTES * 25);
    const origKey = await storeOriginal(store, {
      issueId: '1',
      sourceKey: 'description:description',
      content: text,
      hash: contentHash(text),
      format: 'text',
      now: NOW,
    });
    expect(store.transactions).toBe(0);
    expect((await loadOriginal(store, origKey))?.manifest.chunks).toBe(26);
  });

  it('leaves no manifest when a chunk write fails, so the original counts as absent', async () => {
    const store = new FakeStore();
    const text = 'b'.repeat(CHUNK_BYTES * 25);
    store.failOnSetPrefix = 'orig:1:description:description:1:c3';
    await expect(
      storeOriginal(store, {
        issueId: '1',
        sourceKey: 'description:description',
        content: text,
        hash: contentHash(text),
        format: 'text',
        now: NOW,
      }),
    ).rejects.toThrow('injected failure');
    expect(await loadOriginal(store, 'orig:1:description:description:1')).toBeUndefined();
  });

  it('refuses a wrong hash on store and a corrupted chunk on load', async () => {
    const store = new FakeStore();
    const content = doc('x');
    await expect(
      storeOriginal(store, {
        issueId: '1',
        sourceKey: 'description:description',
        content,
        hash: 'wrong',
        format: 'adf',
        now: NOW,
      }),
    ).rejects.toBeInstanceOf(OriginalIntegrityError);
    const key = await storeOriginal(store, {
      issueId: '1',
      sourceKey: 'description:description',
      content,
      hash: contentHash(content),
      format: 'adf',
      now: NOW,
    });
    await store.set(`${key}:c0`, '{"tampered":true}');
    await expect(loadOriginal(store, key)).rejects.toBeInstanceOf(OriginalIntegrityError);
    await store.delete(`${key}:c0`);
    await expect(loadOriginal(store, key)).rejects.toBeInstanceOf(OriginalIntegrityError);
  });

  it('splits UTF-8 on code-point boundaries', () => {
    expect(splitUtf8('', 4)).toEqual(['']);
    expect(splitUtf8('abé\u{1F600}', 4)).toEqual(['abé', '\u{1F600}']);
    expect(splitUtf8('\u{1F600}', 2)).toEqual(['\u{1F600}']);
  });

  it('indexes original refs by time and issue', async () => {
    const store = new FakeStore();
    for (const [issueId, storedAt] of [
      ['1', '2026-01-01T00:00:00Z'],
      ['2', '2026-06-01T00:00:00Z'],
      ['1', '2026-12-01T00:00:00Z'],
    ] as const) {
      await writeOriginalRef(store, {
        issueId,
        sourceKey: 'description:description',
        kvsKey: `orig:${issueId}:description:description:${storedAt.slice(0, 4)}${storedAt.slice(5, 7)}`,
        storedAt,
      });
    }
    const old = await listOriginalRefs(store, { before: '2026-07-01T00:00:00Z' });
    expect(old.items.map((i) => i.value.issueId)).toEqual(['1', '2']);
    const issue1 = await listOriginalRefs(store, { issueId: '1', limit: 1 });
    expect(issue1.items).toHaveLength(1);
    expect(issue1.nextCursor).toBe('1');
    expect((await listOriginalRefs(store, { issueId: '1', cursor: '1' })).items).toHaveLength(1);
  });
});

describe('state', () => {
  it('rolls up the issue verdict worst-first', () => {
    expect(rollUpVerdict({})).toBe('pending');
    expect(rollUpVerdict({ a: source('clean'), b: source('flagged') })).toBe('flagged');
    expect(rollUpVerdict({ a: source('flagged'), b: source('cleaned') })).toBe('cleaned');
    expect(rollUpVerdict({ a: source('cleaned'), b: source('error') })).toBe('error');
    expect(rollUpVerdict({ a: source('restored'), b: source('clean') })).toBe('restored');
  });

  it('adds sources, keeps the first scan time and saves', async () => {
    const store = new FakeStore();
    let state = emptyState({ issueId: '7', issueKey: 'SHLD-7', projectKey: 'SHLD' }, NOW);
    state = withSource(state, 'description:description', source('cleaned'), NOW);
    state = withSource(state, 'comment:1', source('clean'), '2026-12-11T00:00:00.000Z');
    expect(state.issueVerdict).toBe('cleaned');
    expect(state.firstScannedAt).toBe(NOW);
    expect(state.updatedAt).toBe('2026-12-11T00:00:00.000Z');
    await saveState(store, state);
    expect(await loadState(store, '7')).toEqual(state);
    expect(await loadState(store, '8')).toBeUndefined();
  });

  it('digests at most 50 findings with revealed text cut to 500 characters', () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      finding(i, i === 0 ? { revealed: 'r'.repeat(900) } : {}),
    );
    const d = findingsDigest(many);
    expect(d).toHaveLength(50);
    expect(d[0]?.revealed).toHaveLength(501);
    expect(d[1]).toBe(many[1]);
  });
});

describe('findings', () => {
  it('stores all findings when they fit', async () => {
    const store = new FakeStore();
    await saveFindings(store, '1', 'comment:2', [finding(1), finding(2)]);
    expect(await loadFindings(store, '1', 'comment:2')).toEqual({
      findings: [finding(1), finding(2)],
      total: 2,
    });
  });

  it('truncates to 200 KB and keeps the total', () => {
    const big = Array.from({ length: 200 }, (_, i) => finding(i, { revealed: 'z'.repeat(2000) }));
    const stored = fitFindings(big);
    expect(stored.total).toBe(200);
    expect(stored.findings.length).toBeLessThan(200);
    expect(Buffer.byteLength(JSON.stringify(stored), 'utf8')).toBeLessThanOrEqual(
      FINDINGS_MAX_BYTES,
    );
  });
});

describe('scan records and audit', () => {
  const rec = (n: number, extra: Partial<ScanRecord> = {}): ScanRecord => ({
    issueId: String(n % 2),
    issueKey: `SHLD-${n}`,
    projectKey: n < 3 ? 'SHLD' : 'IT',
    sourceType: 'description',
    sourceId: 'description',
    verdict: n % 3 === 0 ? 'cleaned' : 'clean',
    action: 'none',
    maxSeverity: 'none',
    tiers: [],
    ruleIds: [],
    findingCount: 0,
    authorTrust: 'untrusted',
    trigger: 'event',
    engineVersion: '0.1.0',
    rulesetVersion: '2026.12.3',
    durationMs: 5,
    createdAt: `2026-12-0${n}T00:00:00.000Z`,
    ...extra,
  });

  it('lists newest first through the most specific index', async () => {
    const store = new FakeStore();
    for (let n = 1; n <= 5; n++) await writeScanRecord(store, rec(n));
    const keysOf = async (q: Parameters<typeof listScanRecords>[1]) =>
      (await listScanRecords(store, q)).items.map((i) => i.value.issueKey);
    expect(await keysOf({})).toEqual(['SHLD-5', 'SHLD-4', 'SHLD-3', 'SHLD-2', 'SHLD-1']);
    expect(await keysOf({ issueId: '1' })).toEqual(['SHLD-5', 'SHLD-3', 'SHLD-1']);
    expect(await keysOf({ projectKey: 'SHLD' })).toEqual(['SHLD-2', 'SHLD-1']);
    expect(await keysOf({ verdict: 'cleaned' })).toEqual(['SHLD-3']);
    expect(
      await keysOf({ from: '2026-12-02T00:00:00.000Z', to: '2026-12-04T00:00:00.000Z' }),
    ).toEqual(['SHLD-4', 'SHLD-3', 'SHLD-2']);
    const page = await listScanRecords(store, { limit: 2 });
    expect(page.nextCursor).toBe('2');
    expect((await listScanRecords(store, { limit: 999, cursor: '4' })).items).toHaveLength(1);
  });

  it('writes audit events and lists them by issue', async () => {
    const store = new FakeStore();
    await writeAuditEvent(store, {
      type: 'restore',
      actorAccountId: 'a',
      issueId: '9',
      details: {},
      createdAt: NOW,
    });
    await writeAuditEvent(store, {
      type: 'confirm',
      actorAccountId: 'a',
      issueId: '8',
      details: {},
      createdAt: NOW,
    });
    expect((await listAuditEvents(store, { issueId: '9' })).items.map((i) => i.value.type)).toEqual(
      ['restore'],
    );
    expect((await listAuditEvents(store, { from: NOW, to: NOW, limit: 1 })).nextCursor).toBe('1');
    expect((await listAuditEvents(store, { cursor: '1' })).items).toHaveLength(1);
  });
});

describe('trust cache', () => {
  it('returns entries younger than 24 hours only', async () => {
    const store = new FakeStore();
    const entry = { accountType: 'customer', agentByProject: { '10000': false }, checkedAt: NOW };
    await cacheAccount(store, '557058:x', entry);
    expect(await getCachedAccount(store, '557058:x', '2026-12-11T07:59:00.000Z')).toEqual(entry);
    expect(await getCachedAccount(store, '557058:x', '2026-12-11T08:00:00.000Z')).toBeUndefined();
    expect(await getCachedAccount(store, 'other', NOW)).toBeUndefined();
    expect(hoursBetween('not a date', NOW)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('key pattern safety', () => {
  it('stays fast on 100 KB adversarial input', () => {
    for (const input of [' '.repeat(100_000), 'a'.repeat(100_000), `${' '.repeat(99_999)}/`]) {
      const start = performance.now();
      try {
        checkKey(input);
      } catch {
        // expected for invalid keys
      }
      expect(performance.now() - start).toBeLessThan(100);
    }
  });
});
