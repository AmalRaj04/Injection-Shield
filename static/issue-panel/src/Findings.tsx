import Lozenge from '@atlaskit/lozenge';
import Tooltip from '@atlaskit/tooltip';
import { token } from '@atlaskit/tokens';
import React from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { findingRows } from '../../shared/src/view';
import { row, small, stack } from '../../shared/src/styles';

const list: React.CSSProperties = {
  ...stack('space.050'),
  margin: 0,
  padding: 0,
  listStyle: 'none',
};

/** Compact findings: rule, severity and where; the explanation is a tooltip and accessible name. */
export function Findings(props: { source: SourceView }): React.JSX.Element | null {
  const rows = findingRows(props.source);
  if (rows.length === 0) return null;
  return (
    <section style={stack('space.050')} aria-label="Findings">
      <strong style={small}>Findings</strong>
      <ul style={list}>
        {rows.map((r) => (
          <li key={r.key}>
            <Tooltip content={r.explanation}>
              {(tooltipProps) => (
                <span
                  {...tooltipProps}
                  tabIndex={0}
                  aria-label={`${r.rule}, ${r.severity}, ${r.where}. ${r.explanation}`}
                  style={{ ...row, font: token('font.body.small') }}
                >
                  <Lozenge appearance={r.appearance}>{r.severity}</Lozenge>
                  <span>{r.rule}</span>
                  <span style={small}>{r.where}</span>
                </span>
              )}
            </Tooltip>
          </li>
        ))}
      </ul>
    </section>
  );
}
