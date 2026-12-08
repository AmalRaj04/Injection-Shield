import { ENGINE_VERSION, stableStringify, type Tier, type Verdict } from '../engine/index';
import { buildInternalNote, noteSummary, type NoteLine } from '../jira/adfTemplates';
import { JiraError } from '../jira/client';
import { createInternalNote, updateComment } from '../jira/comments';
import { updateLabels } from '../jira/issues';
import { putShieldProperty, type ShieldProperty } from '../jira/properties';
import { sha256 } from '../lib/hash';
import { keys } from '../storage/keys';
import { saveState, type IssueState, type SourceState } from '../storage/state';
import type { PipelineDeps } from './deps';

// The "gate" automations read (SPEC §7.6 steps 3–5, FR-GATE-1…3): issue property, labels and
// the single internal warning note. Written only after content was rewritten.

export const LABELS = {
  scanned: 'shield-scanned',
  flagged: 'shield-flagged',
  error: 'shield-error',
} as const;

const FLAGGING: ReadonlySet<Verdict> = new Set(['cleaned', 'flagged']);

/** One §9.1 summary per source that needs a warning; never quotes content. */
export function noteLineFor(source: SourceState): string | undefined {
  const digest = source.findingsDigest ?? [];
  if (source.verdict === 'cleaned') {
    const parts: string[] = [];
    const hidden = digest
      .filter((f) => f.tier === 'H' && f.neutralizable)
      .reduce((n, f) => n + (f.end - f.start), 0);
    if (hidden > 0) parts.push(noteSummary.hiddenTextRemoved(hidden));
    const hosts = (rule: string) => [
      ...new Set(
        digest
          .filter((f) => f.ruleId === rule && f.neutralizable)
          .flatMap((f) => f.url?.host ?? []),
      ),
    ];
    for (const h of hosts('L1')) parts.push(noteSummary.externalImageRemoved(h));
    for (const h of [...hosts('L2'), ...hosts('L3')]) parts.push(noteSummary.linkRemoved(h));
    if (source.tiers.includes('I')) parts.push(noteSummary.instructionFound());
    return parts.length > 0 ? parts.join('; ') : noteSummary.hiddenTextRemoved(0);
  }
  if (source.verdict === 'flagged') {
    const parts: string[] = [];
    if (source.tiers.includes('H') || source.tiers.includes('L')) {
      parts.push(noteSummary.hiddenTextFlagOnly());
    }
    if (source.tiers.includes('I')) parts.push(noteSummary.instructionFound());
    return parts.length > 0 ? parts.join('; ') : noteSummary.instructionFound();
  }
  if (source.verdict === 'restored') return noteSummary.restored();
  return undefined;
}

/** Needs a human: cleaned or flagged and not yet marked reviewed (D2: verdict stays, label goes). */
const needsReview = (s: SourceState): boolean => FLAGGING.has(s.verdict) && !s.confirmedBy;

export interface Gate {
  property: Omit<ShieldProperty, 'scannedAt'>;
  flagged: boolean;
  error: boolean;
  lines: NoteLine[];
}

export function desiredGate(state: IssueState): Gate {
  const sources = Object.values(state.sources);
  const tiers = [...new Set(sources.flatMap((s) => s.tiers))].sort() as Tier[];
  const verdict = state.issueVerdict === 'pending' ? 'clean' : state.issueVerdict;
  const lines = Object.values(state.sources).flatMap((s) => {
    const summary = noteLineFor(s);
    return summary ? [{ label: s.label, summary }] : [];
  });
  return {
    property: {
      status: verdict === 'error' ? 'error' : 'scanned',
      verdict,
      tiers,
      findingCount: sources.reduce((n, s) => n + s.findingCount, 0),
      engineVersion: ENGINE_VERSION,
      sources: sources.length,
    },
    flagged: sources.some(needsReview),
    error: sources.some((s) => s.verdict === 'error'),
    lines,
  };
}

/** Label changes needed to reach the gate from the issue's current labels. */
export function labelChanges(
  gate: Gate,
  current: readonly string[],
): { add: string[]; remove: string[] } {
  const want: Record<string, boolean> = {
    [LABELS.scanned]: true,
    [LABELS.flagged]: gate.flagged,
    [LABELS.error]: gate.error,
  };
  const add = Object.keys(want).filter((l) => want[l] && !current.includes(l));
  const remove = Object.keys(want).filter((l) => !want[l] && current.includes(l));
  return { add, remove };
}

async function upsertNote(deps: PipelineDeps, issueId: string, lines: NoteLine[]): Promise<void> {
  const body = buildInternalNote(lines);
  const noteKey = keys.note(issueId);
  const existing = await deps.store.get<{ commentId: string }>(noteKey);
  if (existing) {
    try {
      await updateComment(deps.request, issueId, existing.commentId, body);
      return;
    } catch (err) {
      if (!(err instanceof JiraError && err.kind === 'gone')) throw err;
    }
  }
  const commentId = await createInternalNote(deps.request, issueId, body);
  await deps.store.set(noteKey, { commentId });
}

/**
 * Write property, labels and note when they differ from what was last written. Idempotent:
 * re-delivered events and retries never add a second note.
 */
export async function applyGate(
  deps: PipelineDeps,
  state: IssueState,
  currentLabels: readonly string[],
): Promise<IssueState> {
  const gate = desiredGate(state);
  const gateHash = sha256(stableStringify(gate));
  const { add, remove } = labelChanges(gate, currentLabels);
  if (state.gateHash === gateHash && add.length === 0 && remove.length === 0) return state;

  await putShieldProperty(deps.request, state.issueId, {
    ...gate.property,
    scannedAt: deps.clock(),
  });
  await updateLabels(deps.request, state.issueId, add, remove);
  if (gate.lines.length > 0 && state.gateHash !== gateHash) {
    await upsertNote(deps, state.issueId, gate.lines);
  }
  const next = { ...state, gateHash };
  await saveState(deps.store, next);
  return next;
}
