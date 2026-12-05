import api, { route, type APIResponse } from '@forge/api';

export interface JsonResult {
  status: number;
  json: unknown;
}

const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };

function parseJson(raw: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

async function asJson(res: APIResponse): Promise<JsonResult> {
  const raw = await res.text();
  return { status: res.status, json: parseJson(raw) };
}

export async function getJson(path: ReturnType<typeof route>): Promise<JsonResult> {
  return asJson(await api.asApp().requestJira(path, { headers: { Accept: 'application/json' } }));
}

export async function sendJson(
  method: 'POST' | 'PUT',
  path: ReturnType<typeof route>,
  body: unknown,
): Promise<JsonResult> {
  return asJson(
    await api
      .asApp()
      .requestJira(path, { method, headers: JSON_HEADERS, body: JSON.stringify(body) }),
  );
}

export async function getBytes(
  path: ReturnType<typeof route>,
): Promise<{ status: number; bytes: Uint8Array }> {
  const res = await api.asApp().requestJira(path, { headers: { Accept: '*/*' } });
  return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()) };
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function field(v: unknown, ...path: string[]): unknown {
  let cur = v;
  for (const key of path) {
    if (!isRecord(cur)) return undefined;
    cur = cur[key];
  }
  return cur;
}

/** Error messages from Jira may echo input; return only their count. */
export function errorShape(json: unknown): { errorCount: number; errorFields: string[] } {
  const messages = field(json, 'errorMessages');
  const errors = field(json, 'errors');
  return {
    errorCount:
      (Array.isArray(messages) ? messages.length : 0) +
      (isRecord(errors) ? Object.keys(errors).length : 0),
    errorFields: isRecord(errors) ? Object.keys(errors) : [],
  };
}
