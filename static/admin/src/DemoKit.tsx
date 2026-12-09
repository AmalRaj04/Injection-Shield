import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import React, { useState } from 'react';
import type { PanelResult } from '../../../src/pipeline/panel';
import type { ProjectRef } from '../../../src/pipeline/admin';
import type { DemoResult } from '../../../src/pipeline/demoKit';
import { call } from '../../shared/src/call';
import { input, row, small, stack, table, td, th } from '../../shared/src/styles';
import { Failure, IssueLink } from '../../shared/src/ui';

const EXPECTED: Record<string, string> = { cleaned: 'Cleaned', flagged: 'Flagged', clean: 'Clean' };

export function DemoResultTable(props: { result: DemoResult }): React.JSX.Element {
  return (
    <div style={stack('space.100')}>
      {props.result.protectedNow ? (
        <SectionMessage appearance="information">
          {props.result.projectKey} is now protected.
        </SectionMessage>
      ) : null}
      <table style={table}>
        <thead>
          <tr>
            {['', 'Ticket', 'Expected', 'What to look for'].map((h) => (
              <th key={h} style={th} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.result.tickets.map((t) => (
            <tr key={t.key}>
              <td style={td}>{t.id}</td>
              <td style={td}>
                <IssueLink issueKey={t.key} />
              </td>
              <td style={td}>{EXPECTED[t.expected]}</td>
              <td style={td}>{t.shows}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <span style={small}>
        Open each ticket in 1–3 minutes and look at the Injection Shield panel.
      </span>
    </div>
  );
}

export function DemoKit(props: { projects: ProjectRef[] }): React.JSX.Element {
  const [projectKey, setProjectKey] = useState(props.projects[0]?.key ?? '');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<PanelResult<DemoResult> | null>(null);
  const run = async () => {
    setBusy(true);
    setRes(await call<DemoResult>('runDemoKit', { projectKey }));
    setBusy(false);
  };
  return (
    <div style={stack('space.200')}>
      <span>
        Creates five sample tickets with hidden instructions, a data-leaking image, a visible
        instruction, a clean ticket and a linked engineering copy. Uses reserved example domains
        only.
      </span>
      <div style={row}>
        <label style={row}>
          Service project
          <select style={input} value={projectKey} onChange={(e) => setProjectKey(e.target.value)}>
            {props.projects.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name} ({p.key})
              </option>
            ))}
          </select>
        </label>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!projectKey}
          onClick={() => void run()}
        >
          Create demo tickets
        </Button>
      </div>
      {res === null ? null : res.ok ? (
        <DemoResultTable result={res.data} />
      ) : (
        <Failure {...res.error} />
      )}
      <span style={small}>
        Attachment demo: attach corpus/files/hidden-white-text.pdf from the app&apos;s repository to
        any ticket in a protected project.
      </span>
    </div>
  );
}
