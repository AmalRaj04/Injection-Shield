import type { CopyMatch } from '../engine/index';
import { browsableIssueIds, userHasPermission } from '../jira/permissions';
import { loadState } from '../storage/state';
import { loadTrace, type CopyLink, type CopyVia } from '../storage/trace';
import { parseSourceKey, type QueuedJob } from './jobs';
import type { PanelDeps, PanelResult } from './panel';

// Contamination trace in the issue panel (UPGRADE U-8): the copies the viewer can see, and the
// "Check for copies" and "Clean copy" actions. Copy ids always come from the stored trace.

export type CopyStatus = 'cleaned' | 'flagged' | 'checking';

export interface CopyView {
  issueId: string;
  issueKey: string;
  via: CopyVia;
  match: CopyMatch;
  status: CopyStatus;
  /** The copy is in a protected project and still flagged: "Clean copy" can rewrite it. */
  canClean: boolean;
}

export interface CopiesView {
  checkedAt?: string;
  copies: CopyView[];
}

export const ISSUE_ID = /^\d{1,20}$/;

async function statusOf(deps: PanelDeps, link: CopyLink): Promise<CopyStatus> {
  if (link.handling === 'flagged-only') return 'flagged';
  const state = await loadState(deps.store, link.issueId);
  const verdicts = link.sources.map((k) => state?.sources[k]?.verdict);
  if (verdicts.some((v) => v === 'flagged' || v === 'error')) return 'flagged';
  if (verdicts.some((v) => v === 'cleaned')) return 'cleaned';
  return 'checking';
}

/** Copies of `issueId`, limited to issues the viewing user can browse (AC-U8-3). */
export async function copiesView(deps: PanelDeps, issueId: string): Promise<CopiesView> {
  const trace = await loadTrace(deps.store, issueId);
  if (!trace) return { copies: [] };
  const visible = await browsableIssueIds(
    deps.userRequest,
    trace.links.map((l) => l.issueId),
  );
  const copies = await Promise.all(
    trace.links
      .filter((l) => visible.has(l.issueId))
      .map(async (l): Promise<CopyView> => {
        const status = await statusOf(deps, l);
        return {
          issueId: l.issueId,
          issueKey: l.issueKey,
          via: l.via,
          match: l.match,
          status,
          canClean: l.handling === 'scanned' && status === 'flagged',
        };
      }),
  );
  return { checkedAt: trace.checkedAt, copies };
}

const fail = (code: 'forbidden' | 'invalid-input', message: string): PanelResult<never> => ({
  ok: false,
  error: { code, message },
});

async function canEdit(deps: PanelDeps, issueId: string): Promise<boolean> {
  try {
    return await userHasPermission(deps.userRequest, 'EDIT_ISSUES', { issueId });
  } catch {
    return false;
  }
}

/** "Check for copies": a manual trace of this issue. Needs edit rights on it. */
export async function checkCopies(
  deps: PanelDeps,
  issueId: string,
): Promise<PanelResult<{ queued: true }>> {
  if (!deps.accountId || !(await canEdit(deps, issueId))) {
    return fail('forbidden', 'You need permission to edit this issue');
  }
  await deps.sink.push('scan', [
    { job: { v: 1, kind: 'trace', issueId, trigger: 'manual', enqueuedAt: deps.clock() } },
  ]);
  return { ok: true, data: { queued: true } };
}

/** "Clean copy": clean a flagged copy in a protected project. Needs edit rights on the copy. */
export async function cleanCopy(
  deps: PanelDeps,
  issueId: string,
  payload: unknown,
): Promise<PanelResult<{ queued: true }>> {
  const target =
    typeof payload === 'object' && payload !== null
      ? (payload as { copyIssueId?: unknown }).copyIssueId
      : undefined;
  if (typeof target !== 'string' || !ISSUE_ID.test(target)) {
    return fail('invalid-input', 'Unknown copy');
  }
  const link = (await loadTrace(deps.store, issueId))?.links.find((l) => l.issueId === target);
  if (!link || link.handling !== 'scanned') return fail('invalid-input', 'Unknown copy');
  if (!deps.accountId || !(await canEdit(deps, target))) {
    return fail('forbidden', 'You need permission to edit the copy');
  }
  const now = deps.clock();
  const jobs: QueuedJob[] = link.sources.flatMap((key) => {
    const parsed = parseSourceKey(key);
    return parsed
      ? [
          {
            job: {
              v: 1,
              kind: 'scan-text',
              issueId: target,
              trigger: 'propagation',
              enqueuedAt: now,
              forceClean: true,
              ...parsed,
            },
          },
        ]
      : [];
  });
  await deps.sink.push('scan', jobs);
  return { ok: true, data: { queued: true } };
}
