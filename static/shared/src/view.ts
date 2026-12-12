import type { Finding, Severity, Verdict, XraySegment } from '../../../src/engine/types';
import { HIDDEN_INTENT, RULE_INTENT, RULE_NAMES } from '../../../src/engine/rules/names';
import type {
  IssueView,
  SourceDetail,
  SourceView,
  TimelineStep,
} from '../../../src/pipeline/panel';
import type { CopyMatch } from '../../../src/engine/fingerprint';
import type { CopyStatus } from '../../../src/pipeline/copies';
import type { CopyVia } from '../../../src/storage/trace';

// Display logic for the issue panel (SPEC §12.1), kept free of React so it can be unit tested.
// Untrusted text only ever leaves here as plain strings for `Text` / `CodeBlock`.

export { RULE_NAMES };

export type LozengeAppearance = 'default' | 'inprogress' | 'moved' | 'removed' | 'success';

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

export type PanelMode = 'not-protected' | 'not-scanned' | 'team-written' | 'clean' | 'findings';

export function panelMode(view: IssueView): PanelMode {
  if (!view.protected && view.issueVerdict === 'not-scanned') return 'not-protected';
  if (view.issueVerdict === 'not-scanned') return 'not-scanned';
  if (view.issueVerdict === 'team-written') return 'team-written';
  return cardsFor(view).length === 0 ? 'clean' : 'findings';
}

/** One card per source that is not clean (SPEC §12.1 state 5). */
export function cardsFor(view: IssueView): SourceView[] {
  return view.sources.filter((s) => s.verdict !== 'clean' && s.verdict !== 'pending');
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
  if (attachment) {
    return hidden
      ? 'Attachment contains hidden text (file not changed)'
      : 'Attachment contains instructions aimed at AI (file not changed)';
  }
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

/** Second line of the status card. */
export function outcomeLine(source: SourceView, now: number, at: string | undefined): string {
  if (source.confirmed) return 'Reviewed by an agent';
  if (source.verdict === 'cleaned') return `Removed ${relativeTime(at, now)} · safe for AI now`;
  if (source.verdict === 'flagged') return 'Flagged, not changed · treat the text as data';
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

/** "What was hidden" row for one part: technique and intent in words, never the payload. */
export interface HiddenSummary {
  sourceKey: string;
  label: string;
  technique: string;
  intent: string;
  preview?: string;
}

const TIER_ORDER = ['H', 'L', 'I'];

export function hiddenSummary(source: SourceView): HiddenSummary {
  const ids = [...new Set(source.findings.map((f) => f.ruleId))].sort(
    (a, b) => TIER_ORDER.indexOf(a[0] ?? '') - TIER_ORDER.indexOf(b[0] ?? ''),
  );
  const first = ids[0];
  const intents = [...new Set(ids.flatMap((id) => (RULE_INTENT[id] ? [RULE_INTENT[id]] : [])))];
  const hidden = ids.some((id) => id.startsWith('H'));
  const summary: HiddenSummary = {
    sourceKey: source.sourceKey,
    label: source.label,
    technique: first ? RULE_NAMES[first] : 'Content aimed at AI',
    intent: intents.length > 0 ? intents.join('; ') : hidden ? HIDDEN_INTENT : 'aimed at AI',
  };
  const preview = source.revealedPreview?.slice(0, PREVIEW_CHARS);
  if (preview) {
    summary.preview =
      source.revealedPreview && source.revealedPreview.length > PREVIEW_CHARS
        ? `${preview}…`
        : preview;
  }
  return summary;
}

const hhmm = (iso: string): string => iso.slice(11, 16);

/** One-line timeline: steps at the same minute are merged, the date shown once. */
export function timelineLine(steps: SourceDetail['timeline']): string {
  const timed = steps.filter((s): s is { step: TimelineStep; at: string } => !!s.at);
  const first = timed[0];
  if (!first) return '';
  const groups: { time: string; labels: string[] }[] = [];
  for (const s of timed) {
    const time = hhmm(s.at);
    const label = TIMELINE_LABELS[s.step];
    const last = groups.at(-1);
    if (last && last.time === time)
      last.labels.push(`${label.charAt(0).toLowerCase()}${label.slice(1)}`);
    else groups.push({ time, labels: [label] });
  }
  const parts = groups.map((g) => `${g.labels.join(', ')} ${g.time}`);
  return `${first.at.slice(0, 10)} · ${parts.join(' · ')} UTC`;
}

/** Summary label for the collapsed details section. */
export function detailsLabel(sources: readonly SourceView[]): string {
  const n = sources.reduce((sum, s) => sum + s.findings.length, 0);
  return `Details: X-ray, ${n} finding${n === 1 ? '' : 's'}, timeline`;
}

// ---- Contamination trace (U-8) ----

export function copiesLine(count: number): string {
  return count === 1 ? 'Also found in 1 other ticket' : `Also found in ${count} other tickets`;
}

const COPY_STATUS: Record<CopyStatus, [string, LozengeAppearance]> = {
  cleaned: ['Cleaned', 'moved'],
  flagged: ['Flagged', 'removed'],
  checking: ['Checking', 'inprogress'],
};

export function copyLozenge(status: CopyStatus): [string, LozengeAppearance] {
  return COPY_STATUS[status];
}

const VIA: Record<CopyVia, string> = {
  link: 'linked issue',
  'remote-link': 'web link',
  jql: 'same text',
};

export function copyHow(via: CopyVia, match: CopyMatch): string {
  return `${VIA[via]} · ${match === 'hidden-fp' ? 'same hidden content' : 'same text and technique'}`;
}
