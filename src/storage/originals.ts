import { stableStringify } from '../engine/index';
import { sha256 } from '../lib/hash';
import { keys } from './keys';
import { TRANSACTION_MAX_OPS, type Page, type Store } from './store';

// Originals are stored before any rewrite (FR-NEU-4) so agents can restore them.

/** KVS values are limited to ~240 KiB; chunks are counted in UTF-8 bytes, not characters. */
export const CHUNK_BYTES = 180_000;

export interface OriginalManifest {
  chunks: number;
  hash: string;
  sizeBytes: number;
  storedAt: string;
  format: 'adf' | 'text';
}

/** Entity `original-ref`: lets retention and cleanup find originals by time and issue. */
export interface OriginalRef {
  issueId: string;
  sourceKey: string;
  kvsKey: string;
  storedAt: string;
}

export class OriginalIntegrityError extends Error {
  constructor() {
    super('stored original failed its hash check');
  }
}

/** Split on code-point boundaries so that each piece is at most `maxBytes` in UTF-8. */
export function splitUtf8(text: string, maxBytes: number): string[] {
  const out: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const n = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    if (size + n > maxBytes && current !== '') {
      out.push(current);
      current = '';
      size = 0;
    }
    current += ch;
    size += n;
  }
  if (current !== '' || out.length === 0) out.push(current);
  return out;
}

export const MANIFEST_SUFFIX = /:(\d{1,10})$/;

async function nextSeq(store: Store, issueId: string, sourceKey: string): Promise<number> {
  const prefix = keys.originalPrefix(issueId, sourceKey);
  let max = 0;
  let cursor: string | undefined;
  do {
    const page = await store.keys(prefix, cursor);
    for (const k of page.keys) {
      const m = MANIFEST_SUFFIX.exec(k.slice(prefix.length - 1));
      if (m?.[1]) max = Math.max(max, Number(m[1]));
    }
    cursor = page.nextCursor;
  } while (cursor);
  return max + 1;
}

/**
 * Store `content` (ADF doc or text) and return its key. `hash` must be `contentHash(content)`.
 * Chunks and manifest go in one transaction when they fit; otherwise chunks first and the
 * manifest last, so a manifest always means a complete original.
 */
export async function storeOriginal(
  store: Store,
  args: {
    issueId: string;
    sourceKey: string;
    content: unknown;
    hash: string;
    format: OriginalManifest['format'];
    now: string;
  },
): Promise<string> {
  const json = stableStringify(args.content);
  if (sha256(json) !== args.hash) throw new OriginalIntegrityError();
  const origKey = keys.original(
    args.issueId,
    args.sourceKey,
    await nextSeq(store, args.issueId, args.sourceKey),
  );
  const chunks = splitUtf8(json, CHUNK_BYTES).map((value, n) => ({
    key: keys.originalChunk(origKey, n),
    value,
  }));
  const manifest: OriginalManifest = {
    chunks: chunks.length,
    hash: args.hash,
    sizeBytes: Buffer.byteLength(json, 'utf8'),
    storedAt: args.now,
    format: args.format,
  };
  if (chunks.length + 1 <= TRANSACTION_MAX_OPS) {
    await store.setAll([...chunks, { key: origKey, value: manifest }]);
  } else {
    for (const c of chunks) await store.set(c.key, c.value);
    await store.set(origKey, manifest);
  }
  return origKey;
}

/** Reassemble and verify an original. Undefined when there is no (complete) original. */
export async function loadOriginal(
  store: Store,
  origKey: string,
): Promise<{ content: unknown; manifest: OriginalManifest } | undefined> {
  const manifest = await store.get<OriginalManifest>(origKey);
  if (!manifest) return undefined;
  const parts: string[] = [];
  for (let n = 0; n < manifest.chunks; n++) {
    const part = await store.get<string>(keys.originalChunk(origKey, n));
    if (typeof part !== 'string') throw new OriginalIntegrityError();
    parts.push(part);
  }
  const json = parts.join('');
  if (sha256(json) !== manifest.hash) throw new OriginalIntegrityError();
  return { content: JSON.parse(json) as unknown, manifest };
}

export async function writeOriginalRef(store: Store, ref: OriginalRef): Promise<void> {
  await store.entity<OriginalRef>('original-ref').set(keys.originalRef(ref.kvsKey), ref);
}

/** Refs stored before `before` (for retention), oldest first. */
export function listOriginalRefs(
  store: Store,
  q: { before?: string; issueId?: string; limit?: number; cursor?: string },
): Promise<Page<OriginalRef>> {
  return store.entity<OriginalRef>('original-ref').query({
    index: q.issueId ? 'by-issue-stored' : 'by-stored',
    ...(q.issueId ? { partition: [q.issueId] } : {}),
    ...(q.before ? { to: q.before } : {}),
    order: 'asc',
    limit: Math.min(Math.max(q.limit ?? 100, 1), 100),
    ...(q.cursor ? { cursor: q.cursor } : {}),
  });
}
