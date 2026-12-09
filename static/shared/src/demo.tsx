import SectionMessage from '@atlaskit/section-message';
import React from 'react';
import type { DemoResult } from '../../../src/pipeline/demoKit';
import { small, stack, table, td, th } from './styles';
import { IssueLink } from './ui';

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
