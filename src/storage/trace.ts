import type { CopyMatch } from '../engine/index';
import { keys } from './keys';
import type { Store } from './store';

// Contamination trace result for one origin issue (UPGRADE U-8). Ids, keys and enums only.

export type CopyVia = 'link' | 'remote-link' | 'jql';

export interface CopyLink {
  issueId: string;
  issueKey: string;
  projectKey: string;
  via: CopyVia;
  match: CopyMatch;
  /** Source keys of the copy that matched, e.g. `description:description`, `comment:10021`. */
  sources: string[];
  /** Protected project: scanned as untrusted content. Otherwise: label and property only. */
  handling: 'scanned' | 'flagged-only';
  foundAt: string;
}

export interface TraceRecord {
  checkedAt: string;
  candidates: number;
  links: CopyLink[];
}

export const MAX_COPY_LINKS = 50;

export function loadTrace(store: Store, issueId: string): Promise<TraceRecord | undefined> {
  return store.get<TraceRecord>(keys.trace(issueId));
}

export async function saveTrace(store: Store, issueId: string, record: TraceRecord): Promise<void> {
  await store.set(keys.trace(issueId), { ...record, links: record.links.slice(0, MAX_COPY_LINKS) });
}
