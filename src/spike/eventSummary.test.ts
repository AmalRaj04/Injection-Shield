import { describe, expect, it } from 'vitest';
import { keyPaths, summarizeEvent } from './eventSummary';

const event = {
  eventType: 'avi:jira:commented:issue',
  atlassianId: '5f00',
  timestamp: 1_000,
  issue: { id: '10001', key: 'SHLD-1', fields: { summary: 'secret words' } },
  comment: {
    id: '20002',
    body: { type: 'doc' },
    author: { accountType: 'customer', displayName: 'Jo' },
  },
};

describe('spike event summary', () => {
  it('extracts ids, type, actor and delay without values', () => {
    const s = summarizeEvent(event, 4_000);
    expect(s).toMatchObject({
      kind: 'avi:jira:commented:issue',
      issueId: '10001',
      sourceKey: 'comment:20002',
      action: 'actorType=customer;atlassianId=true',
      ms: 3_000,
    });
    const serialized = JSON.stringify(s);
    expect(serialized).not.toContain('secret');
    expect(serialized).not.toContain('Jo"');
    expect(serialized).not.toContain('SHLD-1');
  });

  it('lists key paths to a bounded depth', () => {
    expect(keyPaths({ a: { b: { c: { d: 1 } } } })).toEqual(['a', 'a.b', 'a.b.c']);
  });

  it('copes with non-object input', () => {
    expect(summarizeEvent(null, 0)).toMatchObject({
      kind: 'unknown',
      action: 'actorType=none;atlassianId=false',
    });
  });
});
