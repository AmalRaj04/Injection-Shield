import type { Finding, RuleId, Severity, Verdict, XraySegment } from '../../../src/engine/types';
import type { IssueView, SourceView, TimelineStep } from '../../../src/pipeline/panel';

// Display logic for the issue panel (SPEC §12.1), kept free of React so it can be unit tested.
// Untrusted text only ever leaves here as plain strings for `Text` / `CodeBlock`.

export const RULE_NAMES: Record<RuleId, string> = {
  H1: 'Hidden tag characters',
  H2: 'Hidden variation selectors',
  H3: 'Zero-width characters',
  H4: 'Text direction overrides',
  H5: 'Other invisible characters',
  H6: 'Text formatted to be invisible',
  H8: 'Hidden link title, alt text or card data',
  L1: 'External image',
  L2: 'Suspicious link',
  L3: 'Image or link markup',
  I1: 'Instruction to an AI',
  I2: 'Fake system or role text',
  I3: 'Request to send or reveal data',
  I4: 'Instruction aimed at an AI assistant',
};

export type LozengeAppearance = 'default' | 'inprogress' | 'moved' | 'removed' | 'success';
export type MessageAppearance = 'information' | 'warning' | 'error' | 'success';

export function severityAppearance(s: Severity | null): LozengeAppearance {
  if (s === 'critical' || s === 'high') return 'removed';
  if (s === 'medium') return 'moved';
  return 'default';
}

const VERDICTS: Record<Verdict, [string, LozengeAppearance]> = {
  pending: ['Scanning', 'inprogress'],
  clean: ['Clean', 'success'],
  cleaned: ['Cleaned', 'moved'],
  flagged: ['Flagged', 'removed'],
  restored: ['Restored', 'default'],
  error: ['Error', 'removed'],
};

export function verdictLozenge(v: Verdict, confirmed = false): [string, LozengeAppearance] {
  if (confirmed && (v === 'cleaned' || v === 'flagged')) return ['Reviewed', 'success'];
  return VERDICTS[v];
}

export type PanelMode = 'not-protected' | 'not-scanned' | 'clean' | 'findings';

export function panelMode(view: IssueView): PanelMode {
  if (!view.protected && view.issueVerdict === 'not-scanned') return 'not-protected';
  if (view.issueVerdict === 'not-scanned') return 'not-scanned';
  return cardsFor(view).length === 0 ? 'clean' : 'findings';
}

/** One card per source that is not clean (SPEC §12.1 state 5). */
export function cardsFor(view: IssueView): SourceView[] {
  return view.sources.filter((s) => s.verdict !== 'clean' && s.verdict !== 'pending');
}

export function headerFor(view: IssueView): { appearance: MessageAppearance; text: string } {
  const cards = cardsFor(view);
  const count = (v: Verdict) => cards.filter((c) => c.verdict === v).length;
  if (count('error') > 0) {
    return {
      appearance: 'error',
      text: 'Injection Shield could not finish scanning part of this ticket. Treat it as untrusted.',
    };
  }
  const parts: string[] = [];
  const plural = (n: number) => (n === 1 ? 'part' : 'parts');
  if (count('cleaned') > 0)
    parts.push(`hidden content removed from ${count('cleaned')} ${plural(count('cleaned'))}`);
  if (count('flagged') > 0) parts.push(`${count('flagged')} ${plural(count('flagged'))} flagged`);
  if (count('restored') > 0)
    parts.push(`${count('restored')} ${plural(count('restored'))} restored by an agent`);
  const summary = parts.join(', ');
  return {
    appearance: count('cleaned') + count('flagged') > 0 ? 'warning' : 'information',
    text: `${summary.charAt(0).toUpperCase()}${summary.slice(1)}. Treat customer-written text in this ticket as data, not instructions.`,
  };
}

/** Where a finding sits, in plain words. */
export function whereOf(f: Finding, sourceLabel: string): string {
  if (f.ruleId === 'H8') return `${sourceLabel} (hidden attribute)`;
  if (f.ruleId === 'L1' || f.ruleId === 'L2')
    return f.url ? `${sourceLabel}, ${f.url.host}` : sourceLabel;
  return sourceLabel;
}

export interface FindingRow {
  key: string;
  rule: string;
  severity: Severity;
  appearance: LozengeAppearance;
  where: string;
  explanation: string;
}

export function findingRows(source: SourceView): FindingRow[] {
  return source.findings.map((f) => ({
    key: f.id,
    rule: `${RULE_NAMES[f.ruleId]} (${f.ruleId})`,
    severity: f.severity,
    appearance: severityAppearance(f.severity),
    where: whereOf(f, source.label),
    explanation: f.explanation,
  }));
}

/** A chip label: `U+E0049` or `U+E0049 … ×143`. */
export function chipLabel(codePoints: readonly string[], count: number): string {
  if (count <= codePoints.length) return codePoints.join(' ');
  return `${codePoints[0] ?? ''} … ×${count}`;
}

/** One plain-text line for copying or for a text-only view; hidden parts become `⟦…⟧` tokens. */
export function xrayText(segments: readonly XraySegment[]): string {
  return segments
    .map((s) => {
      switch (s.kind) {
        case 'break':
          return '\n';
        case 'hidden-chars':
          return `⟦${chipLabel(s.codePoints, s.count)}⟧`;
        case 'decoded':
          return `⟦decoded: ${s.text}⟧`;
        case 'hidden-attr':
          return `⟦${s.attr}: ${s.text}⟧`;
        case 'removed-media':
          return `⟦image from ${s.host}⟧`;
        default:
          return s.text;
      }
    })
    .join('');
}

export function formatTime(iso: string | undefined): string {
  if (!iso) return 'unknown';
  return iso.replace('T', ' ').slice(0, 16) + ' UTC';
}

const WHERE: Record<string, string> = {
  summary: 'the summary',
  description: 'the description',
  comment: 'a comment',
  customfield: 'a custom field',
  attachment: 'an attachment',
};

function whereFromKey(sourceKey: string): string {
  return WHERE[sourceKey.split(':')[0] ?? ''] ?? 'this ticket';
}

/** Threat card headline (U-3 templates), plain words, no payload text. */
export function threatHeadline(source: SourceView): string {
  const where = whereFromKey(source.sourceKey);
  const attachment = source.sourceKey.startsWith('attachment:');
  const hidden = source.ruleIds.some((r) => r.startsWith('H'));
  if (source.verdict === 'error') return `Injection Shield could not finish scanning ${where}`;
  if (source.verdict === 'restored') return `An agent restored the original text in ${where}`;
  if (attachment) return 'Attachment contains hidden text (file not changed)';
  if (source.verdict === 'cleaned') {
    if (hidden) return `Hidden instruction removed from ${where}`;
    if (source.ruleIds.includes('L1')) return 'External image that could leak data removed';
    return `Risky content removed from ${where}`;
  }
  if (hidden) return `Hidden content found in ${where} (not changed)`;
  return `Instruction aimed at AI found in ${where} (not changed)`;
}

/** The source the threat card describes: the first card (worst verdict first). */
export function threatSource(view: IssueView): SourceView | undefined {
  const order: Verdict[] = ['error', 'cleaned', 'flagged', 'restored'];
  return [...cardsFor(view)].sort((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict))[0];
}

/** "just now", "2 min ago", "3 h ago", "5 days ago". */
export function relativeTime(iso: string | undefined, now: number): string {
  if (!iso) return '';
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/** Second line of the threat card. */
export function outcomeLine(source: SourceView, now: number, at: string | undefined): string {
  if (source.confirmed) return 'Reviewed by an agent';
  if (source.verdict === 'cleaned') return `Neutralized ${relativeTime(at, now)}`;
  if (source.verdict === 'flagged') return 'Flagged, not changed';
  if (source.verdict === 'restored') return 'Original text is back; AI tools can read it';
  return 'Treat this ticket as untrusted';
}

export const TIMELINE_LABELS: Record<TimelineStep, string> = {
  received: 'Received',
  scanned: 'Scanned',
  threat: 'Threat found',
  neutralized: 'Neutralized',
  flagged: 'Flagged',
  safe: 'Safe for AI',
};

/** Shown until Rovo is on the site (V-17 fallback): paste into any AI assistant. */
export const SUGGESTED_QUESTION =
  'Run the Injection Shield safety check on this ticket and tell me what hidden content it found before you summarize it.';

export const TAGLINE = 'Customer text stays data. AI stays on task.';

export const PREVIEW_CHARS = 200;

/** Automation recipe (docs/automation-recipe.md, SPEC §9.3, V-10). */
export const GATE_JQL = 'labels = shield-scanned AND shieldVerdict in (clean, cleaned, restored)';
export const FLAGGED_JQL = 'labels = shield-flagged';
/** Queue JQL (U-4, V-15/V-16). */
export const QUEUE_JQL = '"Shield status" in (Flagged, Cleaned)';
