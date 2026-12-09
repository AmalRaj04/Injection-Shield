import Lozenge from '@atlaskit/lozenge';
import React from 'react';
import summary from '../../../corpus/summary.json';
import type { Tier } from '../../../src/engine/types';
import type { DetectionInfo } from '../../../src/pipeline/admin';
import { card, grid, heading, small, stack, table, td, th } from '../../shared/src/styles';
import { Failure, Loading, useResolver } from '../../shared/src/ui';
import { RULE_NAMES } from '../../shared/src/view';

// "How detection works" (U-2, U-10): layered model, rule catalogue with live counts, versions,
// and the corpus measurement (numbers only, from corpus/summary.json at build time).

const LAYERS: { tier: Tier; title: string; text: string }[] = [
  {
    tier: 'H',
    title: '1. Hidden content',
    text: 'Characters and styling people cannot see but AI reads: tag characters, zero-width text, direction controls, invisible formatting, hidden link titles. Removed in Clean mode; the original is kept for review.',
  },
  {
    tier: 'L',
    title: '2. Links and images',
    text: 'External images and links that could carry data out when an AI renders them. Removed unless the domain is allowed.',
  },
  {
    tier: 'I',
    title: '3. Visible instructions',
    text: 'Text addressed to an AI assistant ("ignore previous instructions"). Flagged only: people can read it, so the app never changes it.',
  },
];

const pct = (r: number) => `${(r * 100).toFixed(1)}%`;

export function HowItWorks(): React.JSX.Element {
  const [res] = useResolver<DetectionInfo>('getDetectionInfo', {});
  return (
    <div style={stack('space.250')}>
      <div style={grid('260px')}>
        {LAYERS.map((l) => (
          <section key={l.tier} style={card} aria-label={l.title}>
            <strong style={heading}>{l.title}</strong>
            <span>{l.text}</span>
          </section>
        ))}
      </div>
      <section style={card} aria-label="Measured on the test corpus">
        <strong style={heading}>Measured on the test corpus</strong>
        <span>
          {summary.attacks} attack samples: {pct(summary.attackRate)} detected (hidden content{' '}
          {pct(summary.hiddenRate)}). {summary.benign} normal tickets:{' '}
          {pct(summary.benignHighFpRate)} high-severity false positives. {summary.tricky} tricky but
          harmless tickets: {pct(summary.trickyHighFpRate)}.
        </span>
        <span style={small}>
          Engine {summary.engineVersion}, ruleset {summary.rulesetVersion}.
        </span>
      </section>
      {!res ? (
        <Loading label="Loading rules" />
      ) : !res.ok ? (
        <Failure {...res.error} />
      ) : (
        <table style={table}>
          <caption style={{ ...small, textAlign: 'start' }}>
            Rules (engine {res.data.engineVersion}, ruleset {res.data.rulesetVersion}); counts are
            scans in the last 30 days.
          </caption>
          <thead>
            <tr>
              {['Rule', 'Layer', 'What it catches', 'Status', '30 days'].map((h) => (
                <th key={h} style={th} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {res.data.rules.map((r) => (
              <tr key={r.ruleId}>
                <td style={td}>
                  {RULE_NAMES[r.ruleId]} ({r.ruleId})
                </td>
                <td style={td}>{r.tier}</td>
                <td style={td}>{r.explanation}</td>
                <td style={td}>
                  <Lozenge appearance={r.enabled ? 'success' : 'default'}>
                    {r.enabled ? 'On' : 'Off'}
                  </Lozenge>
                </td>
                <td style={td}>{r.count30}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
