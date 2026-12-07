const ALLOWED_KEYS = [
  'issueId',
  'sourceKey',
  'jobId',
  'eventId',
  'ruleIds',
  'findingCount',
  'verdict',
  'action',
  'ms',
  'status',
  'attempt',
  'reason',
  'kind',
  'bytes',
  'pages',
  'count',
] as const;

export type LogKey = (typeof ALLOWED_KEYS)[number];
export type LogValue = string | number | boolean | undefined;
export type LogFields = Partial<Record<LogKey, LogValue>>;
type Level = 'info' | 'warn' | 'error';

const allowed: ReadonlySet<string> = new Set(ALLOWED_KEYS);

export function formatLine(level: Level, event: string, fields: LogFields, ts: string): string {
  const safe: Record<string, LogValue> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (allowed.has(key) && value !== undefined) safe[key] = value;
  }
  return JSON.stringify({ ts, level, event, ...safe });
}

function emit(level: Level, event: string, fields: LogFields): void {
  console.log(formatLine(level, event, fields, new Date().toISOString()));
}

export const log = {
  info: (event: string, fields: LogFields = {}): void => emit('info', event, fields),
  warn: (event: string, fields: LogFields = {}): void => emit('warn', event, fields),
  error: (event: string, fields: LogFields = {}): void => emit('error', event, fields),
};
