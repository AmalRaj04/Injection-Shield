import type { DetectionRow } from '../../../src/pipeline/admin';

// Detections as CSV (SPEC §11.3). Records hold no ticket text; cells that a spreadsheet would run
// as a formula (= + - @, tab, carriage return) are prefixed with an apostrophe.

const HEADER = [
  'time',
  'ticket',
  'project',
  'source',
  'source_id',
  'result',
  'action',
  'severity',
  'rules',
  'findings',
  'author_trust',
  'trigger',
];

const FORMULA_START = new Set(['=', '+', '-', '@', '\t', '\r']);

export function csvCell(value: string | number): string {
  let text = String(value);
  if (text.length > 0 && FORMULA_START.has(text.charAt(0))) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function detectionsCsv(rows: readonly DetectionRow[]): string {
  const lines = rows.map((r) =>
    [
      r.createdAt,
      r.issueKey,
      r.projectKey,
      r.sourceType,
      r.sourceId,
      r.verdict,
      r.action,
      r.maxSeverity,
      r.ruleIds.join(' '),
      r.findingCount,
      r.authorTrust,
      r.trigger,
    ]
      .map(csvCell)
      .join(','),
  );
  return [HEADER.join(','), ...lines].join('\r\n') + '\r\n';
}
