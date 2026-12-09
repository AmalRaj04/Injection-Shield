import { token } from '@atlaskit/tokens';
import React from 'react';
import type { SourceDetail } from '../../../src/pipeline/panel';
import { formatTime, TIMELINE_LABELS } from '../../shared/src/view';
import { small } from '../../shared/src/styles';

// Protection timeline (U-3): a horizontal stepper that wraps on narrow panels.

const list: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: token('space.100'),
  margin: 0,
  padding: 0,
  listStyle: 'none',
};

const dot = (danger: boolean): React.CSSProperties => ({
  display: 'inline-block',
  width: token('space.100'),
  height: token('space.100'),
  marginInlineEnd: token('space.050'),
  borderRadius: token('radius.full'),
  background: danger ? token('color.icon.danger') : token('color.icon.success'),
});

export function Timeline(props: { steps: SourceDetail['timeline'] }): React.JSX.Element | null {
  if (props.steps.length === 0) return null;
  return (
    <ol style={list} aria-label="Protection timeline">
      {props.steps.map((s) => (
        <li key={s.step} style={{ font: token('font.body.small') }}>
          <span aria-hidden style={dot(s.step === 'threat' || s.step === 'flagged')} />
          <strong>{TIMELINE_LABELS[s.step]}</strong>
          <div style={small}>{formatTime(s.at)}</div>
        </li>
      ))}
    </ol>
  );
}
