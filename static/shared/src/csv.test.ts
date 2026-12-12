import { describe, expect, it } from 'vitest';
import type { DetectionRow } from '../../../src/pipeline/admin';
import { csvCell, detectionsCsv } from './csv';

const row = (over: Partial<DetectionRow> = {}): DetectionRow => ({
  issueId: '10014',
  issueKey: 'SHLD-15',
  projectKey: 'SHLD',
  sourceType: 'comment',
  sourceId: '10001',
  verdict: 'cleaned',
  action: 'cleaned',
  maxSeverity: 'critical',
  tiers: ['H', 'I'],
  ruleIds: ['H1', 'I1'],
  findingCount: 2,
  authorTrust: 'untrusted',
  trigger: 'event',
  createdAt: '2026-12-12T08:00:00.000Z',
  ...over,
});

describe('detections CSV', () => {
  it('writes a header and one line per record, CRLF', () => {
    expect(detectionsCsv([row()])).toBe(
      'time,ticket,project,source,source_id,result,action,severity,rules,findings,author_trust,trigger\r\n' +
        '2026-12-12T08:00:00.000Z,SHLD-15,SHLD,comment,10001,cleaned,cleaned,critical,H1 I1,2,untrusted,event\r\n',
    );
    expect(detectionsCsv([])).toBe(
      'time,ticket,project,source,source_id,result,action,severity,rules,findings,author_trust,trigger\r\n',
    );
  });

  it('quotes separators and defuses formula starts', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    for (const start of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx']) {
      expect(
        csvCell(start)
          .replace(/^"/, '')
          .startsWith(`'${start.charAt(0)}`),
      ).toBe(true);
    }
    expect(csvCell(3)).toBe('3');
  });
});
