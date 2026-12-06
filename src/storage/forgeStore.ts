import { kvs, Sort, WhereConditions } from '@forge/kvs';
import type { EntityName, EntityStore, IndexQuery, Page, Store } from './store';

// Production binding of the Store interface to Forge Key-Value Store.

function toPage<T>(res: { results: { key: string; value: T }[]; nextCursor?: string }): Page<T> {
  const page: Page<T> = { items: res.results.map((r) => ({ key: r.key, value: r.value })) };
  if (res.nextCursor) page.nextCursor = res.nextCursor;
  return page;
}

function entityStore<T>(name: EntityName): EntityStore<T> {
  const e = kvs.entity<T>(name);
  return {
    get: (key) => e.get(key),
    set: (key, value) => e.set(key, value),
    delete: (key) => e.delete(key),
    async query(q: IndexQuery) {
      let b = e
        .query()
        .index(q.index, q.partition ? { partition: q.partition } : undefined)
        .sort(q.order === 'asc' ? Sort.ASC : Sort.DESC)
        .limit(q.limit);
      if (q.from !== undefined || q.to !== undefined) {
        b = b.where(WhereConditions.between(q.from ?? '', q.to ?? '\uffff'));
      }
      if (q.cursor) b = b.cursor(q.cursor);
      return toPage(await b.getMany());
    },
  };
}

export const forgeStore: Store = {
  get: (key) => kvs.get(key),
  set: (key, value) => kvs.set(key, value),
  delete: (key) => kvs.delete(key),
  async keys(prefix, cursor) {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = toPage(await q.getMany<unknown>());
    return {
      keys: page.items.map((i) => i.key),
      ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
    };
  },
  async setAll(items) {
    const tx = kvs.transact();
    for (const { key, value } of items) tx.set(key, value);
    await tx.execute();
  },
  entity: entityStore,
};
