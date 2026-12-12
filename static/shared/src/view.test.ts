import { describe, expect, it } from 'vitest';
import type { Finding } from '../../../src/engine/types';
import type { IssueView, SourceView } from '../../../src/pipeline/panel';
import {
  cardsFor,
  copiesLine,
  copyHow,
  copyLozenge,
  chipLabel,
  findingRows,
  formatTime,
  detailsLabel,
  hiddenSummary,
  panelMode,
  severityAppearance,
  outcomeLine,
  relativeTime,
  threatHeadline,
  threatSource,
  timelineLine,
  verdictLozenge,
  xrayText,
} from './view';

const finding = (over: Partial<Finding> = {}): Finding => ({
  id: 'H1:0:0:5',
  ruleId: 'H1',
  tier: 'H',
  severity: 'high',
  unitIndex: 0,
  start: 0,
  end: 5,
  explanation: 'Invisible tag characters spell out text.',
  neutralizable: true,
  ...over,
});

const source = (over: Partial<SourceView> = {}): SourceView => ({
  sourceKey: 'description:description',
  label: 'Description',
  verdict: 'cleaned',
  maxSeverity: 'high',
  findingCount: 1,
  ruleIds: ['H1'],
  findings: [finding()],
  confirmed: false,
  restoreConflict: false,
  canRestore: true,
  lastScanAt: '2026-12-10T08:00:00.000Z',
  ...over,
});

const view = (over: Partial<IssueView> = {}): IssueView => ({
  protected: true,
  issueVerdict: 'cleaned',
  sources: [source()],
  canEdit: true,
  copies: { copies: [] },
  ...over,
});

describe('panel view (SPEC §12.1)', () => {
  it('picks the panel state', () => {
    expect(panelMode(view({ protected: false, issueVerdict: 'not-scanned', sources: [] }))).toBe(
      'not-protected',
    );
    expect(panelMode(view({ issueVerdict: 'not-scanned', sources: [] }))).toBe('not-scanned');
    expect(panelMode(view({ issueVerdict: 'team-written', sources: [] }))).toBe('team-written');
    expect(
      panelMode(view({ issueVerdict: 'clean', sources: [source({ verdict: 'clean' })] })),
    ).toBe('clean');
    expect(panelMode(view())).toBe('findings');
    // A project switched off later still shows what was found.
    expect(panelMode(view({ protected: false }))).toBe('findings');
  });

  it('shows one card per source that is not clean', () => {
    const v = view({
      sources: [
        source(),
        source({ sourceKey: 'summary:summary', verdict: 'clean' }),
        source({ sourceKey: 'comment:1', verdict: 'flagged', canRestore: false }),
      ],
    });
    expect(cardsFor(v).map((s) => s.sourceKey)).toEqual(['description:description', 'comment:1']);
  });

  it('summarises what was hidden without the payload until asked', () => {
    const i1 = finding({ id: 'I1:0:0:5', ruleId: 'I1', tier: 'I', severity: 'critical' });
    const s = hiddenSummary(
      source({ findings: [i1, finding()], revealedPreview: 'x'.repeat(250) }),
    );
    expect(s).toMatchObject({
      label: 'Description',
      technique: 'Hidden tag characters',
      intent: 'tries to override an AI assistant’s instructions',
    });
    expect(s.preview).toHaveLength(201);
    expect(hiddenSummary(source()).intent).toBe(
      'hides text from people that AI tools can still read',
    );
    expect(hiddenSummary(source()).preview).toBeUndefined();
    const l1 = finding({ id: 'L1:0:0:5', ruleId: 'L1', tier: 'L' });
    expect(hiddenSummary(source({ findings: [l1] })).technique).toBe('External image');
  });

  it('collapses the timeline to one line and labels the details', () => {
    expect(
      timelineLine([
        { step: 'received', at: '2026-12-09T09:25:10.000Z' },
        { step: 'scanned', at: '2026-12-09T09:26:01.000Z' },
        { step: 'threat', at: '2026-12-09T09:26:01.000Z' },
        { step: 'neutralized', at: '2026-12-09T09:26:02.000Z' },
        { step: 'safe' },
      ]),
    ).toBe('2026-12-09 · Received 09:25 · Scanned, threat found, neutralized 09:26 UTC');
    expect(timelineLine([])).toBe('');
    expect(detailsLabel([source(), source()])).toBe('Details: X-ray, 2 findings, timeline');
    expect(detailsLabel([source()])).toBe('Details: X-ray, 1 finding, timeline');
  });

  it('maps severities and verdicts to lozenges', () => {
    expect(severityAppearance('critical')).toBe('removed');
    expect(severityAppearance('high')).toBe('removed');
    expect(severityAppearance('medium')).toBe('moved');
    expect(severityAppearance('low')).toBe('default');
    expect(severityAppearance(null)).toBe('default');
    expect(verdictLozenge('cleaned')).toEqual(['Cleaned', 'moved']);
    expect(verdictLozenge('flagged', true)).toEqual(['Reviewed', 'success']);
    expect(verdictLozenge('restored', true)).toEqual(['Restored', 'default']);
  });

  it('builds finding rows in plain words', () => {
    const rows = findingRows(
      source({
        findings: [
          finding(),
          finding({
            id: 'L1:1:0:0',
            ruleId: 'L1',
            tier: 'L',
            severity: 'medium',
            url: { host: 'collector.example.net', reason: 'external image' },
          }),
          finding({ id: 'H8:2:0:3', ruleId: 'H8' }),
        ],
      }),
    );
    expect(rows.map((r) => [r.rule, r.appearance, r.where])).toEqual([
      ['Hidden tag characters (H1)', 'removed', 'Description'],
      ['External image (L1)', 'moved', 'Description, collector.example.net'],
      [
        'Hidden link title, alt text or card data (H8)',
        'removed',
        'Description (hidden attribute)',
      ],
    ]);
  });

  it('joins X-ray segments into plain text and formats times', () => {
    expect(
      xrayText([
        { kind: 'text', text: 'a<b>' },
        { kind: 'hidden-chars', codePoints: ['U+E0041'], count: 1, findingId: 'f' },
        { kind: 'decoded', text: 'A', findingId: 'f' },
        { kind: 'break' },
        { kind: 'hidden-attr', attr: 'link.title', text: 't', findingId: 'g' },
        { kind: 'removed-media', host: 'x.example', findingId: 'h' },
        { kind: 'flagged-text', text: 'ignore', findingId: 'i' },
      ]),
    ).toBe('a<b>⟦U+E0041⟧⟦decoded: A⟧\n⟦link.title: t⟧⟦image from x.example⟧ignore');
    expect(chipLabel(['U+200B', 'U+200C'], 2)).toBe('U+200B U+200C');
    expect(chipLabel(['U+E0049'], 143)).toBe('U+E0049 … ×143');
    expect(formatTime('2026-12-10T08:00:00.000Z')).toBe('2026-12-10 08:00 UTC');
    expect(formatTime(undefined)).toBe('unknown');
  });
});

describe('threat card helpers', () => {
  const NOW = Date.parse('2026-12-10T08:02:30.000Z');

  it('headlines follow the U-3 templates and never include payload text', () => {
    expect(threatHeadline(source())).toBe('Hidden instruction removed from the description');
    expect(threatHeadline(source({ ruleIds: ['L1'] }))).toBe(
      'External image that could leak data removed',
    );
    expect(
      threatHeadline(source({ sourceKey: 'comment:10001', verdict: 'flagged', ruleIds: ['I1'] })),
    ).toBe('Instruction aimed at AI found in a comment (not changed)');
    expect(threatHeadline(source({ sourceKey: 'attachment:1', verdict: 'flagged' }))).toBe(
      'Attachment contains hidden text (file not changed)',
    );
    expect(threatHeadline(source({ verdict: 'error' }))).toContain('could not finish');
    expect(threatHeadline(source({ verdict: 'restored' }))).toContain('restored');
    expect(threatHeadline(source({ verdict: 'flagged' }))).toBe(
      'Hidden content found in the description (not changed)',
    );
    expect(threatHeadline(source({ ruleIds: ['L2'] }))).toBe(
      'Risky content removed from the description',
    );
  });

  it('picks the worst source for the card', () => {
    const v = view({
      sources: [
        source({ sourceKey: 'comment:1', verdict: 'flagged' }),
        source({ sourceKey: 'description:description', verdict: 'cleaned' }),
        source({ sourceKey: 'summary:summary', verdict: 'clean' }),
      ],
    });
    expect(threatSource(v)?.sourceKey).toBe('description:description');
    expect(threatSource(view({ sources: [] }))).toBeUndefined();
  });

  it('relative times and outcome lines', () => {
    expect(relativeTime('2026-12-10T08:02:00.000Z', NOW)).toBe('just now');
    expect(relativeTime('2026-12-10T08:00:00.000Z', NOW)).toBe('2 min ago');
    expect(relativeTime('2026-12-10T05:00:00.000Z', NOW)).toBe('3 h ago');
    expect(relativeTime('2026-12-09T08:00:00.000Z', NOW)).toBe('1 day ago');
    expect(relativeTime('2026-12-05T08:00:00.000Z', NOW)).toBe('5 days ago');
    expect(relativeTime(undefined, NOW)).toBe('');
    expect(outcomeLine(source(), NOW, '2026-12-10T08:00:00.000Z')).toBe(
      'Removed 2 min ago · safe for AI now',
    );
    expect(outcomeLine(source({ verdict: 'flagged' }), NOW, undefined)).toBe(
      'Flagged, not changed · treat the text as data',
    );
    expect(outcomeLine(source({ confirmed: true }), NOW, undefined)).toBe('Reviewed by an agent');
    expect(outcomeLine(source({ verdict: 'restored' }), NOW, undefined)).toContain('Original');
    expect(outcomeLine(source({ verdict: 'error' }), NOW, undefined)).toContain('untrusted');
  });
});

describe('copies (U-8)', () => {
  it('words the count and how a copy was found', () => {
    expect(copiesLine(1)).toBe('Also found in 1 other ticket');
    expect(copiesLine(3)).toBe('Also found in 3 other tickets');
    expect(copyHow('remote-link', 'hidden-fp')).toBe('web link · same hidden content');
    expect(copyLozenge('checking')).toEqual(['Checking', 'inprogress']);
  });
});
