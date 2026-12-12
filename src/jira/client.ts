import type { APIResponse, RequestInit, Route } from '@forge/api';

// Thin layer over requestJira: JSON handling and result classification (SPEC §7.8).
// Bodies are never logged or put into error messages.

/** `api.asApp().requestJira` or `api.asUser().requestJira`, injected by the caller. */
export type JiraRequest = (path: Route, init?: RequestInit) => Promise<APIResponse>;

export type ResultKind = 'ok' | 'retry' | 'gone' | 'forbidden' | 'invalid' | 'fatal';

/** Seconds to wait before retry attempt n (SPEC §7.8), used when Jira sends no Retry-After. */
export const RETRY_SCHEDULE_S = [5, 15, 45, 120, 300] as const;

export function classifyStatus(status: number): ResultKind {
  if (status >= 200 && status < 300) return 'ok';
  if (status === 429 || status === 502 || status === 503 || status === 504) return 'retry';
  if (status === 404) return 'gone';
  if (status === 403) return 'forbidden';
  if (status === 400) return 'invalid';
  return 'fatal';
}

export class JiraError extends Error {
  constructor(
    readonly kind: Exclude<ResultKind, 'ok'>,
    readonly status: number,
    /** Seconds from the Retry-After header, when Jira sent one. */
    readonly retryAfterHeader?: number,
  ) {
    super(`Jira request failed: ${kind} (${status})`);
    this.name = 'JiraError';
  }
}

export const SECONDS = /^\d{1,6}$/;

function retryAfter(res: APIResponse): number | undefined {
  const raw = res.headers.get('Retry-After')?.trim();
  return raw && SECONDS.test(raw) ? Number(raw) : undefined;
}

/** Seconds to wait before retry `attempt` (0-based): the header if present, else the schedule. */
export function retryDelaySeconds(retryAfterHeader: number | undefined, attempt: number): number {
  if (retryAfterHeader !== undefined) return retryAfterHeader;
  const i = Math.min(Math.max(attempt, 0), RETRY_SCHEDULE_S.length - 1);
  return RETRY_SCHEDULE_S[i] ?? 300;
}

/** Classify any error thrown by Jira or KVS calls. KVS rate limiting is retried like a 429. */
export function classifyError(err: unknown): {
  kind: Exclude<ResultKind, 'ok'>;
  retryAfterHeader?: number;
} {
  if (err instanceof JiraError) {
    return err.retryAfterHeader === undefined
      ? { kind: err.kind }
      : { kind: err.kind, retryAfterHeader: err.retryAfterHeader };
  }
  if (typeof err === 'object' && err !== null) {
    const e = err as { code?: unknown; responseDetails?: { status?: unknown } };
    if (e.code === 'TOO_MANY_REQUESTS' || e.responseDetails?.status === 429)
      return { kind: 'retry' };
  }
  return { kind: 'fatal' };
}

async function send(request: JiraRequest, path: Route, init?: RequestInit): Promise<APIResponse> {
  let res: APIResponse;
  try {
    res = await request(path, init);
  } catch {
    throw new JiraError('retry', 0);
  }
  const kind = classifyStatus(res.status);
  if (kind !== 'ok') throw new JiraError(kind, res.status, retryAfter(res));
  return res;
}

/** Parsed JSON body, or null for empty bodies (e.g. 204). Throws JiraError on failure. */
export async function jiraJson(
  request: JiraRequest,
  path: Route,
  init?: RequestInit,
): Promise<unknown> {
  const res = await send(request, path, init);
  const text = await res.text();
  if (text.trim() === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new JiraError('fatal', res.status);
  }
}

/** Raw bytes, refusing anything larger than `maxBytes`. */
export async function jiraBytes(
  request: JiraRequest,
  path: Route,
  maxBytes: number,
): Promise<Uint8Array | 'too-large'> {
  const res = await send(request, path);
  const declared = Number(res.headers.get('Content-Length') ?? NaN);
  if (Number.isFinite(declared) && declared > maxBytes) return 'too-large';
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes.byteLength > maxBytes ? 'too-large' : bytes;
}

/** JSON request options. */
export function json(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export const GET: RequestInit = { headers: { Accept: 'application/json' } };

// ---- Narrowing helpers for untyped Jira JSON ----

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function at(v: unknown, ...path: (string | number)[]): unknown {
  let cur = v;
  for (const key of path) {
    if (typeof key === 'number' ? !Array.isArray(cur) : !isRecord(cur)) return undefined;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  return cur;
}

export function str(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

/** Undefined instead of a `gone` (404) error. */
export async function orGone<T>(p: Promise<T>): Promise<T | undefined> {
  try {
    return await p;
  } catch (err) {
    if (err instanceof JiraError && err.kind === 'gone') return undefined;
    throw err;
  }
}
