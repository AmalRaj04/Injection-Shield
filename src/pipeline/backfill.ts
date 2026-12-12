import { at, isRecord, str } from '../jira/client';
import { searchJql } from '../jira/search';
import { NO_ISSUE, writeAuditEvent } from '../storage/audit';
import { keys } from '../storage/keys';
import type { Store } from '../storage/store';
import { fail, PROJECT_KEY, type AdminDeps, type AdminResult } from './admin';
import type { PipelineDeps } from './deps';
import type { BackfillPageJob, QueuedJob } from './jobs';

// Backfill (SPEC §7.9): scan tickets that changed in the last days, e.g. right after a project
// is protected. Pages are read by a queue worker; each ticket gets normal scan jobs.

export const MAX_DAYS = 30;
export const MAX_ISSUES = 500;
const PAGE_SIZE = 50;
const LAST_KEY = 'backfill:last';
export const NON_DIGIT = /\D/g;

export interface BackfillRun {
  runId: string;
  projectKey: string;
  days: number;
  clean: boolean;
  status: 'running' | 'done' | 'cancelled';
  startedAt: string;
  finishedAt?: string;
  pages: number;
  issues: number;
  jobsQueued: number;
  /** True when the run stopped at MAX_ISSUES. */
  capped: boolean;
}

const loadRun = (store: Store, runId: string) => store.get<BackfillRun>(keys.backfill(runId));
const saveRun = (store: Store, run: BackfillRun) => store.set(keys.backfill(run.runId), run);

/** The latest run, for the admin page. */
export async function getBackfill(deps: AdminDeps): Promise<AdminResult<BackfillRun | null>> {
  const runId = await deps.store.get<string>(LAST_KEY);
  return { ok: true, data: (runId && (await loadRun(deps.store, runId))) || null };
}

export async function startBackfill(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<BackfillRun>> {
  if (!isRecord(payload)) return fail('invalid-input', 'Choose a project and a number of days');
  const projectKey = payload.projectKey;
  const days = payload.days;
  if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) {
    return fail('invalid-input', 'Choose a project');
  }
  if (!deps.settings.projects.includes(projectKey)) {
    return fail('invalid-input', 'Protect the project first');
  }
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    return fail('invalid-input', `Days must be a whole number from 1 to ${MAX_DAYS}`);
  }
  const current = await getBackfill(deps);
  if (current.ok && current.data?.status === 'running') {
    return fail('invalid-input', 'A scan of recent tickets is already running');
  }
  const now = deps.clock();
  const run: BackfillRun = {
    runId: now.replace(NON_DIGIT, '').slice(0, 17),
    projectKey,
    days,
    clean: payload.clean === true,
    status: 'running',
    startedAt: now,
    pages: 0,
    issues: 0,
    jobsQueued: 0,
    capped: false,
  };
  await saveRun(deps.store, run);
  await deps.store.set(LAST_KEY, run.runId);
  await writeAuditEvent(deps.store, {
    type: 'backfill-start',
    actorAccountId: deps.accountId ?? '',
    issueId: NO_ISSUE,
    details: { projectKey, days, clean: run.clean },
    createdAt: now,
  });
  await deps.sink.push('backfill', [{ job: pageJob(run, now) }]);
  return { ok: true, data: run };
}

export async function cancelBackfill(deps: AdminDeps): Promise<AdminResult<BackfillRun | null>> {
  const current = await getBackfill(deps);
  if (!current.ok || current.data?.status !== 'running') return current;
  const run: BackfillRun = { ...current.data, status: 'cancelled', finishedAt: deps.clock() };
  await saveRun(deps.store, run);
  await writeAuditEvent(deps.store, {
    type: 'backfill-cancel',
    actorAccountId: deps.accountId ?? '',
    issueId: NO_ISSUE,
    details: { projectKey: run.projectKey, issues: run.issues },
    createdAt: run.finishedAt ?? deps.clock(),
  });
  return { ok: true, data: run };
}

function pageJob(run: BackfillRun, now: string, nextPageToken?: string): BackfillPageJob {
  return {
    v: 1,
    kind: 'backfill-page',
    // One backfill at a time: every page shares this concurrency key.
    issueId: 'backfill',
    trigger: 'backfill',
    enqueuedAt: now,
    runId: run.runId,
    ...(nextPageToken ? { nextPageToken } : {}),
  };
}

/** Scan jobs for one issue from its search result: text sources, comments and attachments. */
function issueJobs(
  issueId: string,
  fields: unknown,
  run: BackfillRun,
  now: string,
  customFieldIds: readonly string[],
): { scan: QueuedJob[]; attachment: QueuedJob[] } {
  const base = { v: 1 as const, issueId, trigger: 'backfill' as const, enqueuedAt: now };
  const mode = run.clean ? { forceClean: true } : { flagOnly: true };
  const scan: QueuedJob[] = [
    { job: { ...base, kind: 'scan-text', sourceType: 'summary', sourceId: 'summary', ...mode } },
    {
      job: {
        ...base,
        kind: 'scan-text',
        sourceType: 'description',
        sourceId: 'description',
        ...mode,
      },
    },
  ];
  for (const fieldId of customFieldIds) {
    scan.push({
      job: { ...base, kind: 'scan-text', sourceType: 'customfield', sourceId: fieldId, ...mode },
    });
  }
  const comments = at(fields, 'comment', 'comments');
  for (const c of Array.isArray(comments) ? comments : []) {
    const id = str(at(c, 'id'));
    if (id)
      scan.push({
        job: { ...base, kind: 'scan-text', sourceType: 'comment', sourceId: id, ...mode },
      });
  }
  const files = at(fields, 'attachment');
  const attachment: QueuedJob[] = [];
  for (const a of Array.isArray(files) ? files : []) {
    const id = str(at(a, 'id'));
    if (id) attachment.push({ job: { ...base, kind: 'scan-attachment', attachmentId: id } });
  }
  return { scan, attachment };
}

export type PageResult = { status: 'next' | 'done' | 'cancelled' | 'gone'; issues: number };

/** One page of a run: queue scans for up to 50 issues, then the next page or finish. */
export async function processBackfillPage(
  deps: PipelineDeps,
  job: BackfillPageJob,
): Promise<PageResult> {
  const run = await loadRun(deps.store, job.runId);
  if (!run) return { status: 'gone', issues: 0 };
  if (run.status !== 'running') return { status: 'cancelled', issues: 0 };
  const now = deps.clock();
  const room = MAX_ISSUES - run.issues;
  const page = await searchJql(deps.request, {
    jql: `project = "${run.projectKey}" AND updated >= -${run.days}d ORDER BY updated DESC`,
    fields: ['comment', 'attachment'],
    maxResults: Math.min(PAGE_SIZE, room),
    ...(job.nextPageToken ? { nextPageToken: job.nextPageToken } : {}),
  });
  const issues = page.issues.filter((i) => i.id).slice(0, room);
  const scan: QueuedJob[] = [];
  const attachment: QueuedJob[] = [];
  for (const issue of issues) {
    const jobs = issueJobs(issue.id, issue.fields, run, now, deps.settings.customFieldIds);
    scan.push(...jobs.scan);
    attachment.push(...jobs.attachment);
  }
  if (scan.length > 0) await deps.sink.push('scan', scan);
  if (attachment.length > 0) await deps.sink.push('attachment', attachment);

  const latest = (await loadRun(deps.store, job.runId)) ?? run;
  const updated: BackfillRun = {
    ...latest,
    pages: latest.pages + 1,
    issues: latest.issues + issues.length,
    jobsQueued: latest.jobsQueued + scan.length + attachment.length,
  };
  const more = page.nextPageToken !== undefined && updated.issues < MAX_ISSUES;
  if (latest.status === 'running' && more) {
    await saveRun(deps.store, updated);
    await deps.sink.push('backfill', [{ job: pageJob(updated, now, page.nextPageToken) }]);
    return { status: 'next', issues: issues.length };
  }
  const finished: BackfillRun = {
    ...updated,
    status: latest.status === 'running' ? 'done' : latest.status,
    capped: page.nextPageToken !== undefined && updated.issues >= MAX_ISSUES,
    finishedAt: now,
  };
  await saveRun(deps.store, finished);
  return { status: finished.status === 'done' ? 'done' : 'cancelled', issues: issues.length };
}
