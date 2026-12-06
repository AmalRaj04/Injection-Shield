// The storage surface the repositories use. Production binds @forge/kvs (`forgeStore.ts`);
// tests bind an in-memory fake (`testing/fakeStore.ts`).

export interface Page<T> {
  items: { key: string; value: T }[];
  nextCursor?: string;
}

export interface IndexQuery {
  index: string;
  /** Values for the index's partition attributes, in order. */
  partition?: string[];
  /** Inclusive range on the index's range attribute (ISO timestamps here). */
  from?: string;
  to?: string;
  order: 'asc' | 'desc';
  limit: number;
  cursor?: string;
}

export interface EntityStore<T> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  query(q: IndexQuery): Promise<Page<T>>;
}

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  /** Keys starting with `prefix`, one page at a time. */
  keys(prefix: string, cursor?: string): Promise<{ keys: string[]; nextCursor?: string }>;
  /** All-or-nothing write of up to 25 keys (a KVS transaction). */
  setAll(items: { key: string; value: unknown }[]): Promise<void>;
  entity<T>(name: EntityName): EntityStore<T>;
}

export type EntityName = 'scan-record' | 'audit-event' | 'original-ref';

/** Mirrors the entity indexes in manifest.yml (SPEC §3). */
export const ENTITY_INDEXES: Record<
  EntityName,
  Record<string, { partition: string[]; range: string }>
> = {
  'scan-record': {
    'by-created': { partition: [], range: 'createdAt' },
    'by-project-created': { partition: ['projectKey'], range: 'createdAt' },
    'by-issue-created': { partition: ['issueId'], range: 'createdAt' },
    'by-verdict-created': { partition: ['verdict'], range: 'createdAt' },
  },
  'audit-event': {
    'by-created': { partition: [], range: 'createdAt' },
    'by-issue-created': { partition: ['issueId'], range: 'createdAt' },
  },
  'original-ref': {
    'by-stored': { partition: [], range: 'storedAt' },
    'by-issue-stored': { partition: ['issueId'], range: 'storedAt' },
  },
};

export const TRANSACTION_MAX_OPS = 25;
