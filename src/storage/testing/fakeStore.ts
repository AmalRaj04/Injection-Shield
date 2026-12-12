import {
  ENTITY_INDEXES,
  TRANSACTION_MAX_OPS,
  type EntityName,
  type EntityStore,
  type IndexQuery,
  type Page,
  type Store,
} from '../store';

// In-memory Store for tests. Test-only; excluded from coverage.

const PAGE = 100;

function clone<T>(v: T): T {
  return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}

class FakeEntity<T> implements EntityStore<T> {
  readonly rows = new Map<string, T>();
  constructor(private readonly name: EntityName) {}

  async get(key: string): Promise<T | undefined> {
    return clone(this.rows.get(key));
  }

  async set(key: string, value: T): Promise<void> {
    // Like Forge: an indexed attribute must not be empty.
    for (const def of Object.values(ENTITY_INDEXES[this.name])) {
      for (const f of [...def.partition, def.range]) {
        const v = (value as Record<string, unknown>)[f];
        if (typeof v !== 'string' || v === '') throw new Error(`empty indexed attribute ${f}`);
      }
    }
    this.rows.set(key, clone(value));
  }

  async delete(key: string): Promise<void> {
    this.rows.delete(key);
  }

  async query(q: IndexQuery): Promise<Page<T>> {
    const def = ENTITY_INDEXES[this.name][q.index];
    if (!def) throw new Error(`unknown index ${q.index}`);
    const field = (v: T, f: string): string => String((v as Record<string, unknown>)[f] ?? '');
    const matches = [...this.rows.entries()]
      .filter(([, v]) => def.partition.every((p, i) => field(v, p) === q.partition?.[i]))
      .filter(([, v]) => {
        const r = field(v, def.range);
        return (q.from === undefined || r >= q.from) && (q.to === undefined || r <= q.to);
      })
      .sort(([ka, a], [kb, b]) => {
        const c = field(a, def.range).localeCompare(field(b, def.range)) || ka.localeCompare(kb);
        return q.order === 'asc' ? c : -c;
      });
    const start = q.cursor ? Number(q.cursor) : 0;
    const slice = matches.slice(start, start + q.limit);
    const page: Page<T> = { items: slice.map(([key, value]) => ({ key, value: clone(value) })) };
    if (start + q.limit < matches.length) page.nextCursor = String(start + q.limit);
    return page;
  }
}

export class FakeStore implements Store {
  readonly data = new Map<string, unknown>();
  readonly entities = new Map<EntityName, FakeEntity<unknown>>();
  /** Number of `setAll` (transaction) calls, to check write strategy. */
  transactions = 0;
  /** When set, the next `set` of a key starting with this prefix throws (failure injection). */
  failOnSetPrefix: string | undefined;

  async get<T>(key: string): Promise<T | undefined> {
    return clone(this.data.get(key) as T | undefined);
  }

  async set<T>(key: string, value: T): Promise<void> {
    if (this.failOnSetPrefix !== undefined && key.startsWith(this.failOnSetPrefix)) {
      this.failOnSetPrefix = undefined;
      throw new Error('injected failure');
    }
    this.data.set(key, clone(value));
  }

  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }

  async keys(prefix: string, cursor?: string): Promise<{ keys: string[]; nextCursor?: string }> {
    const all = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    const start = cursor ? Number(cursor) : 0;
    const out: { keys: string[]; nextCursor?: string } = { keys: all.slice(start, start + PAGE) };
    if (start + PAGE < all.length) out.nextCursor = String(start + PAGE);
    return out;
  }

  async setAll(items: { key: string; value: unknown }[]): Promise<void> {
    if (items.length > TRANSACTION_MAX_OPS) throw new Error('too many operations in transaction');
    this.transactions++;
    for (const { key, value } of items) this.data.set(key, clone(value));
  }

  entity<T>(name: EntityName): EntityStore<T> {
    let e = this.entities.get(name);
    if (!e) {
      e = new FakeEntity<unknown>(name);
      this.entities.set(name, e);
    }
    return e as EntityStore<T>;
  }
}
