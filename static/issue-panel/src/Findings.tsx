import Lozenge from '@atlaskit/lozenge';
import { token } from '@atlaskit/tokens';
import React from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { findingRows } from '../../shared/src/view';
import { small } from '../../shared/src/styles';

const table: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  font: token('font.body.small'),
};
const cell: React.CSSProperties = {
  padding: `${token('space.050')} ${token('space.075')}`,
  borderBlockEnd: `${token('border.width')} solid ${token('color.border')}`,
  textAlign: 'start',
  verticalAlign: 'top',
};

export function Findings(props: { source: SourceView }): React.JSX.Element | null {
  const rows = findingRows(props.source);
  if (rows.length === 0) return null;
  return (
    <table style={table}>
      <caption style={{ ...small, textAlign: 'start' }}>Findings</caption>
      <thead>
        <tr>
          <th style={cell} scope="col">
            Rule
          </th>
          <th style={cell} scope="col">
            Severity
          </th>
          <th style={cell} scope="col">
            Why it matters
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <td style={cell}>
              {r.rule}
              <div style={small}>{r.where}</div>
            </td>
            <td style={cell}>
              <Lozenge appearance={r.appearance}>{r.severity}</Lozenge>
            </td>
            <td style={cell}>{r.explanation}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
