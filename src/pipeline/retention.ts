import { NO_ISSUE, writeAuditEvent } from '../storage/audit';
import { keys } from '../storage/keys';
import { listOriginalRefs, type OriginalRef } from '../storage/originals';
import { listScanRecords } from '../storage/records';
import { loadState, saveState, type IssueState } from '../storage/state';
import type { Store } from '../storage/store';
import type { TraceRecord } from '../storage/trace';
import type { PipelineDeps } from './deps';

// Retention and cleanup (SPEC §7.10). Ticket text the app keeps — originals, finding details
// with decoded hidden text, copy traces — is removed after the admin's retention period; all data
// for an issue is removed when the issue is deleted. Scan records hold no text and follow the
// same period. Audit events are kept for a year.

/** Work per daily run; the rest is picked up the next day. */
export const MAX_PER_RUN = 1_000;
const AUDIT_DAYS = 365;
const DAY_MS = 86_400_000;

export interface PurgeCounts {
  originals: number;
  findings: number;
  traces: number;
  records: number;
  audit: number;
}

const daysBefore = (now: string, days: number): string =>
  new Date(Date.parse(now) - days * DAY_MS).toISOString();

/** Delete an original's chunks, manifest and ref; forget it in the issue state. */
async function deleteOriginal(store: Store, ref: OriginalRef): Promise<void> {
  const manifest = await store.get<{ chunks?: unknown }>(ref.kvsKey);
  const chunks = typeof manifest?.chunks === 'number' ? manifest.chunks : 0;
  for (let n = 0; n < chunks; n++) await store.delete(keys.originalChunk(ref.kvsKey, n));
  await store.delete(ref.kvsKey);
  await store.entity('original-ref').delete(keys.originalRef(ref.kvsKey));
  const state = await loadState(store, ref.issueId);
  const source = state?.sources[ref.sourceKey];
  if (state && source?.origKey === ref.kvsKey) {
    const rest = { ...source };
    delete rest.origKey;
    await saveState(store, { ...state, sources: { ...state.sources, [ref.sourceKey]: rest } });
  }
}

async function purgeOriginals(store: Store, cutoff: string): Promise<number> {
  let count = 0;
  while (count < MAX_PER_RUN) {
    const page = await listOriginalRefs(store, { before: cutoff, limit: 100 });
    const expired = page.items.filter((i) => i.value.storedAt < cutoff);
    for (const { value } of expired) await deleteOriginal(store, value);
    count += expired.length;
    if (expired.length === 0 || !page.nextCursor) break;
  }
  return count;
}

/** Finding details and decoded previews of sources last scanned before the cutoff. */
async function purgeFindings(store: Store, state: IssueState, cutoff: string): Promise<number> {
  let count = 0;
  const sources = { ...state.sources };
  for (const [key, s] of Object.entries(sources)) {
    if (s.lastScanAt >= cutoff || s.findingsDigest === undefined) continue;
    await store.delete(keys.findings(state.issueId, key));
    const rest = { ...s };
    delete rest.findingsDigest;
    sources[key] = rest;
    count++;
  }
  if (count > 0) await saveState(store, { ...state, sources });
  return count;
}

async function purgeStates(
  store: Store,
  cutoff: string,
): Promise<{ findings: number; traces: number }> {
  let findings = 0;
  let traces = 0;
  let seen = 0;
  let cursor: string | undefined;
  do {
    const page = await store.keys('state:', cursor);
    for (const key of page.keys) {
      const issueId = key.slice('state:'.length);
      const state = await loadState(store, issueId);
      if (state) findings += await purgeFindings(store, state, cutoff);
      const trace = await store.get<TraceRecord>(keys.trace(issueId));
      if (trace && trace.checkedAt < cutoff) {
        await store.delete(keys.trace(issueId));
        traces++;
      }
    }
    seen += page.keys.length;
    cursor = page.nextCursor;
  } while (cursor && seen < MAX_PER_RUN);
  return { findings, traces };
}

async function purgeEntity(
  store: Store,
  name: 'scan-record' | 'audit-event',
  cutoff: string,
): Promise<number> {
  let count = 0;
  while (count < MAX_PER_RUN) {
    const page =
      name === 'scan-record'
        ? await listScanRecords(store, { to: cutoff, limit: 50 })
        : await store
            .entity(name)
            .query({ index: 'by-created', to: cutoff, order: 'asc', limit: 50 });
    const expired = page.items.filter(
      (i) => ((i.value as { createdAt?: string }).createdAt ?? '') < cutoff,
    );
    for (const { key } of expired) await store.entity(name).delete(key);
    count += expired.length;
    if (expired.length === 0) break;
  }
  return count;
}

/** Daily purge. Writes one audit event with the counts when anything was removed. */
export async function purgeExpired(deps: PipelineDeps): Promise<PurgeCounts> {
  const now = deps.clock();
  const cutoff = daysBefore(now, deps.settings.retentionDays);
  const originals = await purgeOriginals(deps.store, cutoff);
  const { findings, traces } = await purgeStates(deps.store, cutoff);
  const records = await purgeEntity(deps.store, 'scan-record', cutoff);
  const audit = await purgeEntity(deps.store, 'audit-event', daysBefore(now, AUDIT_DAYS));
  const counts = { originals, findings, traces, records, audit };
  if (originals + findings + traces + records + audit > 0) {
    await writeAuditEvent(deps.store, {
      type: 'retention-purge',
      actorAccountId: 'app',
      issueId: NO_ISSUE,
      details: { ...counts, retentionDays: deps.settings.retentionDays },
      createdAt: now,
    });
  }
  return counts;
}

async function deleteByPrefix(store: Store, prefix: string): Promise<number> {
  let count = 0;
  for (;;) {
    const page = await store.keys(prefix);
    for (const key of page.keys) await store.delete(key);
    count += page.keys.length;
    if (page.keys.length === 0 || !page.nextCursor) return count;
  }
}

/** Issue deleted in Jira: remove everything the app stored for it (audit events stay). */
export async function cleanupIssue(store: Store, issueId: string): Promise<number> {
  let count = 0;
  for (;;) {
    const page = await listOriginalRefs(store, { issueId, limit: 100 });
    for (const { value } of page.items) {
      await store.entity('original-ref').delete(keys.originalRef(value.kvsKey));
    }
    count += page.items.length;
    if (page.items.length === 0) break;
  }
  for (;;) {
    const page = await listScanRecords(store, { issueId, limit: 50 });
    for (const { key } of page.items) await store.entity('scan-record').delete(key);
    count += page.items.length;
    if (page.items.length === 0) break;
  }
  count += await deleteByPrefix(store, keys.originalPrefix(issueId, '').slice(0, -1));
  count += await deleteByPrefix(store, `findings:${issueId}:`);
  for (const key of [keys.state(issueId), keys.note(issueId), keys.trace(issueId)]) {
    if ((await store.get(key)) !== undefined) {
      await store.delete(key);
      count++;
    }
  }
  return count;
}
