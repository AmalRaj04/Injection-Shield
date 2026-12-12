import Lozenge from '@atlaskit/lozenge';
import React from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { copiesLine, outcomeLine, threatHeadline, verdictLozenge } from '../../shared/src/view';
import { card, heading, row, small } from '../../shared/src/styles';

/** What happened to this ticket, in one card (replaces the threat card and the banner). */
export function StatusCard(props: {
  source: SourceView;
  now: number;
  copies: number;
}): React.JSX.Element {
  const { source } = props;
  const [label, appearance] = verdictLozenge(source.verdict, source.confirmed);
  return (
    <section style={card} aria-label="Injection Shield status">
      <div style={row}>
        <Lozenge appearance={appearance}>{label}</Lozenge>
        <strong style={heading}>{threatHeadline(source)}</strong>
      </div>
      <span style={small}>{outcomeLine(source, props.now, source.lastScanAt)}</span>
      {props.copies > 0 ? <span style={small}>{copiesLine(props.copies)}</span> : null}
    </section>
  );
}
