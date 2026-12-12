import { demoTicketE, demoTickets, linkIssues, type DemoTicket } from '../jira/demoTickets';
import { createIssue, getProject } from '../jira/issues';
import { NO_ISSUE, writeAuditEvent } from '../storage/audit';
import { keys } from '../storage/keys';
import { loadSettings } from '../storage/settings';
import {
  fail,
  serviceDeskProjects,
  updateSettings,
  type AdminDeps,
  type AdminResult,
} from './admin';
import type { QueuedJob } from './jobs';

// Demo kit v1.1 (SPEC §9.4, UPGRADE U-11): five tickets in an existing JSM project, E linked to A.
// The intake trigger ignores the app's own writes, so the scans are queued here.

export const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,19}$/;

export interface DemoResult {
  projectKey: string;
  protectedNow: boolean;
  tickets: (Omit<DemoTicket, 'description'> & { key: string })[];
}

export interface DemoLast {
  projectKey: string;
  keys: string[];
  at: string;
}

export async function runDemoKit(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<DemoResult>> {
  const projectKey = (payload as { projectKey?: unknown } | null)?.projectKey;
  if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) {
    return fail('invalid-input', 'Choose a service project');
  }
  const visible = await serviceDeskProjects(deps.userRequest);
  if (!visible.some((p) => p.key === projectKey)) {
    return fail('invalid-input', 'Choose a service project you can see');
  }

  const stored = await loadSettings(deps.store);
  let protectedNow = false;
  if (!stored.projects.includes(projectKey)) {
    const saved = await updateSettings(deps, { projects: [...stored.projects, projectKey] });
    if (!saved.ok) return saved;
    protectedNow = true;
  }

  const project = await getProject(deps.request, projectKey);
  const issueTypeId = project.issueTypeIds[0];
  if (!project.id || !issueTypeId) return fail('failed', 'The project has no usable issue type');

  const created: DemoResult['tickets'] = [];
  const now = deps.clock();
  try {
    const make = async (t: DemoTicket) => {
      const issue = await createIssue(deps.request, {
        projectId: project.id,
        issueTypeId,
        summary: t.summary,
        description: t.description,
        labels: ['shield-demo'],
      });
      created.push({
        id: t.id,
        key: issue.key,
        summary: t.summary,
        expected: t.expected,
        shows: t.shows,
      });
      return issue;
    };
    const issues = [];
    for (const t of demoTickets()) issues.push(await make(t));
    const a = created[0];
    if (!a) throw new Error('ticket A missing');
    issues.push(await make(demoTicketE(a.key)));
    const e = created[4];
    if (e) await linkIssues(deps.request, a.key, e.key);

    const jobs: QueuedJob[] = issues.flatMap((issue) =>
      (['summary', 'description'] as const).map((sourceType) => ({
        job: {
          v: 1,
          kind: 'scan-text',
          issueId: issue.id,
          trigger: 'demo',
          enqueuedAt: now,
          sourceType,
          sourceId: sourceType,
        },
      })),
    );
    await deps.sink.push('scan', jobs);
  } catch {
    await writeAuditEvent(deps.store, {
      type: 'demo-run',
      actorAccountId: deps.accountId ?? 'unknown',
      issueId: NO_ISSUE,
      details: { projectKey, status: 'partial', created: created.map((t) => t.key) },
      createdAt: now,
    });
    return fail('failed', `Demo kit stopped after ${created.length} of 5 tickets`);
  }

  const last: DemoLast = { projectKey, keys: created.map((t) => t.key), at: now };
  await deps.store.set(keys.demoLast(), last);
  await writeAuditEvent(deps.store, {
    type: 'demo-run',
    actorAccountId: deps.accountId ?? 'unknown',
    issueId: NO_ISSUE,
    details: { projectKey, status: 'ok', created: last.keys },
    createdAt: now,
  });
  return { ok: true, data: { projectKey, protectedNow, tickets: created } };
}
