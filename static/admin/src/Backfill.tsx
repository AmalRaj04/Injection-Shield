import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import React, { useState } from 'react';
import type { BackfillRun } from '../../../src/pipeline/backfill';
import { call } from '../../shared/src/call';
import { card, heading, input, row, small, stack } from '../../shared/src/styles';
import { useResolver } from '../../shared/src/ui';
import { formatTime } from '../../shared/src/view';

// "Scan recent tickets" (SPEC §7.9): backfill a protected project after turning protection on.

function statusLine(run: BackfillRun): string {
  const counts = `${run.issues} tickets, ${run.jobsQueued} parts queued`;
  if (run.status === 'running') return `Scanning ${run.projectKey}: ${counts} so far…`;
  if (run.status === 'cancelled') return `Stopped ${formatTime(run.finishedAt)}: ${counts}.`;
  const cap = run.capped ? ' Stopped at the 500-ticket limit.' : '';
  return `Last run ${formatTime(run.finishedAt)} (${run.projectKey}, last ${run.days} days): ${counts}.${cap}`;
}

export function Backfill(props: { projects: readonly string[] }): React.JSX.Element {
  const [res, reload] = useResolver<BackfillRun | null>('getBackfill', {});
  const [project, setProject] = useState(props.projects[0] ?? '');
  const [days, setDays] = useState(7);
  const [clean, setClean] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = res?.ok ? res.data : null;
  const running = run?.status === 'running';

  const act = async (name: 'startBackfill' | 'cancelBackfill') => {
    setError(null);
    const r = await call<BackfillRun | null>(
      name,
      name === 'startBackfill' ? { projectKey: project, days, clean } : {},
    );
    if (!r.ok) setError(r.error.message);
    reload();
  };

  return (
    <section style={card} aria-label="Scan recent tickets">
      <strong style={heading}>Scan recent tickets</strong>
      <span style={small}>
        New and edited tickets are scanned automatically. Use this once after protecting a project
        to check tickets updated in the last days (up to 500).
      </span>
      {props.projects.length === 0 ? (
        <span style={small}>Protect a project first.</span>
      ) : (
        <div style={stack('space.100')}>
          <label style={stack('space.050')}>
            <span style={small}>Project</span>
            <select style={input} value={project} onChange={(e) => setProject(e.target.value)}>
              {props.projects.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label style={stack('space.050')}>
            <span style={small}>Updated in the last days (1–30)</span>
            <input
              type="number"
              min={1}
              max={30}
              style={input}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            />
          </label>
          <label style={row}>
            <input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} />
            <span style={small}>Clean hidden content too (otherwise flag only)</span>
          </label>
          <div style={row}>
            <Button
              appearance="primary"
              isDisabled={running}
              onClick={() => void act('startBackfill')}
            >
              Scan recent tickets
            </Button>
            {running ? (
              <Button appearance="subtle" onClick={() => void act('cancelBackfill')}>
                Stop
              </Button>
            ) : null}
            <Button appearance="subtle" onClick={reload}>
              Refresh
            </Button>
          </div>
        </div>
      )}
      {run ? (
        <span role="status" style={small}>
          {statusLine(run)}
        </span>
      ) : null}
      {error ? <SectionMessage appearance="error">{error}</SectionMessage> : null}
    </section>
  );
}
