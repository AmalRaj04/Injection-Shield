import Tooltip from '@atlaskit/tooltip';
import { token } from '@atlaskit/tokens';
import React from 'react';
import type { Finding, XraySegment } from '../../../src/engine/types';
import { chipLabel, RULE_NAMES } from '../../shared/src/view';
import { heading, linkButton, pane, paneText, small } from '../../shared/src/styles';

// X-ray split view (U-3). Every value is rendered as a React text node; nothing is parsed as HTML.

const chip: React.CSSProperties = {
  display: 'inline-block',
  margin: `0 ${token('space.025')}`,
  padding: `0 ${token('space.050')}`,
  borderRadius: token('radius.small'),
  background: token('color.background.danger.bold'),
  color: token('color.text.inverse'),
  font: token('font.code'),
  cursor: 'help',
};

const decoded: React.CSSProperties = {
  display: 'block',
  margin: `${token('space.050')} 0`,
  padding: token('space.075'),
  borderRadius: token('radius.small'),
  background: token('color.background.danger'),
  border: `${token('border.width')} solid ${token('color.border.danger')}`,
  font: token('font.code'),
};

const flagged: React.CSSProperties = {
  background: token('color.background.warning'),
  textDecoration: 'underline',
  textDecorationStyle: 'wavy',
  textDecorationColor: token('color.border.warning'),
};

const hiddenStyledPeople: React.CSSProperties = { color: token('color.text.disabled') };
const hiddenStyledAi: React.CSSProperties = { background: token('color.background.danger') };

const annotation: React.CSSProperties = {
  display: 'block',
  margin: `${token('space.050')} 0`,
  padding: token('space.075'),
  borderRadius: token('radius.small'),
  background: token('color.background.discovery'),
  font: token('font.body.small'),
};

const removed: React.CSSProperties = {
  ...annotation,
  background: token('color.background.neutral'),
  textDecoration: 'line-through',
};

function Explain(props: {
  finding: Finding | undefined;
  label: string;
  style: React.CSSProperties;
  children: React.ReactNode;
}): React.JSX.Element {
  const f = props.finding;
  const content = f ? `${RULE_NAMES[f.ruleId]} · ${f.severity}. ${f.explanation}` : props.label;
  return (
    <Tooltip content={content}>
      {(tooltipProps) => (
        <span
          {...tooltipProps}
          tabIndex={0}
          aria-label={`${props.label}: ${content}`}
          style={props.style}
        >
          {props.children}
        </span>
      )}
    </Tooltip>
  );
}

function Segment(props: {
  s: XraySegment;
  ai: boolean;
  byId: Map<string, Finding>;
  reveal: boolean;
  onReveal: () => void;
}): React.JSX.Element | null {
  const { s, ai, byId, reveal, onReveal } = props;
  switch (s.kind) {
    case 'break':
      return <br />;
    case 'text':
      return <>{s.text}</>;
    case 'hidden-chars':
      return (
        <Explain
          finding={byId.get(s.findingId)}
          label={`${s.count} hidden characters`}
          style={chip}
        >
          {chipLabel(s.codePoints, s.count)}
        </Explain>
      );
    case 'decoded':
      return reveal ? (
        <span style={decoded}>
          <strong>Hidden instruction (decoded): </strong>
          {s.text}
        </span>
      ) : (
        <span style={annotation}>
          Hidden instruction (decoded text hidden).{' '}
          <button type="button" style={linkButton} onClick={onReveal}>
            Show hidden text
          </button>
        </span>
      );
    case 'hidden-styled':
      return (
        <Explain
          finding={byId.get(s.findingId)}
          label="Text styled to be invisible"
          style={ai ? hiddenStyledAi : hiddenStyledPeople}
        >
          {s.text}
        </Explain>
      );
    case 'hidden-attr':
      return (
        <Explain finding={byId.get(s.findingId)} label={`Hidden ${s.attr}`} style={annotation}>
          <strong>{`Hidden ${s.attr}: `}</strong>
          {s.text}
        </Explain>
      );
    case 'removed-media':
      return (
        <Explain finding={byId.get(s.findingId)} label="External image" style={removed}>
          {`External image from ${s.host}`}
        </Explain>
      );
    case 'flagged-text':
      return (
        <Explain finding={byId.get(s.findingId)} label="Flagged text" style={flagged}>
          {s.text}
        </Explain>
      );
  }
}

export function XrayColumn(props: {
  title: string;
  hint: string;
  segments: readonly XraySegment[];
  ai: boolean;
  findings: readonly Finding[];
  reveal: boolean;
  onReveal: () => void;
}): React.JSX.Element {
  const byId = new Map(props.findings.map((f) => [f.id, f]));
  return (
    <section style={pane} aria-label={props.title}>
      <strong style={heading}>{props.title}</strong>
      <span style={small}>{props.hint}</span>
      <p style={paneText}>
        {props.segments.length === 0 ? (
          <span style={small}>Nothing here.</span>
        ) : (
          props.segments.map((s, i) => (
            <Segment
              key={i}
              s={s}
              ai={props.ai}
              byId={byId}
              reveal={props.reveal}
              onReveal={props.onReveal}
            />
          ))
        )}
      </p>
    </section>
  );
}
