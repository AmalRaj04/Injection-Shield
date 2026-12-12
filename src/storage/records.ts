import type {
  Action,
  AuthorTrust,
  RuleId,
  Severity,
  SourceType,
  Tier,
  Verdict,
} from '../engine/index';
import { keys } from './keys';
import type { IndexQuery, Page, Store } from './store';

/** Entity `scan-record` (manifest): one row per scan, for the admin Detections tab. */
export interface ScanRecord {
  issueId: string;
  issueKey: string;
  projectKey: string;
  sourceType: SourceType;
  sourceId: string;
  verdict: Verdict;
  action: Action;
  maxSeverity: Severity | 'none';
  tiers: Tier[];
  ruleIds: RuleId[];
  findingCount: number;
  authorTrust: AuthorTrust;
  trigger: 'event' | 'backfill' | 'demo' | 'manual' | 'propagation';
  engineVersion: string;
  rulesetVersion: string;
  durationMs: number;
  createdAt: string;
}

export async function writeScanRecord(store: Store, rec: ScanRecord): Promise<string> {
  const key = keys.scanRecord(rec.issueId, `${rec.sourceType}:${rec.sourceId}`, rec.createdAt);
  await store.entity<ScanRecord>('scan-record').set(key, rec);
  return key;
}

export interface ScanRecordQuery {
  issueId?: string;
  projectKey?: string;
  verdict?: Verdict;
  from?: string;
  to?: string;
  limit?: number;
  cursor?: string;
}

/** Newest first, using the most specific index (issue > project > verdict > all). */
export function listScanRecords(store: Store, q: ScanRecordQuery = {}): Promise<Page<ScanRecord>> {
  const [index, partition]: [string, string[] | undefined] = q.issueId
    ? ['by-issue-created', [q.issueId]]
    : q.projectKey
      ? ['by-project-created', [q.projectKey]]
      : q.verdict
        ? ['by-verdict-created', [q.verdict]]
        : ['by-created', undefined];
  const query: IndexQuery = {
    index,
    order: 'desc',
    limit: Math.min(Math.max(q.limit ?? 50, 1), 50),
  };
  if (partition) query.partition = partition;
  if (q.from) query.from = q.from;
  if (q.to) query.to = q.to;
  if (q.cursor) query.cursor = q.cursor;
  return store.entity<ScanRecord>('scan-record').query(query);
}
