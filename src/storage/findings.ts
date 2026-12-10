import type { Finding } from '../engine/index';
import type { FileExcerpt } from '../extractors/excerpt';
import { keys } from './keys';
import type { Store } from './store';

export const FINDINGS_MAX_BYTES = 200_000;

export interface StoredFindings {
  findings: Finding[];
  /** Number of findings before truncation. */
  total: number;
  /** Attachments only: the parts of the file the X-ray shows. */
  excerpt?: FileExcerpt;
}

const bytes = (v: unknown): number => Buffer.byteLength(JSON.stringify(v), 'utf8');

/** Keep as many findings as fit in 200 KB (SPEC §8.1), in their original order. */
export function fitFindings(findings: readonly Finding[]): StoredFindings {
  const stored: StoredFindings = { findings: [], total: findings.length };
  let size = bytes(stored);
  for (const f of findings) {
    const extra = bytes(f) + 1;
    if (size + extra > FINDINGS_MAX_BYTES) break;
    stored.findings.push(f);
    size += extra;
  }
  return stored;
}

export async function saveFindings(
  store: Store,
  issueId: string,
  sourceKey: string,
  findings: readonly Finding[],
  excerpt?: FileExcerpt,
): Promise<StoredFindings> {
  const stored = fitFindings(findings);
  if (excerpt) stored.excerpt = excerpt;
  await store.set(keys.findings(issueId, sourceKey), stored);
  return stored;
}

export function loadFindings(
  store: Store,
  issueId: string,
  sourceKey: string,
): Promise<StoredFindings | undefined> {
  return store.get<StoredFindings>(keys.findings(issueId, sourceKey));
}
