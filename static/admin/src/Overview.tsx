import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import { token } from '@atlaskit/tokens';
import React, { useState } from 'react';
import type { Family, Overview as OverviewData, Totals } from '../../../src/pipeline/admin';
import type { Capabilities } from '../../../src/pipeline/capabilities';
import { card, grid, heading, row, small, stack, table, td, th } from '../../shared/src/styles';
import { Failure, IssueLink, Loading, useResolver } from '../../shared/src/ui';
import { RULE_NAMES, verdictLozenge, formatTime } from '../../shared/src/view';
import { BarList, TrendChart } from './charts';

export const FAMILY_LABELS: Record<Family, string> = {
  'tag-smuggling': 'Tag smuggling',
  'zero-width': 'Zero-width text',
  bidi: 'Direction tricks',
  'hidden-styling': 'Hidden styling',
  'exfil-links': 'Data-leaking links',
  instructions: 'Instructions to AI',
  attachments: 'Attachments',
};

const TILES: { key: keyof Totals; label: string }[] = [
  { key: 'scanned', label: 'Scanned' },
  { key: 'cleaned', label: 'Cleaned' },
  { key: 'flagged', label: 'Flagged' },
  { key: 'restored', label: 'Restored' },
];

function delta(now: number, before: number): string {
  if (before === 0) return now === 0 ? 'no change' : 'new this period';
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs previous period`;
}

function Tile(props: { label: string; value: number; previous: number }): React.JSX.Element {
  return (
    <div style={card}>
      <span style={small}>{props.label}</span>
      <span style={{ font: token('font.heading.large') }}>{props.value}</span>
      <span style={small}>{delta(props.value, props.previous)}</span>
    </div>
  );
}

function ProtectionStatus(props: { caps: Capabilities }): React.JSX.Element {
  const c = props.caps;
  const items: [string, boolean][] = [
    [`${c.protectedProjects.length} protected project(s)`, c.protectedProjects.length > 0],
    ['Shield status field installed', c.fieldPresent],
    ['Demo kit run', c.demoLast !== undefined],
    ['AI automations gated (recipe done)', c.recipeDone],
  ];
  return (
    <section style={card} aria-label="Protection status">
      <strong style={heading}>Protection status</strong>
      <ul style={{ margin: 0, paddingInlineStart: token('space.250') }}>
        {items.map(([label, ok]) => (
          <li key={label}>
            <Lozenge appearance={ok ? 'success' : 'default'}>{ok ? 'Done' : 'To do'}</Lozenge>{' '}
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Overview(): React.JSX.Element {
  const [days, setDays] = useState<7 | 30>(7);
  const [res] = useResolver<OverviewData>('getOverview', { days });
  const [caps] = useResolver<Capabilities>('getCapabilities', {});
  if (!res) return <Loading label="Loading overview" rows={4} />;
  if (!res.ok) return <Failure {...res.error} />;
  const o = res.data;
  return (
    <div style={stack('space.250')}>
      {o.projects.length === 0 ? (
        <SectionMessage appearance="information" title="No project is protected yet">
          Start with the Get started page: choose the service projects to protect and run the demo
          kit.
        </SectionMessage>
      ) : null}
      <div style={row}>
        <span style={small}>Period:</span>
        {([7, 30] as const).map((d) => (
          <label key={d} style={row}>
            <input type="radio" name="period" checked={days === d} onChange={() => setDays(d)} />
            {d} days
          </label>
        ))}
        <Lozenge appearance={o.mode === 'clean' ? 'success' : 'moved'}>
          {o.mode === 'clean' ? 'Clean mode' : 'Flag-only mode'}
        </Lozenge>
        {o.capped ? <span style={small}>Showing the latest 5,000 scans.</span> : null}
      </div>
      <div style={grid('160px')}>
        {TILES.map((t) => (
          <Tile key={t.key} label={t.label} value={o.totals[t.key]} previous={o.previous[t.key]} />
        ))}
      </div>
      <div style={grid('320px')}>
        <section style={card} aria-label="Threat trend">
          <strong style={heading}>Threat trend</strong>
          <TrendChart days={o.byDay} />
        </section>
        <section style={card} aria-label="Techniques">
          <strong style={heading}>Techniques found</strong>
          <BarList
            items={o.byFamily.map((f) => ({ label: FAMILY_LABELS[f.family], count: f.count }))}
          />
        </section>
      </div>
      <div style={grid('320px')}>
        <section style={card} aria-label="Recent detections">
          <strong style={heading}>Recent detections</strong>
          {o.recent.length === 0 ? (
            <span style={small}>Nothing found in this period.</span>
          ) : (
            <table style={table}>
              <thead>
                <tr>
                  <th style={th} scope="col">
                    Ticket
                  </th>
                  <th style={th} scope="col">
                    Result
                  </th>
                  <th style={th} scope="col">
                    Rules
                  </th>
                  <th style={th} scope="col">
                    When
                  </th>
                </tr>
              </thead>
              <tbody>
                {o.recent.map((r) => {
                  const [label, appearance] = verdictLozenge(r.verdict);
                  return (
                    <tr key={`${r.issueKey}-${r.createdAt}`}>
                      <td style={td}>
                        <IssueLink issueKey={r.issueKey} />
                      </td>
                      <td style={td}>
                        <Lozenge appearance={appearance}>{label}</Lozenge>
                      </td>
                      <td style={td}>{r.ruleIds.map((id) => RULE_NAMES[id]).join(', ')}</td>
                      <td style={td}>{formatTime(r.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
        <div style={stack('space.200')}>
          <section style={card} aria-label="Targeted projects">
            <strong style={heading}>Targeted projects</strong>
            {o.topProjects.length === 0 ? (
              <span style={small}>None in this period.</span>
            ) : (
              <BarList
                items={o.topProjects.map((p) => ({ label: p.projectKey, count: p.count }))}
              />
            )}
          </section>
          {caps?.ok ? <ProtectionStatus caps={caps.data} /> : null}
        </div>
      </div>
    </div>
  );
}
