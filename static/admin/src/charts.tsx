import { token } from '@atlaskit/tokens';
import React from 'react';
import { small } from '../../shared/src/styles';

// Hand-built SVG charts coloured with design tokens only (U-2). Each chart has a text summary
// for screen readers; colour is never the only signal (legend + labels).

const CLEANED = token('color.chart.warning');
const FLAGGED = token('color.chart.danger');

export function TrendChart(props: {
  days: { date: string; cleaned: number; flagged: number }[];
}): React.JSX.Element {
  const max = Math.max(1, ...props.days.map((d) => d.cleaned + d.flagged));
  const width = 100 / props.days.length;
  const total = props.days.reduce((n, d) => n + d.cleaned + d.flagged, 0);
  return (
    <figure style={{ margin: 0 }}>
      <svg
        role="img"
        aria-label={`Threat trend: ${total} cleaned or flagged in ${props.days.length} days`}
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        style={{ width: '100%', height: '120px', display: 'block' }}
      >
        <line
          x1="0"
          y1="40"
          x2="100"
          y2="40"
          style={{ stroke: token('color.border'), strokeWidth: 0.3 }}
        />
        {props.days.map((d, i) => {
          const hc = (d.cleaned / max) * 38;
          const hf = (d.flagged / max) * 38;
          const x = i * width + width * 0.15;
          const w = width * 0.7;
          return (
            <g key={d.date}>
              <title>{`${d.date}: ${d.cleaned} cleaned, ${d.flagged} flagged`}</title>
              <rect x={x} y={40 - hc} width={w} height={hc} style={{ fill: CLEANED }} />
              <rect x={x} y={40 - hc - hf} width={w} height={hf} style={{ fill: FLAGGED }} />
            </g>
          );
        })}
      </svg>
      <figcaption style={{ ...small, display: 'flex', gap: token('space.150') }}>
        <Legend color={CLEANED} label="Cleaned" />
        <Legend color={FLAGGED} label="Flagged" />
        <span>
          {props.days[0]?.date} – {props.days.at(-1)?.date}
        </span>
      </figcaption>
    </figure>
  );
}

function Legend(props: { color: string; label: string }): React.JSX.Element {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: token('space.050') }}>
      <span
        aria-hidden
        style={{
          display: 'inline-block',
          width: token('space.150'),
          height: token('space.150'),
          borderRadius: token('radius.small'),
          background: props.color,
        }}
      />
      {props.label}
    </span>
  );
}

export function BarList(props: { items: { label: string; count: number }[] }): React.JSX.Element {
  const max = Math.max(1, ...props.items.map((i) => i.count));
  return (
    <ul
      style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: token('space.075') }}
    >
      {props.items.map((i) => (
        <li
          key={i.label}
          style={{
            display: 'grid',
            gridTemplateColumns: '10em 1fr 3em',
            gap: token('space.100'),
            alignItems: 'center',
          }}
        >
          <span style={small}>{i.label}</span>
          <span
            aria-hidden
            style={{
              height: token('space.150'),
              width: `${(i.count / max) * 100}%`,
              minWidth: i.count > 0 ? token('space.050') : 0,
              borderRadius: token('radius.small'),
              background: token('color.chart.brand'),
            }}
          />
          <span style={{ textAlign: 'end' }}>{i.count}</span>
        </li>
      ))}
    </ul>
  );
}
