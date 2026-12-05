// Phase 0 spike: describes a Forge product event by structure only (no values except ids).

export interface EventSummary {
  kind: string;
  issueId?: string;
  sourceKey?: string;
  action: string;
  ms?: number;
  reason: string;
}

const ACCOUNT_TYPES = new Set(['atlassian', 'customer', 'app', 'unknown']);
const MAX_PATHS_CHARS = 1800;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function get(root: unknown, path: readonly string[]): unknown {
  let cur: unknown = root;
  for (const key of path) {
    if (!isRecord(cur)) return undefined;
    cur = cur[key];
  }
  return cur;
}

function idOf(v: unknown): string | undefined {
  return typeof v === 'string' || typeof v === 'number' ? String(v) : undefined;
}

export function keyPaths(root: unknown, maxDepth = 3): string[] {
  const out: string[] = [];
  const walk = (v: unknown, prefix: string, depth: number): void => {
    if (!isRecord(v) || depth >= maxDepth) return;
    for (const key of Object.keys(v).sort()) {
      const path = prefix ? `${prefix}.${key}` : key;
      out.push(path);
      walk(v[key], path, depth + 1);
    }
  };
  walk(root, '', 0);
  return out;
}

function accountType(event: unknown): string {
  const candidates = [
    get(event, ['comment', 'author', 'accountType']),
    get(event, ['user', 'accountType']),
    get(event, ['attachment', 'author', 'accountType']),
  ];
  const found = candidates.find((c): c is string => typeof c === 'string' && ACCOUNT_TYPES.has(c));
  return found ?? 'none';
}

export function summarizeEvent(event: unknown, receivedAtMs: number): EventSummary {
  const kind =
    typeof get(event, ['eventType']) === 'string' ? String(get(event, ['eventType'])) : 'unknown';
  const commentId = idOf(get(event, ['comment', 'id']));
  const attachmentId = idOf(get(event, ['attachment', 'id']));
  const ts = get(event, ['timestamp']);
  const sourceKey = commentId
    ? `comment:${commentId}`
    : attachmentId
      ? `attachment:${attachmentId}`
      : undefined;
  const hasAtlassianId = typeof get(event, ['atlassianId']) === 'string';
  const paths = keyPaths(event).join(',');
  return {
    kind,
    issueId: idOf(get(event, ['issue', 'id'])),
    sourceKey,
    action: `actorType=${accountType(event)};atlassianId=${hasAtlassianId}`,
    ms: typeof ts === 'number' ? receivedAtMs - ts : undefined,
    reason: paths.length > MAX_PATHS_CHARS ? `${paths.slice(0, MAX_PATHS_CHARS)}…` : paths,
  };
}
