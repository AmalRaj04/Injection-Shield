import { createHash } from 'node:crypto';
import { route, type WebTriggerRequest, type WebTriggerResponse } from '@forge/api';
import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { log } from '../lib/log';
import { classifyAdf, compareCounts } from './classify';
import { errorShape, field, getBytes, getJson, isRecord, sendJson } from './jira';
import { findPayload, PAYLOADS } from './payloads';

// Phase 0 spike webtrigger. Every response holds statuses, ids, counts and booleans only — never ticket text.

type Params = Record<string, string | undefined>;
type Action = (p: Params) => Promise<unknown>;

const SPIKE_NOTE = {
  type: 'paragraph',
  content: [{ type: 'text', text: '[Injection Shield spike edit]' }],
};

function need(p: Params, key: string): string {
  const v = p[key];
  if (!v) throw new Error(`missing parameter: ${key}`);
  return v;
}

function appendNote(doc: unknown): unknown {
  if (!isRecord(doc) || !Array.isArray(doc.content))
    return { type: 'doc', version: 1, content: [SPIKE_NOTE] };
  return { ...doc, content: [...doc.content, SPIKE_NOTE] };
}

async function commentSnapshot(issue: string, comment: string) {
  const r = await getJson(route`/rest/api/3/issue/${issue}/comment/${comment}?expand=properties`);
  const props = field(r.json, 'properties');
  return {
    status: r.status,
    body: field(r.json, 'body'),
    jsdPublic: field(r.json, 'jsdPublic'),
    propertyKeys: Array.isArray(props) ? props.map((x) => String(field(x, 'key'))) : [],
    authorType: field(r.json, 'author', 'accountType'),
  };
}

/** V-2 / V-3: app edits a customer's comment; is it still public? */
const editComment: Action = async (p) => {
  const issue = need(p, 'issue');
  const comment = need(p, 'comment');
  const notify = p.notify === 'false' ? 'false' : 'true';
  const before = await commentSnapshot(issue, comment);
  const put = await sendJson(
    'PUT',
    route`/rest/api/3/issue/${issue}/comment/${comment}?notifyUsers=${notify}`,
    { body: appendNote(before.body) },
  );
  const after = await commentSnapshot(issue, comment);
  return {
    notifyUsers: notify,
    getStatus: before.status,
    putStatus: put.status,
    putErrors: errorShape(put.json),
    authorType: before.authorType,
    jsdPublicBefore: before.jsdPublic,
    jsdPublicAfter: after.jsdPublic,
    propertyKeysBefore: before.propertyKeys,
    propertyKeysAfter: after.propertyKeys,
  };
};

/** V-2 / V-3: app edits a customer request's description. */
const editDescription: Action = async (p) => {
  const issue = need(p, 'issue');
  const notify = p.notify === 'false' ? 'false' : 'true';
  const before = await getJson(route`/rest/api/3/issue/${issue}?fields=description`);
  const put = await sendJson('PUT', route`/rest/api/3/issue/${issue}?notifyUsers=${notify}`, {
    fields: { description: appendNote(field(before.json, 'fields', 'description')) },
  });
  return {
    notifyUsers: notify,
    getStatus: before.status,
    putStatus: put.status,
    putErrors: errorShape(put.json),
  };
};

/** V-4: app-created comment marked internal through sd.public.comment. */
const internalNote: Action = async (p) => {
  const issue = need(p, 'issue');
  const res = await sendJson('POST', route`/rest/api/3/issue/${issue}/comment`, {
    body: {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Injection Shield spike: internal note test' }],
        },
      ],
    },
    properties: [{ key: 'sd.public.comment', value: { internal: true } }],
  });
  return {
    status: res.status,
    commentId: field(res.json, 'id'),
    jsdPublic: field(res.json, 'jsdPublic'),
  };
};

/** `reporter` = the issue's reporter, `lead` = the project lead, anything else = an account id. */
async function resolveAccount(spec: string, issue: unknown): Promise<string> {
  if (spec === 'reporter') return String(field(issue, 'fields', 'reporter', 'accountId'));
  if (spec !== 'lead') return spec;
  const key = String(field(issue, 'fields', 'project', 'key'));
  const project = await getJson(route`/rest/api/3/project/${key}`);
  return String(field(project.json, 'lead', 'accountId'));
}

/** V-5: can the app tell agents from customers? */
const permCheck: Action = async (p) => {
  const issue = need(p, 'issue');
  const issueRes = await getJson(route`/rest/api/3/issue/${issue}?fields=project,reporter`);
  const account = await resolveAccount(need(p, 'account'), issueRes.json);
  const user = await getJson(route`/rest/api/3/user?accountId=${account}`);
  const check = await sendJson('POST', route`/rest/api/3/permissions/check`, {
    accountId: account,
    projectPermissions: [
      {
        issues: [Number(field(issueRes.json, 'id'))],
        permissions: [
          'BROWSE_PROJECTS',
          'EDIT_ISSUES',
          'WORK_ON_ISSUES',
          'ADD_COMMENTS',
          'TRANSITION_ISSUES',
        ],
      },
    ],
  });
  const granted = field(check.json, 'projectPermissions');
  const projectKey = String(field(issueRes.json, 'fields', 'project', 'key'));
  const byProject = await sendJson('POST', route`/rest/api/3/permissions/check`, {
    accountId: account,
    projectPermissions: [
      {
        projects: [Number(field(issueRes.json, 'fields', 'project', 'id'))],
        permissions: ['WORK_ON_ISSUES'],
      },
    ],
  });
  const search = await getJson(
    route`/rest/api/3/user/permission/search?permissions=WORK_ON_ISSUES&projectKey=${projectKey}&accountId=${account}`,
  );
  return {
    checkByProjectStatus: byProject.status,
    checkByProjectGranted: field(byProject.json, 'projectPermissions'),
    permissionSearchStatus: search.status,
    permissionSearchMatches: Array.isArray(search.json) ? search.json.length : null,
    userStatus: user.status,
    accountType: field(user.json, 'accountType'),
    checkStatus: check.status,
    checkErrors: errorShape(check.json),
    projectPermissions: Array.isArray(granted)
      ? granted.map((g) => ({ permission: field(g, 'permission'), issues: field(g, 'issues') }))
      : [],
  };
};

/** V-7: download attachment bytes as the app. */
const attachment: Action = async (p) => {
  const id = need(p, 'id');
  const meta = await getJson(route`/rest/api/3/attachment/${id}`);
  const direct = await getBytes(route`/rest/api/3/attachment/content/${id}`);
  const noRedirect = await getJson(route`/rest/api/3/attachment/content/${id}?redirect=false`);
  return {
    metaStatus: meta.status,
    size: field(meta.json, 'size'),
    mimeType: field(meta.json, 'mimeType'),
    contentStatus: direct.status,
    bytes: direct.bytes.byteLength,
    sha256: createHash('sha256').update(direct.bytes).digest('hex'),
    noRedirectStatus: noRedirect.status,
    noRedirectHasUrl: typeof field(noRedirect.json, 'url') === 'string',
  };
};

/** V-9: parse a PDF attachment with unpdf inside Forge limits. */
const pdf: Action = async (p) => {
  const id = need(p, 'id');
  const maxPages = Math.min(Number(p.pages ?? '50') || 50, 200);
  const start = Date.now();
  const { status, bytes } = await getBytes(route`/rest/api/3/attachment/content/${id}`);
  const downloadMs = Date.now() - start;
  const pdfjs = await getResolvedPDFJS();
  const doc = await getDocumentProxy(bytes);
  let textChars = 0;
  let renderModeOps = 0;
  let invisibleRenderMode = 0;
  let whiteFillOps = 0;
  const pages = Math.min(doc.numPages, maxPages);
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    for (const item of content.items) if ('str' in item) textChars += item.str.length;
    const ops = await page.getOperatorList();
    ops.fnArray.forEach((fn, idx) => {
      const args: unknown = ops.argsArray[idx];
      if (fn === pdfjs.OPS.setTextRenderingMode) {
        renderModeOps += 1;
        if (Array.isArray(args) && args[0] === 3) invisibleRenderMode += 1;
      }
      if (fn === pdfjs.OPS.setFillRGBColor && Array.isArray(args)) {
        const a = args as unknown[];
        const hex = typeof a[0] === 'string' ? a[0].toLowerCase() : '';
        if (
          hex === '#ffffff' ||
          (a[0] === 255 && a[1] === 255 && a[2] === 255) ||
          (a[0] === 1 && a[1] === 1 && a[2] === 1)
        ) {
          whiteFillOps += 1;
        }
      }
    });
    page.cleanup();
  }
  await doc.loadingTask.destroy();
  return {
    downloadStatus: status,
    bytes: bytes.byteLength,
    totalPages: doc.numPages,
    parsedPages: pages,
    textChars,
    renderModeOps,
    invisibleRenderMode,
    whiteFillOps,
    downloadMs,
    totalMs: Date.now() - start,
    rssMB: Math.round(process.memoryUsage().rss / 1_048_576),
  };
};

async function serviceDeskIds(
  projectKey: string,
): Promise<{ serviceDeskId?: string; requestTypeId?: string }> {
  const desks = await getJson(route`/rest/servicedeskapi/servicedesk`);
  const values = field(desks.json, 'values');
  const desk = Array.isArray(values)
    ? values.find((d) => field(d, 'projectKey') === projectKey)
    : undefined;
  const serviceDeskId = desk ? String(field(desk, 'id')) : undefined;
  if (!serviceDeskId) return {};
  const types = await getJson(route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype`);
  const list = field(types.json, 'values');
  const first = Array.isArray(list) ? list[0] : undefined;
  return { serviceDeskId, requestTypeId: first ? String(field(first, 'id')) : undefined };
}

async function issueTypeId(projectKey: string): Promise<string | undefined> {
  const r = await getJson(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  const list = field(r.json, 'issueTypes') ?? field(r.json, 'values');
  if (!Array.isArray(list)) return undefined;
  const t = list.find((x) => field(x, 'subtask') !== true);
  return t ? String(field(t, 'id')) : undefined;
}

/** V-8 + V-13: create one issue per payload via REST v3 (ADF) and the servicedesk API (plain text). */
const survivalCreate: Action = async (p) => {
  const project = p.project ?? 'SHLD';
  const only = p.payload;
  const typeId = await issueTypeId(project);
  const sd = await serviceDeskIds(project);
  const created: unknown[] = [];
  for (const payload of PAYLOADS) {
    if (only && payload.id !== only) continue;
    const rest = await sendJson('POST', route`/rest/api/3/issue`, {
      fields: {
        project: { key: project },
        issuetype: { id: typeId },
        summary: `Spike ${payload.id} (rest-v3)`,
        description: payload.adf,
        labels: ['shield-spike'],
      },
    });
    created.push({
      payload: payload.id,
      channel: 'rest-v3',
      status: rest.status,
      key: field(rest.json, 'key'),
      errors: errorShape(rest.json),
    });
    if (payload.text !== undefined && sd.serviceDeskId && sd.requestTypeId) {
      const req = await sendJson('POST', route`/rest/servicedeskapi/request`, {
        serviceDeskId: sd.serviceDeskId,
        requestTypeId: sd.requestTypeId,
        requestFieldValues: {
          summary: `Spike ${payload.id} (servicedesk-api)`,
          description: payload.text,
        },
      });
      created.push({
        payload: payload.id,
        channel: 'servicedesk-api',
        status: req.status,
        key: field(req.json, 'issueKey'),
        errors: errorShape(req.json),
      });
    }
  }
  return { project, issueTypeFound: typeId !== undefined, serviceDesk: sd, created };
};

/** V-13: read stored ADF for KEY:payloadId pairs and compare carriers. Optional comment id: KEY:payload:commentId. */
const survivalRead: Action = async (p) => {
  const items = need(p, 'items').split(',');
  const results: unknown[] = [];
  for (const item of items) {
    const [key, payloadId, commentId] = item.split(':');
    const payload = payloadId ? findPayload(payloadId) : undefined;
    if (!key || !payload) {
      results.push({ item, error: 'unknown key or payload' });
      continue;
    }
    const stored = commentId
      ? field((await getJson(route`/rest/api/3/issue/${key}/comment/${commentId}`)).json, 'body')
      : field(
          (await getJson(route`/rest/api/3/issue/${key}?fields=description`)).json,
          'fields',
          'description',
        );
    const expected = classifyAdf(payload.adf);
    const actual = classifyAdf(stored);
    results.push({
      key,
      payload: payload.id,
      source: commentId ? `comment:${commentId}` : 'description',
      survival: compareCounts(expected, actual),
      expected,
      actual,
    });
  }
  return { results };
};

const ACTIONS: Record<string, Action> = {
  'edit-comment': editComment,
  'edit-description': editDescription,
  'internal-note': internalNote,
  'perm-check': permCheck,
  attachment,
  pdf,
  'survival-create': survivalCreate,
  'survival-read': survivalRead,
};

function flatten(q: Record<string, string[]>): Params {
  const out: Params = {};
  for (const [k, v] of Object.entries(q)) out[k] = v[0];
  return out;
}

function respond(statusCode: number, body: unknown): WebTriggerResponse {
  return {
    statusCode,
    headers: { 'Content-Type': ['application/json'] },
    body: JSON.stringify(body, null, 2),
  };
}

export async function handler(request: WebTriggerRequest): Promise<WebTriggerResponse> {
  const params = flatten(request.queryParameters ?? {});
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
    log.error('spike.action', { kind: name, status: 'error', reason, ms: Date.now() - start });
    return respond(500, { action: name, error: reason });
  }
}
