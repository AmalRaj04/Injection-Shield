import Button from '@atlaskit/button/new';
import React, { useState } from 'react';
import type { DetectionRow } from '../../../src/pipeline/admin';
import { call } from '../../shared/src/call';
import { detectionsCsv } from '../../shared/src/csv';
import { row, small } from '../../shared/src/styles';
import { CopyButton } from '../../shared/src/ui';

// Export the filtered detections (up to 1,000 rows) as CSV: a download, with copy as the fallback
// when the browser blocks downloads from the app frame.

const MAX_PAGES = 20;

export function ExportCsv(props: { filters: Record<string, string> }): React.JSX.Element {
  const [busy, setBusy] = useState(false);
  const [csv, setCsv] = useState<{ text: string; rows: number; more: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const exportCsv = async () => {
    setBusy(true);
    setError(null);
    const rows: DetectionRow[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      const res = await call<{ items: DetectionRow[]; nextCursor?: string }>('listDetections', {
        ...props.filters,
        ...(cursor ? { cursor } : {}),
      });
      if (!res.ok) {
        setError(res.error.message);
        setBusy(false);
        return;
      }
      rows.push(...res.data.items);
      cursor = res.data.nextCursor;
      pages++;
    } while (cursor && pages < MAX_PAGES);
    const text = detectionsCsv(rows);
    setCsv({ text, rows: rows.length, more: cursor !== undefined });
    setBusy(false);
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'injection-shield-detections.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      // Copy below still works.
    }
  };

  return (
    <div style={row}>
      <Button isLoading={busy} onClick={() => void exportCsv()}>
        Export CSV
      </Button>
      {csv ? (
        <>
          <span role="status" style={small}>
            {csv.rows} rows{csv.more ? ' (first 1,000; narrow the filters for more)' : ''}. If no
            download started:
          </span>
          <CopyButton text={csv.text} label="Copy CSV" />
        </>
      ) : null}
      {error ? <span style={small}>{error}</span> : null}
    </div>
  );
}
