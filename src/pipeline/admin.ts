import { route } from '@forge/api';
import {
  ALL_RULES,
  ENGINE_VERSION,
  RULES,
  RULESET_VERSION,
  type RuleId,
  type Tier,
  type Verdict,
} from '../engine/index';
import { at, GET, jiraJson, str, type JiraRequest } from '../jira/client';
import { userHasPermission } from '../jira/permissions';
import { listAuditEvents, type AuditEvent } from '../storage/audit';
import { listScanRecords, type ScanRecord } from '../storage/records';
import { CUSTOM_FIELD, loadSettings, saveSettings, type Settings } from '../storage/settings';
import type { PipelineDeps } from './deps';
import type { PanelErrorCode, PanelResult } from './panel';

// Admin resolver logic (SPEC §11.3, UPGRADE U-2/U-11). Every call is gated on the caller's
// ADMINISTER permission; payload values are validated, never trusted.

export interface AdminDeps extends PipelineDeps {
  /** `asUser().requestJira`: the caller's own permissions. */
  userRequest: JiraRequest;
  accountId: string | undefined;
}

export type AdminResult<T> = PanelResult<T>;

export const fail = (code: PanelErrorCode, message: string): AdminResult<never> => ({
  ok: false,
  error: { code, message },
});

export async function isAdmin(deps: AdminDeps): Promise<boolean> {
  if (!deps.accountId) return false;
  try {
    return await userHasPermission(deps.userRequest, 'ADMINISTER');
  } catch {
    return false;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,19}$/;
const VERDICTS: readonly Verdict[] = ['clean', 'cleaned', 'flagged', 'restored', 'error'];
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]{1,12}Z)?$/;
export const CURSOR = /^[\w\-+/=.:]{1,2000}$/;

// ---------- Overview ----------

/** Rule families for the technique breakdown (U-2). Attachments count by source type. */
export const FAMILIES = {
  'tag-smuggling': ['H1', 'H2'],
  'zero-width': ['H3', 'H5'],
  bidi: ['H4'],
  'hidden-styling': ['H6', 'H8'],
  'exfil-links': ['L1', 'L2', 'L3'],
  instructions: ['I1', 'I2', 'I3', 'I4'],
} as const satisfies Record<string, readonly RuleId[]>;
export type Family = keyof typeof FAMILIES | 'attachments';

export interface Totals {
  scanned: number;
  cleaned: number;
  flagged: number;
  restored: number;
  errors: number;
}

export interface Overview {
  days: 7 | 30;
  totals: Totals;
  previous: Totals;
  byDay: { date: string; cleaned: number; flagged: number }[];
  byFamily: { family: Family; count: number }[];
  topProjects: { projectKey: string; count: number }[];
  recent: Pick<
    ScanRecord,
    'issueKey' | 'projectKey' | 'sourceType' | 'verdict' | 'ruleIds' | 'createdAt'
  >[];
  mode: Settings['mode'];
  projects: string[];
  capped: boolean;
}

const MAX_RECORDS = 5000;
const DAY_MS = 86_400_000;

/** Scan records newer than `from`, newest first, at most MAX_RECORDS. */
export async function recordsSince(
  deps: Pick<PipelineDeps, 'store'>,
  from: string,
): Promise<{ records: ScanRecord[]; capped: boolean }> {
  const records: ScanRecord[] = [];
  let cursor: string | undefined;
  do {
    const page = await listScanRecords(deps.store, {
      from,
      limit: 50,
      ...(cursor ? { cursor } : {}),
    });
    records.push(...page.items.map((i) => i.value));
    cursor = page.nextCursor;
  } while (cursor && records.length < MAX_RECORDS);
  return { records: records.slice(0, MAX_RECORDS), capped: cursor !== undefined };
}

function emptyTotals(): Totals {
  return { scanned: 0, cleaned: 0, flagged: 0, restored: 0, errors: 0 };
}

function addTo(t: Totals, r: ScanRecord): void {
  t.scanned++;
  if (r.action === 'cleaned') t.cleaned++;
  if (r.action === 'flagged') t.flagged++;
  if (r.action === 'restored') t.restored++;
  if (r.verdict === 'error') t.errors++;
}

/** Pure aggregation, exported for tests. `now` is an ISO timestamp. */
export function aggregate(
  records: readonly ScanRecord[],
  days: number,
  now: string,
): Omit<Overview, 'mode' | 'projects' | 'capped' | 'days'> {
  const end = Date.parse(now);
  const start = new Date(end - days * DAY_MS).toISOString();
  const prevStart = new Date(end - 2 * days * DAY_MS).toISOString();
  const totals = emptyTotals();
  const previous = emptyTotals();
  const dayMap = new Map<string, { cleaned: number; flagged: number }>();
  for (let i = days - 1; i >= 0; i--) {
    dayMap.set(new Date(end - i * DAY_MS).toISOString().slice(0, 10), { cleaned: 0, flagged: 0 });
  }
  const families = new Map<Family, number>();
  const projects = new Map<string, number>();
  const current: ScanRecord[] = [];
  for (const r of records) {
    if (r.createdAt >= start) {
      current.push(r);
      addTo(totals, r);
      const day = dayMap.get(r.createdAt.slice(0, 10));
      if (day && r.action === 'cleaned') day.cleaned++;
      if (day && r.action === 'flagged') day.flagged++;
      if (r.findingCount > 0) {
        projects.set(r.projectKey, (projects.get(r.projectKey) ?? 0) + 1);
        for (const [family, ids] of Object.entries(FAMILIES) as [Family, readonly RuleId[]][]) {
          if (r.ruleIds.some((id) => ids.includes(id))) {
            families.set(family, (families.get(family) ?? 0) + 1);
          }
        }
        if (r.sourceType === 'attachment') {
          families.set('attachments', (families.get('attachments') ?? 0) + 1);
        }
      }
    } else if (r.createdAt >= prevStart) {
      addTo(previous, r);
    }
  }
  return {
    totals,
    previous,
    byDay: [...dayMap.entries()].map(([date, v]) => ({ date, ...v })),
    byFamily: ([...Object.keys(FAMILIES), 'attachments'] as Family[]).map((family) => ({
      family,
      count: families.get(family) ?? 0,
    })),
    topProjects: [...projects.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([projectKey, count]) => ({ projectKey, count })),
    recent: current
      .filter((r) => r.findingCount > 0)
      .slice(0, 10)
      .map((r) => ({
        issueKey: r.issueKey,
        projectKey: r.projectKey,
        sourceType: r.sourceType,
        verdict: r.verdict,
        ruleIds: r.ruleIds,
        createdAt: r.createdAt,
      })),
  };
}

export async function getOverview(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<Overview>> {
  const days = isRecord(payload) && payload.days === 30 ? 30 : 7;
  const now = deps.clock();
  const from = new Date(Date.parse(now) - 2 * days * DAY_MS).toISOString();
  const { records, capped } = await recordsSince(deps, from);
  return {
    ok: true,
    data: {
      days,
      ...aggregate(records, days, now),
      mode: deps.settings.mode,
      projects: deps.settings.projects,
      capped,
    },
  };
}

// ---------- Detections ----------

export type DetectionRow = Omit<ScanRecord, 'engineVersion' | 'rulesetVersion' | 'durationMs'>;

function toRow(r: ScanRecord): DetectionRow {
  const row: Partial<ScanRecord> = { ...r };
  delete row.engineVersion;
  delete row.rulesetVersion;
  delete row.durationMs;
  return row as DetectionRow;
}

export async function listDetections(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<{ items: DetectionRow[]; nextCursor?: string }>> {
  const p = isRecord(payload) ? payload : {};
  const q: Parameters<typeof listScanRecords>[1] = {};
  if (p.projectKey !== undefined) {
    if (typeof p.projectKey !== 'string' || !PROJECT_KEY.test(p.projectKey)) {
      return fail('invalid-input', 'Invalid project');
    }
    q.projectKey = p.projectKey;
  }
  if (p.verdict !== undefined) {
    if (!VERDICTS.includes(p.verdict as Verdict)) return fail('invalid-input', 'Invalid verdict');
    q.verdict = p.verdict as Verdict;
  }
  for (const k of ['from', 'to'] as const) {
    const v = p[k];
    if (v === undefined) continue;
    if (typeof v !== 'string' || !ISO_DATE.test(v)) return fail('invalid-input', 'Invalid date');
    q[k] = v;
  }
  if (p.cursor !== undefined) {
    if (typeof p.cursor !== 'string' || !CURSOR.test(p.cursor)) {
      return fail('invalid-input', 'Invalid cursor');
    }
    q.cursor = p.cursor;
  }
  q.limit = typeof p.limit === 'number' ? Math.min(Math.max(Math.trunc(p.limit), 1), 50) : 25;
  // The index serves one filter; the others narrow the page in memory.
  const page = await listScanRecords(deps.store, q);
  const items = page.items
    .map((i) => i.value)
    .filter((r) => !q.verdict || r.verdict === q.verdict)
    .filter((r) => !q.projectKey || r.projectKey === q.projectKey)
    .map(toRow);
  return { ok: true, data: { items, ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}) } };
}

// ---------- Settings and projects ----------

export interface ProjectRef {
  id: string;
  key: string;
  name: string;
}

/** JSM projects the calling admin can see. */
export async function serviceDeskProjects(userRequest: JiraRequest): Promise<ProjectRef[]> {
  const body = await jiraJson(
    userRequest,
    route`/rest/api/3/project/search?typeKey=service_desk&maxResults=100`,
    GET,
  );
  const values = at(body, 'values');
  if (!Array.isArray(values)) return [];
  return values.flatMap((v) => {
    const id = str(at(v, 'id'));
    const key = str(at(v, 'key'));
    const name = str(at(v, 'name'));
    return id && key ? [{ id, key, name: name ?? key }] : [];
  });
}

export async function listServiceDeskProjects(deps: AdminDeps): Promise<AdminResult<ProjectRef[]>> {
  return { ok: true, data: await serviceDeskProjects(deps.userRequest) };
}

/** Settings as the UI sees them (thresholds are not exposed in v1). */
export type SettingsView = Omit<Settings, 'thresholds'>;

function view(s: Settings): SettingsView {
  const copy: Partial<Settings> = { ...s };
  delete copy.thresholds;
  return copy as SettingsView;
}

export interface TextField {
  id: string;
  name: string;
}

const TEXT_FIELD_TYPES = [
  'com.atlassian.jira.plugin.system.customfieldtypes:textarea',
  'com.atlassian.jira.plugin.system.customfieldtypes:textfield',
];

/** Text custom fields the admin can choose to scan (paragraph and short text). */
export async function listTextFields(deps: AdminDeps): Promise<AdminResult<TextField[]>> {
  const body = await jiraJson(deps.userRequest, route`/rest/api/3/field`, GET);
  const fields = (Array.isArray(body) ? body : [])
    .filter(
      (f) =>
        at(f, 'custom') === true && TEXT_FIELD_TYPES.includes(str(at(f, 'schema', 'custom')) ?? ''),
    )
    .flatMap((f) => {
      const id = str(at(f, 'id'));
      const name = str(at(f, 'name'));
      return id && name && CUSTOM_FIELD.test(id) ? [{ id, name }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 200);
  return { ok: true, data: fields };
}

export async function getSettings(deps: AdminDeps): Promise<AdminResult<SettingsView>> {
  return { ok: true, data: view(await loadSettings(deps.store)) };
}

export async function updateSettings(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<SettingsView>> {
  if (isRecord(payload) && 'thresholds' in payload) {
    return fail('invalid-input', 'thresholds cannot be changed here');
  }
  const result = await saveSettings(
    {
      store: deps.store,
      clock: deps.clock,
      invalidProjects: async (keys) => {
        if (keys.length === 0) return [];
        const known = new Set((await serviceDeskProjects(deps.userRequest)).map((p) => p.key));
        return keys.filter((k) => !known.has(k));
      },
    },
    payload,
    deps.accountId ?? 'unknown',
  );
  if (!result.ok) return fail('invalid-input', result.errors.join('; '));
  return { ok: true, data: view(result.value) };
}

// ---------- Audit ----------

export async function getAudit(
  deps: AdminDeps,
  payload: unknown,
): Promise<AdminResult<{ items: AuditEvent[]; nextCursor?: string }>> {
  const cursor = isRecord(payload) ? payload.cursor : undefined;
  if (cursor !== undefined && (typeof cursor !== 'string' || !CURSOR.test(cursor))) {
    return fail('invalid-input', 'Invalid cursor');
  }
  const page = await listAuditEvents(deps.store, {
    limit: 25,
    ...(typeof cursor === 'string' ? { cursor } : {}),
  });
  return {
    ok: true,
    data: {
      items: page.items.map((i) => i.value),
      ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
    },
  };
}

// ---------- How detection works ----------

export interface DetectionInfo {
  engineVersion: string;
  rulesetVersion: string;
  rules: { ruleId: RuleId; tier: Tier; explanation: string; enabled: boolean; count30: number }[];
  capped: boolean;
}

export async function getDetectionInfo(deps: AdminDeps): Promise<AdminResult<DetectionInfo>> {
  const from = new Date(Date.parse(deps.clock()) - 30 * DAY_MS).toISOString();
  const { records, capped } = await recordsSince(deps, from);
  const counts = new Map<RuleId, number>();
  for (const r of records) for (const id of r.ruleIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    ok: true,
    data: {
      engineVersion: ENGINE_VERSION,
      rulesetVersion: RULESET_VERSION,
      rules: ALL_RULES.map((ruleId) => ({
        ruleId,
        tier: RULES[ruleId].tier,
        explanation: RULES[ruleId].explanation,
        enabled: deps.settings.enabledRules[ruleId],
        count30: counts.get(ruleId) ?? 0,
      })),
      capped,
    },
  };
}
