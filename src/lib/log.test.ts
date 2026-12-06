import { describe, expect, it, vi } from 'vitest';
import { formatLine, log, type LogFields } from './log';

describe('log', () => {
  it('formats allowed fields as one JSON line', () => {
    const line = formatLine(
      'info',
      'job.start',
      { issueId: '10001', ms: 12 },
      '2026-12-05T00:00:00.000Z',
    );
    expect(JSON.parse(line)).toEqual({
      ts: '2026-12-05T00:00:00.000Z',
      level: 'info',
      event: 'job.start',
      issueId: '10001',
      ms: 12,
    });
  });

  it('drops keys outside the allow-list at runtime', () => {
    const smuggled = { issueId: '1', text: 'secret ticket body' } as unknown as LogFields;
    const line = formatLine('warn', 'x', smuggled, 't');
    expect(line).not.toContain('secret');
    expect(JSON.parse(line)).not.toHaveProperty('text');
  });

  it('rejects disallowed keys at compile time', () => {
    // @ts-expect-error text is not an allowed log field
    const fields: LogFields = { text: 'nope' };
    expect(fields).toBeDefined();
  });

  it('writes through console.log', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    log.error('job.end', { status: 'error', attempt: 2 });
    expect(spy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(String(spy.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(parsed).toMatchObject({ level: 'error', event: 'job.end', status: 'error', attempt: 2 });
    spy.mockRestore();
  });
});
