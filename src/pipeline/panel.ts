import { route } from '@forge/api';
import {
  scanAdf,
  scanFile,
  scanText,
  toXray,
  type AdfDoc,
  type Finding,
  type RuleId,
  type ScanResult,
  type Severity,
  type Verdict,
  type XraySegment,
} from '../engine/index';
import { GET, jiraJson, type JiraRequest } from '../jira/client';
import { getIssueBasics } from '../jira/issues';
import { userHasPermission } from '../jira/permissions';
import { getDisplayName } from '../jira/users';
import { loadFindings } from '../storage/findings';
import { loadOriginal } from '../storage/originals';
import { toEngineSettings, type Settings } from '../storage/settings';
import { loadState, onlySkipped, type SourceState } from '../storage/state';
import type { PipelineDeps } from './deps';
import { getCopyOrigin } from '../jira/links';
import { copiesView, type CopiesView } from './copies';
import { parseReviewKey, type ScanTextJob, type TextSourceType } from './jobs';
import { loadSource } from './sources';

// Issue panel resolver logic (SPEC §11.1). The handler passes the issue id from the extension
// context only; every call re-checks the caller's access with asUser requests.

export interface PanelDeps extends PipelineDeps {
  /** `asUser().requestJira`: the caller's own permissions. */
  userRequest: JiraRequest;
  accountId: string | undefined;
}

export type PanelErrorCode = 'forbidden' | 'invalid-input' | 'not-found' | 'failed';
export type PanelResult<T> =
  { ok: true; data: T } | { ok: false; error: { code: PanelErrorCode; message: string } };

export interface SourceView {
  sourceKey: string;
  label: string;
  verdict: Verdict;
  maxSeverity: Severity | null;
  findingCount: number;
  ruleIds: RuleId[];
  findings: Finding[];
  confirmed: boolean;
  restoreConflict: boolean;
  canRestore: boolean;
  lastScanAt: string;
  /** First 300 characters of the first decoded hidden payload. */
  revealedPreview?: string;
}

export interface IssueView {
  protected: boolean;
  issueVerdict: Verdict | 'not-scanned' | 'team-written';
  lastScanAt?: string;
  engineVersion?: string;
  sources: SourceView[];
  canEdit: boolean;
  /** Copies found by the contamination trace that the viewer can see (U-8). */
  copies: CopiesView;
  /** This issue is a flagged copy of hidden content from that ticket (unprotected projects). */
  copyOf?: string;
}

export type TimelineStep = 'received' | 'scanned' | 'threat' | 'neutralized' | 'flagged' | 'safe';

/** UPGRADE U-3 contract for the X-ray view. Every string is plain text for text nodes. */
export interface SourceDetail {
  sourceKey: string;
  label: string;
  verdict: Verdict;
  confirmed: boolean;
  findings: Finding[];
  /** Before cleaning (the stored original, else the current content). */
  peopleView: XraySegment[];
  aiView: XraySegment[];
  /** Current content. */
  peopleViewAfter: XraySegment[];
  aiViewAfter: XraySegment[];
  timeline: { step: TimelineStep; at?: string }[];
  truncated: boolean;
  /** Attachments: the views show parts of the file; the file itself is never changed. */
  file?: { kind: string; pages?: number; partial: boolean };
}

const PREVIEW_CHARS = 300;

const fail = (code: PanelErrorCode, message: string): PanelResult<never> => ({
  ok: false,
  error: { code, message },
});

/** The caller can open the issue (FR-UI-ISSUE-6; customers get 403/404 here). */
export async function canBrowse(userRequest: JiraRequest, issueId: string): Promise<boolean> {
  try {
    await jiraJson(userRequest, route`/rest/api/3/issue/${issueId}?fields=id`, GET);
    return true;
  } catch {
    return false;
  }
}

export async function canEditIssue(userRequest: JiraRequest, issueId: string): Promise<boolean> {
  try {
    return await userHasPermission(userRequest, 'EDIT_ISSUES', { issueId });
  } catch {
    return false;
  }
}

/** Comment labels get the author's current display name, read as the viewing user. */
async function shownLabel(deps: PanelDeps, s: SourceState): Promise<string> {
  if (s.label !== 'Comment' || !s.author) return s.label;
  try {
    const name = await getDisplayName(deps.userRequest, s.author.accountId);
    return name ? `Comment by ${name}` : s.label;
  } catch {
    return s.label;
  }
}

export function sourceView(sourceKey: string, s: SourceState): SourceView {
  const findings = s.findingsDigest ?? [];
  const revealed = findings.find((f) => f.revealed)?.revealed;
  const view: SourceView = {
    sourceKey,
    label: s.label,
    verdict: s.verdict,
    maxSeverity: s.maxSeverity,
    findingCount: s.findingCount,
    ruleIds: s.ruleIds,
    findings,
    confirmed: s.confirmedBy !== undefined,
    restoreConflict: s.restoreConflict === true,
    canRestore: s.verdict === 'cleaned' && s.origKey !== undefined,
    lastScanAt: s.lastScanAt,
  };
  if (revealed) view.revealedPreview = revealed.slice(0, PREVIEW_CHARS);
  return view;
}

export async function getIssueView(
  deps: PanelDeps,
  issueId: string,
): Promise<PanelResult<IssueView>> {
  if (!(await canBrowse(deps.userRequest, issueId))) return fail('forbidden', 'No access');
  const state = await loadState(deps.store, issueId);
  const projectKey = state?.projectKey ?? (await getIssueBasics(deps.request, issueId)).projectKey;
  const sources = Object.entries(state?.sources ?? {});
  const lastScanAt = sources
    .map(([, s]) => s.lastScanAt)
    .sort()
    .at(-1);
  const view: IssueView = {
    protected: deps.settings.projects.includes(projectKey),
    issueVerdict: !state
      ? 'not-scanned'
      : state.issueVerdict !== 'pending'
        ? state.issueVerdict
        : onlySkipped(state)
          ? 'team-written'
          : 'not-scanned',
    sources: await Promise.all(
      sources.map(async ([key, s]) => ({
        ...sourceView(key, s),
        label: await shownLabel(deps, s),
      })),
    ),
    canEdit: await canEditIssue(deps.userRequest, issueId),
    copies: await copiesView(deps, issueId),
  };
  if (lastScanAt) view.lastScanAt = lastScanAt;
  if (!view.protected) {
    const origin = await getCopyOrigin(deps.request, issueId).catch(() => undefined);
    if (origin) view.copyOf = origin;
  }
  return { ok: true, data: view };
}

function scanOf(content: unknown, sourceType: TextSourceType, settings: Settings): ScanResult {
  const ctx = { sourceType, settings: toEngineSettings(settings) } as const;
  const isDoc =
    typeof content === 'object' &&
    content !== null &&
    (content as { type?: unknown }).type === 'doc';
  return isDoc
    ? scanAdf(content as AdfDoc, { ...ctx, format: 'adf' })
    : scanText(typeof content === 'string' ? content : '', { ...ctx, format: 'text' });
}

/** Protection timeline (U-3) from the stored source state. Steps without a time are omitted. */
export function timelineFor(s: SourceState): SourceDetail['timeline'] {
  const steps: SourceDetail['timeline'] = [];
  const add = (step: TimelineStep, at: string | undefined) => {
    if (at) steps.push({ step, at });
  };
  add('received', s.receivedAt);
  if (s.verdict === 'error') return steps;
  add('scanned', s.lastScanAt);
  if (s.verdict === 'clean') {
    add('safe', s.lastScanAt);
    return steps;
  }
  if (s.findingCount > 0) add('threat', s.lastScanAt);
  if (s.verdict === 'cleaned') add('neutralized', s.lastScanAt);
  if (s.verdict === 'flagged') add('flagged', s.lastScanAt);
  if (s.confirmedAt) add('safe', s.confirmedAt);
  else if (s.verdict === 'cleaned') add('safe', s.lastScanAt);
  return steps;
}

function textJob(issueId: string, sourceType: TextSourceType, sourceId: string): ScanTextJob {
  return {
    v: 1,
    kind: 'scan-text',
    issueId,
    trigger: 'manual',
    enqueuedAt: '',
    sourceType,
    sourceId,
  };
}

/** Look up a source the panel may act on: the key must name a source in this issue's state. */
async function knownSource(
  deps: PanelDeps,
  issueId: string,
  payload: unknown,
): Promise<
  PanelResult<{ key: string; type: TextSourceType | 'attachment'; id: string; state: SourceState }>
> {
  const raw = (payload as { sourceKey?: unknown } | null)?.sourceKey;
  const parsed = parseReviewKey(raw);
  if (!parsed || typeof raw !== 'string') return fail('invalid-input', 'Unknown source');
  const state = (await loadState(deps.store, issueId))?.sources[raw];
  if (!state) return fail('not-found', 'Unknown source');
  return { ok: true, data: { key: raw, type: parsed.sourceType, id: parsed.sourceId, state } };
}

export async function getSourceDetail(
  deps: PanelDeps,
  issueId: string,
  payload: unknown,
): Promise<PanelResult<SourceDetail>> {
  if (!(await canBrowse(deps.userRequest, issueId))) return fail('forbidden', 'No access');
  const known = await knownSource(deps, issueId, payload);
  if (!known.ok) return known;
  const { key, type, id, state } = known.data;
  if (type === 'attachment') return attachmentDetail(deps, issueId, key, state);
  const current = await loadSource(deps.request, textJob(issueId, type, id));
  if (!current) return fail('not-found', 'Source no longer exists');
  const original = state.origKey ? await loadOriginal(deps.store, state.origKey) : undefined;
  const stored = await loadFindings(deps.store, issueId, key);
  const before = scanOf(original?.content ?? current.content, type, deps.settings);
  const after = scanOf(current.content, type, deps.settings);
  const views = [
    toXray(before.units, before.findings, { mode: 'people' }),
    toXray(before.units, before.findings, { mode: 'ai' }),
    toXray(after.units, after.findings, { mode: 'people' }),
    toXray(after.units, after.findings, { mode: 'ai' }),
  ] as const;
  return {
    ok: true,
    data: {
      sourceKey: key,
      label: await shownLabel(deps, state),
      verdict: state.verdict,
      confirmed: state.confirmedBy !== undefined,
      findings: stored?.findings ?? state.findingsDigest ?? [],
      peopleView: views[0].segments,
      aiView: views[1].segments,
      peopleViewAfter: views[2].segments,
      aiViewAfter: views[3].segments,
      timeline: timelineFor(state),
      truncated: before.truncated || after.truncated || views.some((v) => v.truncated),
    },
  };
}

/** X-ray for an attachment from the excerpt stored at scan time (never re-downloads the file). */
async function attachmentDetail(
  deps: PanelDeps,
  issueId: string,
  key: string,
  state: SourceState,
): Promise<PanelResult<SourceDetail>> {
  const stored = await loadFindings(deps.store, issueId, key);
  const excerpt = stored?.excerpt;
  const base = {
    sourceKey: key,
    label: await shownLabel(deps, state),
    verdict: state.verdict,
    confirmed: state.confirmedBy !== undefined,
    findings: stored?.findings ?? state.findingsDigest ?? [],
    timeline: timelineFor(state),
  };
  if (!excerpt) {
    return {
      ok: true,
      data: {
        ...base,
        peopleView: [],
        aiView: [],
        peopleViewAfter: [],
        aiViewAfter: [],
        truncated: false,
        file: { kind: state.extra?.kind ?? 'file', partial: true },
      },
    };
  }
  const result = scanFile(
    { ...excerpt, truncated: false, warnings: [] },
    { sourceType: 'attachment', format: 'file', settings: toEngineSettings(deps.settings) },
  );
  const people = toXray(result.units, result.findings, { mode: 'people' });
  const ai = toXray(result.units, result.findings, { mode: 'ai' });
  const file: SourceDetail['file'] = { kind: excerpt.kind, partial: excerpt.partial };
  if (excerpt.pages !== undefined) file.pages = excerpt.pages;
  return {
    ok: true,
    data: {
      ...base,
      peopleView: people.segments,
      aiView: ai.segments,
      peopleViewAfter: people.segments,
      aiViewAfter: ai.segments,
      truncated: people.truncated || ai.truncated,
      file,
    },
  };
}

/** Queue a restore or confirm (SPEC §7.7) after checking EDIT_ISSUES for the caller. */
export async function requestAction(
  deps: PanelDeps,
  issueId: string,
  payload: unknown,
  kind: 'restore' | 'confirm',
): Promise<PanelResult<{ queued: true }>> {
  if (!deps.accountId || !(await canBrowse(deps.userRequest, issueId))) {
    return fail('forbidden', 'No access');
  }
  if (!(await canEditIssue(deps.userRequest, issueId))) {
    return fail('forbidden', 'You need permission to edit this issue');
  }
  const known = await knownSource(deps, issueId, payload);
  if (!known.ok) return known;
  if (kind === 'restore' && !sourceView(known.data.key, known.data.state).canRestore) {
    return fail('invalid-input', 'Nothing to restore');
  }
  await deps.sink.push('scan', [
    {
      job: {
        v: 1,
        kind,
        issueId,
        trigger: 'manual',
        enqueuedAt: deps.clock(),
        sourceKey: known.data.key,
        actorAccountId: deps.accountId,
      },
    },
  ]);
  return { ok: true, data: { queued: true } };
}
