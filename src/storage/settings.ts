import {
  ALL_RULES,
  DEFAULT_ALLOWED_DOMAINS,
  DEFAULT_MARKER,
  DEFAULT_THRESHOLDS,
  type EngineSettings,
  type RuleId,
  type Thresholds,
} from '../engine/index';
import type { Clock } from '../lib/time';
import { NO_ISSUE, writeAuditEvent } from './audit';
import { keys } from './keys';
import type { Store } from './store';

/** SPEC §10. */
export interface Settings {
  version: 1;
  mode: 'clean' | 'flag-only';
  /** JSM project keys the app protects. */
  projects: string[];
  enabledRules: Record<RuleId, boolean>;
  /** Admin additions; the built-in list (engine DEFAULT_ALLOWED_DOMAINS) is always allowed. */
  allowedDomains: string[];
  markerText: string;
  scanAgentContent: boolean;
  customFieldIds: string[];
  retentionDays: number;
  thresholds: Thresholds;
  updatedAt?: string;
  updatedBy?: string;
}

export function defaultSettings(): Settings {
  return {
    version: 1,
    mode: 'clean',
    projects: [],
    enabledRules: Object.fromEntries(ALL_RULES.map((r) => [r, true])) as Record<RuleId, boolean>,
    allowedDomains: [],
    markerText: DEFAULT_MARKER,
    scanAgentContent: false,
    customFieldIds: [],
    retentionDays: 90,
    thresholds: { ...DEFAULT_THRESHOLDS },
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Stored settings with defaults filled in for anything missing (older or partial documents). */
export async function loadSettings(store: Store): Promise<Settings> {
  const stored = await store.get<Partial<Settings>>(keys.settings());
  const base = defaultSettings();
  if (!isRecord(stored)) return base;
  return {
    ...base,
    ...stored,
    version: 1,
    enabledRules: { ...base.enabledRules, ...(stored.enabledRules ?? {}) },
    thresholds: { ...base.thresholds, ...(stored.thresholds ?? {}) },
  };
}

// ---- Validation (server-side, SPEC §10 and §9.2) ----

export const DOMAIN = /^(?=.{1,253}$)([a-z0-9-]{1,63}\.){1,127}[a-z]{2,63}$/;
export const CUSTOM_FIELD = /^customfield_\d{5,20}$/;
export const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,19}$/;
export const MARKER_FORBIDDEN = /[\n\r<>{}]/;
export const WILDCARD_PREFIX = /^\*\./;
const LIMITS = { domains: 100, projects: 50, customFields: 20 } as const;

/** Lower-case and strip a leading `*.`; null when the result is not a valid domain. */
export function normalizeDomain(raw: string): string | null {
  const d = raw.trim().toLowerCase().replace(WILDCARD_PREFIX, '');
  return DOMAIN.test(d) ? d : null;
}

export type Validation = { ok: true; value: Settings } | { ok: false; errors: string[] };

function stringList(v: unknown): string[] | null {
  return Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : null;
}

/** Validate an admin's settings payload on top of the current settings. */
export function validateSettings(input: unknown, current: Settings): Validation {
  if (!isRecord(input)) return { ok: false, errors: ['settings must be an object'] };
  const errors: string[] = [];
  const next: Settings = { ...current, enabledRules: { ...current.enabledRules } };

  if (input.mode !== undefined) {
    if (input.mode === 'clean' || input.mode === 'flag-only') next.mode = input.mode;
    else errors.push('mode must be "clean" or "flag-only"');
  }
  if (input.projects !== undefined) {
    const list = stringList(input.projects);
    if (!list || list.length > LIMITS.projects)
      errors.push(`projects: up to ${LIMITS.projects} keys`);
    else if (!list.every((k) => PROJECT_KEY.test(k))) errors.push('projects: invalid project key');
    else next.projects = [...new Set(list)];
  }
  if (input.allowedDomains !== undefined) {
    const list = stringList(input.allowedDomains);
    if (!list || list.length > LIMITS.domains) {
      errors.push(`allowedDomains: up to ${LIMITS.domains} domains`);
    } else {
      const normalized = list.map(normalizeDomain);
      const bad = normalized.filter((d) => d === null).length;
      if (bad > 0) errors.push(`allowedDomains: ${bad} invalid domain(s)`);
      else next.allowedDomains = [...new Set(normalized as string[])];
    }
  }
  if (input.customFieldIds !== undefined) {
    const list = stringList(input.customFieldIds);
    if (!list || list.length > LIMITS.customFields || !list.every((f) => CUSTOM_FIELD.test(f))) {
      errors.push(`customFieldIds: up to ${LIMITS.customFields} ids like customfield_10050`);
    } else {
      next.customFieldIds = [...new Set(list)];
    }
  }
  if (input.markerText !== undefined) {
    const m = input.markerText;
    if (typeof m !== 'string' || m.length < 1 || m.length > 120 || MARKER_FORBIDDEN.test(m)) {
      errors.push('markerText: 1–120 characters, no line breaks, < > { }');
    } else {
      next.markerText = m;
    }
  }
  if (input.retentionDays !== undefined) {
    const d = input.retentionDays;
    if (typeof d !== 'number' || !Number.isInteger(d) || d < 7 || d > 365) {
      errors.push('retentionDays: whole number from 7 to 365');
    } else {
      next.retentionDays = d;
    }
  }
  if (input.scanAgentContent !== undefined) {
    if (typeof input.scanAgentContent === 'boolean') next.scanAgentContent = input.scanAgentContent;
    else errors.push('scanAgentContent must be true or false');
  }
  if (input.enabledRules !== undefined) {
    const rules = input.enabledRules;
    if (!isRecord(rules)) {
      errors.push('enabledRules must be an object');
    } else {
      for (const [id, on] of Object.entries(rules)) {
        if (!(ALL_RULES as readonly string[]).includes(id) || typeof on !== 'boolean') {
          errors.push(`enabledRules: invalid entry ${id}`);
        } else {
          next.enabledRules[id as RuleId] = on;
        }
      }
    }
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, value: next };
}

/** Changed keys for the audit log; list values are reported as counts, never contents. */
export function settingsDiff(before: Settings, after: Settings): Record<string, unknown> {
  const diff: Record<string, unknown> = {};
  const fields = [
    'mode',
    'projects',
    'allowedDomains',
    'customFieldIds',
    'markerText',
    'retentionDays',
    'scanAgentContent',
    'enabledRules',
  ] as const;
  for (const f of fields) {
    const a = before[f];
    const b = after[f];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (Array.isArray(a) && Array.isArray(b)) diff[f] = { count: [a.length, b.length] };
    else if (f === 'markerText') diff[f] = 'changed';
    else diff[f] = [a, b];
  }
  return diff;
}

export interface SaveDeps {
  store: Store;
  clock: Clock;
  /** Returns the keys that are not existing JSM (service_desk) projects. */
  invalidProjects: (projectKeys: string[]) => Promise<string[]>;
}

/** Validate, check projects in Jira, save, and record a `settings-change` audit event. */
export async function saveSettings(
  deps: SaveDeps,
  input: unknown,
  actorAccountId: string,
): Promise<Validation> {
  const current = await loadSettings(deps.store);
  const result = validateSettings(input, current);
  if (!result.ok) return result;
  const invalid = await deps.invalidProjects(result.value.projects);
  if (invalid.length > 0) {
    return { ok: false, errors: [`projects: not a service project: ${invalid.join(', ')}`] };
  }
  const now = deps.clock();
  const saved: Settings = { ...result.value, updatedAt: now, updatedBy: actorAccountId };
  await deps.store.set(keys.settings(), saved);
  await writeAuditEvent(deps.store, {
    type: 'settings-change',
    actorAccountId,
    issueId: NO_ISSUE,
    details: settingsDiff(current, saved),
    createdAt: now,
  });
  return { ok: true, value: saved };
}

/** Engine view of the settings: built-in allowed domains plus the admin's additions. */
export function toEngineSettings(s: Settings): EngineSettings {
  return {
    enabledRules: { ...s.enabledRules },
    allowedDomains: [...new Set([...DEFAULT_ALLOWED_DOMAINS, ...s.allowedDomains])],
    thresholds: { ...s.thresholds },
  };
}
