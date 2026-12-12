import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import React, { Fragment, useState } from 'react';
import type { RuleId, Verdict } from '../../../src/engine/types';
import type { DetectionRow, ProjectRef } from '../../../src/pipeline/admin';
import { input, linkButton, row, small, stack, table, td, th } from '../../shared/src/styles';
import { Failure, IssueLink, Loading, useResolver } from '../../shared/src/ui';
import { formatTime, RULE_NAMES, severityAppearance, verdictLozenge } from '../../shared/src/view';
import { ExportCsv } from './ExportCsv';

// Detections (SPEC §12.2). Records hold no ticket text; the X-ray lives in the issue panel.

const VERDICTS: Verdict[] = ['cleaned', 'flagged', 'restored', 'error', 'clean'];

export function Detections(props: { projects: ProjectRef[] }): React.JSX.Element {
  const [projectKey, setProjectKey] = useState('');
  const [verdict, setVerdict] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const payload: Record<string, string> = {};
  if (projectKey) payload.projectKey = projectKey;
  if (verdict) payload.verdict = verdict;
  if (from) payload.from = `${from}T00:00:00.000Z`;
  if (to) payload.to = `${to}T23:59:59.999Z`;
  const filters = { ...payload };
  const cursor = cursors.at(-1);
  if (cursor) payload.cursor = cursor;
  const [res] = useResolver<{ items: DetectionRow[]; nextCursor?: string }>(
    'listDetections',
    payload,
  );
  const resetPaging =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setCursors([]);
      set(v);
    };

  return (
    <div style={stack('space.200')}>
      <form style={row} aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
        <label style={row}>
          Project
          <select
            style={input}
            value={projectKey}
            onChange={(e) => resetPaging(setProjectKey)(e.target.value)}
          >
            <option value="">All</option>
            {props.projects.map((p) => (
              <option key={p.key} value={p.key}>
                {p.key}
              </option>
            ))}
          </select>
        </label>
        <label style={row}>
          Result
          <select
            style={input}
            value={verdict}
            onChange={(e) => resetPaging(setVerdict)(e.target.value)}
          >
            <option value="">All</option>
            {VERDICTS.map((v) => (
              <option key={v} value={v}>
                {verdictLozenge(v)[0]}
              </option>
            ))}
          </select>
        </label>
        <label style={row}>
          From
          <input
            type="date"
            style={input}
            value={from}
            onChange={(e) => resetPaging(setFrom)(e.target.value)}
          />
        </label>
        <label style={row}>
          To
          <input
            type="date"
            style={input}
            value={to}
            onChange={(e) => resetPaging(setTo)(e.target.value)}
          />
        </label>
      </form>
      <ExportCsv filters={filters} />
      {!res ? (
        <Loading label="Loading detections" />
      ) : !res.ok ? (
        <Failure {...res.error} />
      ) : res.data.items.length === 0 ? (
        <span style={small}>No scans match these filters.</span>
      ) : (
        <table style={table}>
          <thead>
            <tr>
              {['Time', 'Ticket', 'Source', 'Result', 'Severity', 'Rules', 'Trigger'].map((h) => (
                <th key={h} style={th} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {res.data.items.map((r) => {
              const id = `${r.issueId}-${r.sourceType}-${r.sourceId}-${r.createdAt}`;
              const [label, appearance] = verdictLozenge(r.verdict);
              return (
                <Fragment key={id}>
                  <tr>
                    <td style={td}>{formatTime(r.createdAt)}</td>
                    <td style={td}>
                      <IssueLink issueKey={r.issueKey} />
                    </td>
                    <td style={td}>{r.sourceType}</td>
                    <td style={td}>
                      <Lozenge appearance={appearance}>{label}</Lozenge>
                    </td>
                    <td style={td}>
                      {r.maxSeverity === 'none' ? (
                        '—'
                      ) : (
                        <Lozenge appearance={severityAppearance(r.maxSeverity)}>
                          {r.maxSeverity}
                        </Lozenge>
                      )}
                    </td>
                    <td style={td}>
                      {r.ruleIds.length === 0 ? (
                        '—'
                      ) : (
                        <button
                          type="button"
                          style={linkButton}
                          aria-expanded={open === id}
                          onClick={() => setOpen(open === id ? null : id)}
                        >
                          {r.ruleIds.join(', ')}
                        </button>
                      )}
                    </td>
                    <td style={td}>{r.trigger}</td>
                  </tr>
                  {open === id ? (
                    <tr>
                      <td style={td} colSpan={7}>
                        <ul style={{ margin: 0 }}>
                          {r.ruleIds.map((rule: RuleId) => (
                            <li key={rule}>
                              {RULE_NAMES[rule]} ({rule})
                            </li>
                          ))}
                        </ul>
                        <span style={small}>
                          {r.findingCount} finding(s). Open the ticket to see the X-ray view.
                        </span>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      <div style={row}>
        <Button isDisabled={cursors.length === 0} onClick={() => setCursors(cursors.slice(0, -1))}>
          Previous
        </Button>
        <Button
          isDisabled={!res?.ok || !res.data.nextCursor}
          onClick={() => {
            if (res?.ok && res.data.nextCursor) setCursors([...cursors, res.data.nextCursor]);
          }}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
