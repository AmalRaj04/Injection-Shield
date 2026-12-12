import type { Verdict } from '../engine/index';
import { getIssueBasics } from '../jira/issues';
import { hoursBetween } from '../lib/time';
import { loadState, onlySkipped, type IssueState } from '../storage/state';
import type { PipelineDeps } from './deps';

/** `+0530` → `+05:30` at the end of a Jira timestamp. */
export const TZ_OFFSET = /([+-]\d{2})(\d{2})$/;

// Collapsed-panel lozenge (SPEC §11.2; shape confirmed by V-11).

export type LozengeType = 'default' | 'inprogress' | 'moved' | 'removed' | 'success';

export interface PanelStatus {
  status: { type: 'lozenge'; value: { label: string; type: LozengeType } };
}

const SCANNING_HOURS = 5 / 60;

const BY_VERDICT: Record<Exclude<Verdict, 'pending'>, [string, LozengeType]> = {
  clean: ['Clean', 'success'],
  cleaned: ['Cleaned', 'moved'],
  flagged: ['Flagged', 'removed'],
  restored: ['Restored', 'default'],
  error: ['Error', 'removed'],
};

const lozenge = ([label, type]: [string, LozengeType]): PanelStatus => ({
  status: { type: 'lozenge', value: { label, type } },
});

/** Jira sends offsets as `+0530`; `Date.parse` wants `+05:30`. */
export function isoOffset(jiraTime: string): string {
  return jiraTime.replace(TZ_OFFSET, '$1:$2');
}

export interface StatusInput {
  state: IssueState | undefined;
  isProtected: boolean;
  createdAt: string | undefined;
  now: string;
}

/** The §11.2 table. */
export function statusFor({ state, isProtected, createdAt, now }: StatusInput): PanelStatus {
  if (state && state.issueVerdict !== 'pending') return lozenge(BY_VERDICT[state.issueVerdict]);
  if (!isProtected) return lozenge(['Off', 'default']);
  if (state && onlySkipped(state)) return lozenge(['Team-written', 'default']);
  if (state || (createdAt && hoursBetween(isoOffset(createdAt), now) < SCANNING_HOURS)) {
    return lozenge(['Scanning', 'inprogress']);
  }
  return lozenge(['Not scanned', 'default']);
}

/** Reads the state; fetches the issue's project and creation time only when there is none. */
export async function loadPanelStatus(
  deps: Pick<PipelineDeps, 'store' | 'request' | 'clock' | 'settings'>,
  issueId: string,
): Promise<PanelStatus> {
  const state = await loadState(deps.store, issueId);
  const now = deps.clock();
  if (state && state.issueVerdict !== 'pending') {
    return statusFor({ state, isProtected: true, createdAt: undefined, now });
  }
  const basics = state
    ? { projectKey: state.projectKey, created: undefined }
    : await getIssueBasics(deps.request, issueId);
  return statusFor({
    state,
    isProtected: deps.settings.projects.includes(basics.projectKey),
    createdAt: basics.created,
    now,
  });
}
