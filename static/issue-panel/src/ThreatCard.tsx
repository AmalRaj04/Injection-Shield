import Lozenge from '@atlaskit/lozenge';
import React from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { outcomeLine, PREVIEW_CHARS, threatHeadline, verdictLozenge } from '../../shared/src/view';
import { card, heading, quote, row, small } from '../../shared/src/styles';

export function ThreatCard(props: {
  source: SourceView;
  at: string | undefined;
  now: number;
}): React.JSX.Element {
  const { source } = props;
  const [label, appearance] = verdictLozenge(source.verdict, source.confirmed);
  const preview = source.revealedPreview?.slice(0, PREVIEW_CHARS);
  return (
    <section style={card} aria-label="Threat summary">
      <div style={row}>
        <Lozenge appearance={appearance}>{label}</Lozenge>
        <strong style={heading}>{threatHeadline(source)}</strong>
      </div>
      {preview ? (
        <figure style={{ margin: 0 }}>
          <figcaption style={small}>Hidden instruction (decoded)</figcaption>
          <blockquote style={quote}>
            {preview}
            {source.revealedPreview && source.revealedPreview.length > PREVIEW_CHARS ? '…' : ''}
          </blockquote>
        </figure>
      ) : null}
      <span style={small}>{outcomeLine(source, props.now, props.at)}</span>
    </section>
  );
}
