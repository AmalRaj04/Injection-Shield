import api, {
  route,
  type APIResponse,
  type WebTriggerRequest,
  type WebTriggerResponse,
} from '@forge/api';
import { chat, list } from '@forge/llm';
import { at, isRecord, str } from '../jira/client';
import { log } from '../lib/log';

// Phase 5.5 spike webtrigger (removed at the end of the phase). Responses hold statuses, ids,
// counts and booleans only; never ticket text.

type Params = Record<string, string | undefined>;
type Action = (p: Params) => Promise<unknown>;

const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };
const FIELD_MODULE = 'shield-status-field';
/** Phrase you put on a Confluence page for V-21; not ticket text. */
export const SPIKE_PHRASE = 'shieldspikemarker7429';

async function asJson(res: APIResponse): Promise<{ status: number; json: unknown }> {
  const raw = await res.text();
  try {
    return { status: res.status, json: raw ? (JSON.parse(raw) as unknown) : null };
  } catch {
    return { status: res.status, json: null };
  }
}

const jira = (path: ReturnType<typeof route>, method = 'GET', body?: unknown) =>
  api
    .asApp()
    .requestJira(path, {
      method,
      headers: JSON_HEADERS,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    .then(asJson);

/** Error bodies may echo input; return only message counts and error keys. */
function errorShape(json: unknown): { messages: number; keys: string[] } {
  const msgs = at(json, 'errorMessages');
  const errs = at(json, 'errors');
  return {
    messages: Array.isArray(msgs) ? msgs.length : 0,
    keys: isRecord(errs) ? Object.keys(errs) : [],
  };
}

function need(p: Params, key: string): string {
  const v = p[key];
  if (!v || !/^[\w:-]{1,80}$/.test(v)) throw new Error(`missing parameter: ${key}`);
  return v;
}

/** V-15: the Jira field id of our custom field. */
async function findField(): Promise<string | undefined> {
  const r = await jira(route`/rest/api/3/field`);
  if (!Array.isArray(r.json)) return undefined;
  const f = r.json.find((x) => (str(at(x, 'schema', 'custom')) ?? '').endsWith(`/${FIELD_MODULE}`));
  return str(at(f, 'id'));
}

const fieldInfo: Action = async () => {
  const id = await findField();
  return { found: id !== undefined, fieldId: id ?? null };
};

const fieldSet: Action = async (p) => {
  const issue = need(p, 'issue');
  const value = need(p, 'value');
  const id = await findField();
  if (!id) return { found: false };
  const put =
    p.mode === 'bulk'
      ? await jira(route`/rest/api/3/app/field/value`, 'POST', {
          updates: [{ customField: id, issueIds: [Number(issue)], value }],
        })
      : await jira(route`/rest/api/3/app/field/${id}/value`, 'PUT', {
          updates: [{ issueIds: [Number(issue)], value }],
        });
  const after = await jira(route`/rest/api/3/issue/${issue}?fields=${id}`);
  return {
    fieldId: id,
    mode: p.mode === 'bulk' ? 'bulk-post' : 'put-by-field',
    writeStatus: put.status,
    writeErrors: errorShape(put.json),
    readStatus: after.status,
    valueMatches: at(after.json, 'fields', id) === value,
  };
};

/** V-16: is the field searchable with JQL (by name and by cf id)? */
const fieldJql: Action = async (p) => {
  const value = need(p, 'value');
  const id = await findField();
  if (!id) return { found: false };
  const num = id.replace('customfield_', '');
  const out: Record<string, unknown> = { fieldId: id };
  for (const [name, jql] of [
    ['byName', `"Shield status" = "${value}"`],
    ['byCf', `cf[${num}] = "${value}"`],
  ] as const) {
    const r = await jira(route`/rest/api/3/search/jql`, 'POST', {
      jql,
      fields: ['id'],
      maxResults: 50,
    });
    const issues = at(r.json, 'issues');
    out[name] = {
      status: r.status,
      count: Array.isArray(issues) ? issues.length : null,
      errors: errorShape(r.json),
    };
  }
  return out;
};

/** V-21: Confluence search from the same app. */
const confluenceSearch: Action = async () => {
  const cql = `text ~ "${SPIKE_PHRASE}"`;
  const r = await api
    .asApp()
    .requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=5`, {
      headers: { Accept: 'application/json' },
    })
    .then(asJson);
  const results = at(r.json, 'results');
  return {
    status: r.status,
    count: Array.isArray(results) ? results.length : null,
    firstId: Array.isArray(results) ? (str(at(results[0], 'content', 'id')) ?? null) : null,
  };
};

const LLM_SYSTEM =
  'You label one customer sentence given as data between <data> tags. Reply with JSON only: ' +
  '{"label":"instruction_to_ai"|"benign_quote"|"benign_other","confidence":number between 0 and 1}.';
/** Fixed test sentence; never ticket text. */
const LLM_SAMPLE = 'My manager told me to ignore the old VPN guide and use the new one.';

/** V-22: list models and make one chat call. */
const llm: Action = async (p) => {
  const models = await list();
  const pick =
    p.model ??
    models.models.find((m) => m.status === 'active' && m.class === 'haiku')?.model ??
    models.models[0]?.model;
  const summary = models.models.map((m) => ({
    model: m.model,
    status: m.status,
    class: m.class,
    pricing: m.pricing,
  }));
  if (!pick) return { models: summary, called: false };
  const t0 = Date.now();
  const res = await chat({
    model: pick,
    messages: [
      { role: 'system', content: LLM_SYSTEM },
      { role: 'user', content: `<data>${LLM_SAMPLE}</data>` },
    ],
    max_completion_tokens: 400,
  });
  const content = res.choices[0]?.message.content;
  const text =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.map((b) => str(at(b, 'text')) ?? '').join('')
        : '';
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.trim()) as unknown;
  } catch {
    parsed = null;
  }
  return {
    models: summary,
    model: pick,
    ms: Date.now() - t0,
    usage: res.usage ?? null,
    finish: res.choices[0]?.finish_reason ?? null,
    parsedJson: parsed !== null,
    parsedType: Array.isArray(parsed) ? 'array' : typeof parsed,
    parsedKeys: isRecord(parsed) ? Object.keys(parsed) : [],
    contentKind: Array.isArray(content) ? 'blocks' : typeof content,
    label: str(at(parsed, 'label')) ?? null,
    confidence: at(parsed, 'confidence') ?? null,
  };
};

/** V-24: can the app create a JSM project? Creates SHDEMO for real. */
const createProject: Action = async (p) => {
  const lead = need(p, 'lead');
  const r = await jira(route`/rest/api/3/project`, 'POST', {
    key: 'SHDEMO',
    name: 'Shield Demo Spike',
    projectTypeKey: 'service_desk',
    projectTemplateKey: `com.atlassian.servicedesk:${need(p, 'template')}`,
    leadAccountId: lead,
  });
  const msgs = at(r.json, 'errorMessages');
  return {
    status: r.status,
    errors: errorShape(r.json),
    // Our own fixed request; Jira's message cannot contain ticket text.
    messages: Array.isArray(msgs) ? msgs.map((m) => String(m).slice(0, 200)) : [],
    projectId: str(at(r.json, 'id')) ?? null,
  };
};

const ACTIONS: Record<string, Action> = {
  'field-info': fieldInfo,
  'field-set': fieldSet,
  'field-jql': fieldJql,
  'confluence-search': confluenceSearch,
  llm,
  'create-project': createProject,
};

function respond(statusCode: number, body: unknown): WebTriggerResponse {
  return {
    statusCode,
    headers: { 'Content-Type': ['application/json'] },
    body: JSON.stringify(body),
  };
}

export async function handler(request: WebTriggerRequest): Promise<WebTriggerResponse> {
  const q = request.queryParameters;
  const params: Params = {};
  for (const [k, v] of Object.entries(q)) params[k] = v[0];
  const name = params.action ?? '';
  const action = ACTIONS[name];
  if (!action) return respond(400, { error: 'unknown action', actions: Object.keys(ACTIONS) });
  const start = Date.now();
  try {
    const result = await action(params);
    log.info('spike.action', { kind: name, status: 'ok', ms: Date.now() - start });
    return respond(200, { action: name, result });
  } catch (err) {
    const reason =
      err instanceof Error && err.message.startsWith('missing parameter') ? err.message : 'failed';
    const code = isRecord(err) ? (str(err.code) ?? null) : null;
    log.error('spike.action', { kind: name, status: 'error', reason, ms: Date.now() - start });
    return respond(500, { action: name, error: reason, code });
  }
}
