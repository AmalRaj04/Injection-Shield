import React from 'react';
import type { SourceDetail } from '../../../src/pipeline/panel';
import { timelineLine } from '../../shared/src/view';
import { small } from '../../shared/src/styles';

/** Protection timeline (U-3) as one line; steps in the same minute are merged. */
export function Timeline(props: { steps: SourceDetail['timeline'] }): React.JSX.Element | null {
  const line = timelineLine(props.steps);
  return line ? (
    <span style={small} aria-label="Protection timeline">
      {line}
    </span>
  ) : null;
}
