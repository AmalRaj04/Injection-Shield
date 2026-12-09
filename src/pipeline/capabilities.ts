import { findShieldField } from '../jira/fields';
import { keys } from '../storage/keys';
import { listScanRecords } from '../storage/records';
import { loadSettings } from '../storage/settings';
import { serviceDeskProjects, type AdminDeps, type AdminResult } from './admin';
import type { DemoLast } from './demoKit';

// Capability check for Get started and Overview (UPGRADE U-11). Rovo is detected in the page with
// rovo.isEnabled() (V-23); MCP exposure cannot be detected and is shown as a checklist.

export interface Capabilities {
  jsmProjects: number;
  protectedProjects: string[];
  /** Protected projects with at least one scan in the last 30 days. */
  activeProjects: string[];
  fieldPresent: boolean;
  demoLast?: DemoLast;
  recipeDone: boolean;
}

const DAY_MS = 86_400_000;

export async function getCapabilities(deps: AdminDeps): Promise<AdminResult<Capabilities>> {
  const settings = await loadSettings(deps.store);
  const from = new Date(Date.parse(deps.clock()) - 30 * DAY_MS).toISOString();
  const [projects, fieldId, demoLast, recipeDone] = await Promise.all([
    serviceDeskProjects(deps.userRequest),
    findShieldField(deps.request, deps.store).catch(() => undefined),
    deps.store.get<DemoLast>(keys.demoLast()),
    deps.store.get<boolean>(keys.recipeDone()),
  ]);
  const activeProjects: string[] = [];
  for (const projectKey of settings.projects) {
    const page = await listScanRecords(deps.store, { projectKey, from, limit: 1 });
    if (page.items.length > 0) activeProjects.push(projectKey);
  }
  return {
    ok: true,
    data: {
      jsmProjects: projects.length,
      protectedProjects: settings.projects,
      activeProjects,
      fieldPresent: fieldId !== undefined,
      ...(demoLast ? { demoLast } : {}),
      recipeDone: recipeDone === true,
    },
  };
}

/** The admin ticks "I've set up the gate" on Get started (step 3). */
export async function setRecipeDone(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<{ recipeDone: boolean }>> {
  const done = (payload as { done?: unknown } | null)?.done === true;
  await deps.store.set(keys.recipeDone(), done);
  return { ok: true, data: { recipeDone: done } };
}
