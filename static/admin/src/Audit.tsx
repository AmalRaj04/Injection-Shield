import Button from '@atlaskit/button/new';
import React, { useState } from 'react';
import type { AuditEvent } from '../../../src/storage/audit';
import { row, small, stack, table, td, th } from '../../shared/src/styles';
import { Failure, Loading, useResolver } from '../../shared/src/ui';
import { formatTime } from '../../shared/src/view';

const TYPES: Record<AuditEvent['type'], string> = {
  restore: 'Restore',
  confirm: 'Marked reviewed',
  'settings-change': 'Settings changed',
  'backfill-start': 'Backfill started',
  'backfill-cancel': 'Backfill cancelled',
  'demo-run': 'Demo kit run',
  'retention-purge': 'Old data removed',
};

/** Audit details hold keys, counts and issue keys only; shown as compact text. */
function summary(e: AuditEvent): string {
  return Object.entries(e.details)
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
    .join('; ')
    .slice(0, 200);
}

export function Audit(): React.JSX.Element {
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const [res] = useResolver<{ items: AuditEvent[]; nextCursor?: string }>(
    'getAudit',
    cursor ? { cursor } : {},
  );
  if (!res) return <Loading label="Loading audit log" />;
  if (!res.ok) return <Failure {...res.error} />;
  return (
    <div style={stack('space.200')}>
      {res.data.items.length === 0 ? (
        <span style={small}>No audit events yet.</span>
      ) : (
        <table style={table}>
          <thead>
            <tr>
              {['When', 'Event', 'By (account id)', 'Details'].map((h) => (
                <th key={h} style={th} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {res.data.items.map((e, i) => (
              <tr key={`${e.createdAt}-${i}`}>
                <td style={td}>{formatTime(e.createdAt)}</td>
                <td style={td}>{TYPES[e.type]}</td>
                <td style={td}>{e.actorAccountId}</td>
                <td style={td}>{summary(e)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div style={row}>
        <Button isDisabled={cursors.length === 0} onClick={() => setCursors(cursors.slice(0, -1))}>
          Previous
        </Button>
        <Button
          isDisabled={!res.data.nextCursor}
          onClick={() => res.data.nextCursor && setCursors([...cursors, res.data.nextCursor])}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
