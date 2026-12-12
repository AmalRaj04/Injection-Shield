import type { SourceType } from '../engine/index';

// KVS key builders (SPEC §8.1). Every key is checked against the KVS key rules.

export const KEY_PATTERN = /^(?!\s{1,500}$)[a-zA-Z0-9:._\s#-]{1,500}$/;

export function checkKey(key: string): string {
  if (!KEY_PATTERN.test(key)) throw new Error('invalid storage key');
  return key;
}

/** `<sourceType>:<sourceId>`, e.g. `comment:10001`, `description:description`. */
export function sourceKey(sourceType: SourceType, sourceId: string): string {
  return checkKey(`${sourceType}:${sourceId}`);
}

export const keys = {
  settings: (): string => 'settings',
  state: (issueId: string): string => checkKey(`state:${issueId}`),
  findings: (issueId: string, source: string): string => checkKey(`findings:${issueId}:${source}`),
  originalPrefix: (issueId: string, source: string): string =>
    checkKey(`orig:${issueId}:${source}:`),
  original: (issueId: string, source: string, seq: number): string =>
    checkKey(`orig:${issueId}:${source}:${seq}`),
  originalChunk: (origKey: string, n: number): string => checkKey(`${origKey}:c${n}`),
  account: (accountId: string): string => checkKey(`acct:${accountId}`),
  note: (issueId: string): string => checkKey(`note:${issueId}`),
  trace: (issueId: string): string => checkKey(`trace:${issueId}`),
  backfill: (runId: string): string => checkKey(`backfill:${runId}`),
  demoLast: (): string => 'demo:last',
  shieldField: (): string => 'field:shield-status',
  recipeDone: (): string => 'recipe:done',
  scanRecord: (issueId: string, source: string, createdAt: string): string =>
    checkKey(`sr:${issueId}:${source}:${createdAt}`),
  auditEvent: (createdAt: string, id: string): string => checkKey(`ae:${createdAt}:${id}`),
  originalRef: (origKey: string): string => checkKey(`or:${origKey}`),
};
