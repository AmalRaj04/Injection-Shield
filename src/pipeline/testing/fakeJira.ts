import type { APIResponse, RequestInit, Route } from '@forge/api';
import type { JiraRequest } from '../../jira/client';

// In-memory Jira for pipeline tests: serves the endpoints the pipeline calls. Test-only.

export interface FakeComment {
  id: string;
  body: unknown;
  authorAccountId: string;
  authorName: string;
  jsdPublic: boolean;
}

export interface FakeIssue {
  id: string;
  key: string;
  projectId: string;
  projectKey: string;
  summary: string;
  description: unknown;
  labels: string[];
  reporter?: string;
  reporterName?: string;
  status?: string;
  created?: string;
  comments: Map<string, FakeComment>;
  properties: Map<string, unknown>;
  /** Custom field values by field id. */
  custom?: Record<string, unknown>;
}

export interface FakeAttachment {
  id: string;
  issueId: string;
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
  author?: string;
}

interface Failure {
  method: string;
  pathPrefix: string;
  status: number;
  times: number;
}

const json = (body: unknown, status = 200): APIResponse =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const empty = (status = 204): APIResponse => new Response(null, { status });

export class FakeJira {
  readonly issues = new Map<string, FakeIssue>();
  /** accountId → account type and the projects where the account is an agent. */
  readonly users = new Map<string, { accountType: string; agentIn: string[] }>();
  readonly calls: { method: string; path: string; body?: unknown }[] = [];
  private failures: Failure[] = [];
  private nextComment = 20000;
  /** Our Shield status field's id; unset means the field module is not installed. */
  shieldFieldId: string | undefined = 'customfield_10058';
  /** issueId → Shield status value written through the app field API. */
  readonly fieldValues = new Map<string, unknown>();
  /** Issue links created through `POST /issueLink`: [inwardKey, outwardKey, type]. */
  readonly links: [string, string, string][] = [];
  readonly attachments = new Map<string, FakeAttachment>();
  /** Custom field id → display name (for `expand=names` and `GET /field`). */
  readonly fieldNames = new Map<string, string>();
  /** issueId → remote link URLs. */
  readonly remoteLinks = new Map<string, string[]>();
  /** JQL queries received by `POST /search/jql`. */
  readonly jqlQueries: string[] = [];
  private nextIssue = 30000;
  /** Runs after each successful GET of an issue or comment (to simulate concurrent edits). */
  onRead: ((issue: FakeIssue) => void) | undefined;

  addIssue(issue: Partial<FakeIssue> & { id: string; key: string }): FakeIssue {
    const full: FakeIssue = {
      projectId: '10000',
      projectKey: 'SHLD',
      summary: '',
      description: null,
      labels: [],
      comments: new Map(),
      properties: new Map(),
      ...issue,
    };
    this.issues.set(full.id, full);
    return full;
  }

  addComment(issueId: string, c: Omit<FakeComment, 'jsdPublic'> & { jsdPublic?: boolean }): void {
    this.issues.get(issueId)?.comments.set(c.id, { jsdPublic: true, ...c });
  }

  addAttachment(a: FakeAttachment): void {
    this.attachments.set(a.id, a);
  }

  /** The next `times` calls whose method and path prefix match fail with `status`. */
  fail(method: string, pathPrefix: string, status: number, times = 1): void {
    this.failures.push({ method, pathPrefix, status, times });
  }

  writes(): { method: string; path: string; body?: unknown }[] {
    return this.calls.filter((c) => c.method !== 'GET');
  }

  readonly request: JiraRequest = async (route: Route, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const url = new URL(`https://jira.test${route.value}`);
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    this.calls.push(
      body === undefined ? { method, path: route.value } : { method, path: route.value, body },
    );
    const failure = this.failures.find(
      (f) => f.method === method && route.value.startsWith(f.pathPrefix) && f.times > 0,
    );
    if (failure) {
      failure.times--;
      return empty(failure.status);
    }
    return this.route(method, url, body);
  };

  private route(method: string, url: URL, body: unknown): APIResponse {
    const parts = url.pathname.split('/').filter(Boolean).slice(3);
    const q = url.searchParams;
    if (parts[0] === 'field' && method === 'GET') {
      return json([
        { id: 'summary', schema: { system: 'summary' } },
        ...(this.shieldFieldId
          ? [
              {
                id: this.shieldFieldId,
                schema: {
                  custom: 'ari:cloud:ecosystem::extension/app/env/static/shield-status-field',
                },
              },
            ]
          : []),
        ...[...this.fieldNames].map(([id, name]) => ({
          id,
          name,
          custom: true,
          schema: {
            type: 'string',
            custom: 'com.atlassian.jira.plugin.system.customfieldtypes:textarea',
          },
        })),
      ]);
    }
    if (parts[0] === 'app' && parts[1] === 'field' && method === 'PUT') {
      if (parts[2] !== this.shieldFieldId) return empty(404);
      const updates =
        (body as { updates?: { issueIds: number[]; value: unknown }[] }).updates ?? [];
      for (const u of updates)
        for (const id of u.issueIds) this.fieldValues.set(String(id), u.value);
      return empty(204);
    }
    if (parts[0] === 'user' && parts[1] === 'permission') {
      const user = this.users.get(q.get('accountId') ?? '');
      return json(
        user?.agentIn.includes(q.get('projectKey') ?? '')
          ? [{ accountId: q.get('accountId') }]
          : [],
      );
    }
    if (parts[0] === 'user') {
      const user = this.users.get(q.get('accountId') ?? '');
      return user ? json({ accountType: user.accountType }) : empty(404);
    }
    if (parts[0] === 'project') {
      const issue = [...this.issues.values()].find((i) => i.projectKey === parts[1]);
      return issue
        ? json({
            id: issue.projectId,
            key: issue.projectKey,
            projectTypeKey: 'service_desk',
            issueTypes: [{ id: '10001' }],
          })
        : empty(404);
    }
    if (parts[0] === 'search' && parts[1] === 'jql' && method === 'POST') {
      const b = body as { jql?: unknown; maxResults?: unknown; nextPageToken?: unknown };
      const jql = String(b.jql ?? '');
      const project = /^project = "([A-Z0-9_]{1,20})"/.exec(jql)?.[1];
      if (!project) return json({ issues: this.search(jql) });
      this.jqlQueries.push(jql);
      // Project search for backfill: issues with comment ids and attachment ids, paged.
      const all = [...this.issues.values()].filter((i) => i.projectKey === project);
      const start = Number(b.nextPageToken ?? 0);
      const size = Number(b.maxResults ?? 50);
      const page = all.slice(start, start + size).map((i) => ({
        id: i.id,
        key: i.key,
        fields: {
          comment: { comments: [...i.comments.values()].map((c) => ({ id: c.id })) },
          attachment: [...this.attachments.values()]
            .filter((a) => a.issueId === i.id)
            .map((a) => ({ id: a.id })),
        },
      }));
      const next = start + size < all.length ? { nextPageToken: String(start + size) } : {};
      return json({ issues: page, ...next });
    }
    if (parts[0] === 'issueLink' && method === 'POST') {
      const b = body as {
        type: { name: string };
        inwardIssue: { key: string };
        outwardIssue: { key: string };
      };
      this.links.push([b.inwardIssue.key, b.outwardIssue.key, b.type.name]);
      return empty(201);
    }
    if (parts[0] === 'issue' && parts[1] === undefined && method === 'POST') {
      const f = (body as { fields: Record<string, unknown> }).fields;
      const project = [...this.issues.values()].find(
        (i) => i.projectId === (f.project as { id: string }).id,
      );
      const id = String(this.nextIssue++);
      const key = `${project?.projectKey ?? 'SHLD'}-${id}`;
      this.addIssue({
        id,
        key,
        projectId: (f.project as { id: string }).id,
        projectKey: project?.projectKey ?? 'SHLD',
        summary: String(f.summary),
        description: f.description,
        labels: f.labels as string[],
      });
      return json({ id, key }, 201);
    }
    if (parts[0] === 'attachment' && method === 'GET') {
      const id = parts[1] === 'content' ? parts[2] : parts[1];
      const a = this.attachments.get(id ?? '');
      if (!a) return empty(404);
      if (parts[1] === 'content') {
        return new Response(a.bytes.slice(), {
          status: 200,
          headers: { 'Content-Length': String(a.bytes.byteLength) },
        });
      }
      return json({
        id: a.id,
        filename: a.filename,
        mimeType: a.mimeType,
        size: a.bytes.byteLength,
        ...(a.author ? { author: { accountId: a.author } } : {}),
      });
    }
    if (parts[0] !== 'issue') return empty(404);
    const issue =
      this.issues.get(parts[1] ?? '') ?? [...this.issues.values()].find((i) => i.key === parts[1]);
    if (!issue) return empty(404);
    const sub = parts[2];
    if (sub === undefined) return this.issueRoute(method, issue, body);
    if (sub === 'comment' && parts[3] === undefined && method === 'GET') {
      const max = Number(url.searchParams.get('maxResults') ?? '50');
      const all = [...issue.comments.values()].reverse();
      return json({
        total: all.length,
        comments: all.slice(0, max).map((c) => ({
          id: c.id,
          body: c.body,
          author: { accountId: c.authorAccountId, displayName: c.authorName },
          jsdPublic: c.jsdPublic,
        })),
      });
    }
    if (sub === 'comment') return this.commentRoute(method, issue, parts[3], body);
    if (sub === 'remotelink' && method === 'GET') {
      return json((this.remoteLinks.get(issue.id) ?? []).map((url) => ({ object: { url } })));
    }
    if (sub === 'properties') {
      const key = parts[3] ?? '';
      if (method === 'PUT') {
        issue.properties.set(key, body);
        return empty(200);
      }
      return issue.properties.has(key)
        ? json({ key, value: issue.properties.get(key) })
        : empty(404);
    }
    return empty(404);
  }

  private ref(key: string): { id: string; key: string } | undefined {
    const issue = [...this.issues.values()].find((i) => i.key === key);
    return issue ? { id: issue.id, key: issue.key } : undefined;
  }

  private issueLinksOf(key: string): unknown[] {
    return this.links.flatMap(([inward, outward]): unknown[] => {
      if (inward === key) return [{ outwardIssue: this.ref(outward) }];
      if (outward === key) return [{ inwardIssue: this.ref(inward) }];
      return [];
    });
  }

  /** Phrase search over summaries, descriptions and comments: `text ~ "\"…\""` and `issue != KEY`. */
  private search(jql: string): { id: string; key: string }[] {
    this.jqlQueries.push(jql);
    const phrase = /text ~ "\\"([^"\\]{0,500})\\""/.exec(jql)?.[1]?.toLowerCase();
    const not = /issue != ([A-Z0-9_]+-\d+)/.exec(jql)?.[1];
    if (!phrase) return [];
    const words = (v: unknown) =>
      JSON.stringify(v ?? '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]{1,1000}/gu, ' ');
    return [...this.issues.values()]
      .filter((i) => i.key !== not)
      .filter((i) =>
        [i.summary, i.description, ...[...i.comments.values()].map((c) => c.body)].some((v) =>
          words(v).includes(phrase),
        ),
      )
      .map((i) => ({ id: i.id, key: i.key }));
  }

  private issueRoute(method: string, issue: FakeIssue, body: unknown): APIResponse {
    if (method === 'GET') {
      const res = json({
        id: issue.id,
        key: issue.key,
        fields: {
          summary: issue.summary,
          description: issue.description,
          labels: issue.labels,
          ...(issue.reporter
            ? { reporter: { accountId: issue.reporter, displayName: issue.reporterName } }
            : {}),
          ...(issue.status ? { status: { name: issue.status } } : {}),
          project: { id: issue.projectId, key: issue.projectKey },
          issuelinks: this.issueLinksOf(issue.key),
          ...(issue.created ? { created: issue.created } : {}),
          ...(issue.custom ?? {}),
        },
        names: Object.fromEntries(
          Object.keys(issue.custom ?? {}).map((id) => [id, this.fieldNames.get(id) ?? id]),
        ),
      });
      this.onRead?.(issue);
      return res;
    }
    const b = body as {
      fields?: { summary?: string; description?: unknown } & Record<string, unknown>;
      update?: { labels?: { add?: string; remove?: string }[] };
    };
    if (b.fields?.summary !== undefined) issue.summary = b.fields.summary;
    if (b.fields?.description !== undefined) issue.description = b.fields.description;
    for (const [id, value] of Object.entries(b.fields ?? {})) {
      if (id.startsWith('customfield_')) issue.custom = { ...issue.custom, [id]: value };
    }
    for (const op of b.update?.labels ?? []) {
      if (op.add && !issue.labels.includes(op.add)) issue.labels.push(op.add);
      if (op.remove) issue.labels = issue.labels.filter((l) => l !== op.remove);
    }
    return empty(204);
  }

  private commentRoute(
    method: string,
    issue: FakeIssue,
    id: string | undefined,
    body: unknown,
  ): APIResponse {
    if (method === 'POST') {
      const b = body as {
        body: unknown;
        properties?: { key: string; value: { internal?: boolean } }[];
      };
      const internal = b.properties?.some(
        (p) => p.key === 'sd.public.comment' && p.value.internal === true,
      );
      const created: FakeComment = {
        id: String(this.nextComment++),
        body: b.body,
        authorAccountId: 'app',
        authorName: 'Injection Shield',
        jsdPublic: !internal,
      };
      issue.comments.set(created.id, created);
      return json({ id: created.id, jsdPublic: created.jsdPublic }, 201);
    }
    const comment = issue.comments.get(id ?? '');
    if (!comment) return empty(404);
    if (method === 'PUT') {
      comment.body = (body as { body: unknown }).body;
      return json({ id: comment.id });
    }
    const res = json({
      id: comment.id,
      body: comment.body,
      author: { accountId: comment.authorAccountId, displayName: comment.authorName },
      jsdPublic: comment.jsdPublic,
    });
    this.onRead?.(issue);
    return res;
  }
}
