import {
  fingerprints,
  matchesCopy,
  mergeFingerprints,
  scanAdf,
  scanText,
  type AdfDoc,
  type CopyMatch,
  type Fingerprints,
  type ScanResult,
  type SourceType,
} from '../engine/index';
import { orGone } from '../jira/client';
import { listRecentComments } from '../jira/comments';
import { getIssueForScan, type IssueForScan } from '../jira/issues';
import { flagCopy, getLinkedIssues, getRemoteLinkedKeys, type IssueRefLite } from '../jira/links';
import { searchJql } from '../jira/search';
import { loadOriginal } from '../storage/originals';
import { toEngineSettings } from '../storage/settings';
import { loadState } from '../storage/state';
import {
  loadTrace,
  MAX_COPY_LINKS,
  saveTrace,
  type CopyLink,
  type CopyVia,
  type TraceRecord,
} from '../storage/trace';
import type { PipelineDeps } from './deps';
import { parseSourceKey, type QueuedJob, type TraceJob } from './jobs';
import { loadSource } from './sources';

// Contamination trace (UPGRADE U-8): find copies of an issue's hidden content in other Jira
// issues, then scan copies in protected projects as untrusted content and flag the rest.

export const MAX_CANDIDATES = 50;
const COMMENTS_PER_CANDIDATE = 20;
const JQL_RESULTS = 20;
/** Automatic traces for the same issue closer together than this are skipped. */
const MIN_INTERVAL_MS = 60_000;
export const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-\d{1,12}$/;

export type TraceResult =
  | { status: 'done'; candidates: number; copies: number }
  | { status: 'skipped'; reason: 'recent' | 'no-findings' | 'gone' };

interface Candidate extends IssueRefLite {
  via: CopyVia;
}

interface Scanned {
  sourceKey: string;
  result: ScanResult;
}

function scan(deps: PipelineDeps, sourceType: SourceType, content: unknown): ScanResult {
  const settings = toEngineSettings(deps.settings);
  return typeof content === 'string'
    ? scanText(content, { sourceType, format: 'text', settings })
    : scanAdf(content as AdfDoc, { sourceType, format: 'adf', settings });
}

/** Fingerprints of the origin's flagged or cleaned text sources, read from the stored originals. */
async function originFingerprints(
  deps: PipelineDeps,
  job: TraceJob,
): Promise<{ fp: Fingerprints; issueKey: string } | undefined> {
  const state = await loadState(deps.store, job.issueId);
  if (!state) return undefined;
  const list: Fingerprints[] = [];
  for (const [key, s] of Object.entries(state.sources)) {
    const parsed = parseSourceKey(key);
    if (!parsed || (s.verdict !== 'cleaned' && s.verdict !== 'flagged')) continue;
    let content: unknown;
    if (s.origKey) content = (await loadOriginal(deps.store, s.origKey))?.content;
    if (content === undefined) {
      const src = await loadSource(deps.request, { ...job, kind: 'scan-text', ...parsed });
      content = src?.content;
    }
    if (content !== undefined) list.push(fingerprints(scan(deps, parsed.sourceType, content)));
  }
  const fp = mergeFingerprints(list);
  return fp.hidden.length > 0 || fp.tiers.length > 0 ? { fp, issueKey: state.issueKey } : undefined;
}

async function discover(
  deps: PipelineDeps,
  originId: string,
  originKey: string,
  fp: Fingerprints,
): Promise<Candidate[]> {
  const found: Candidate[] = [];
  for (const l of await getLinkedIssues(deps.request, originId)) found.push({ ...l, via: 'link' });
  for (const l of await getRemoteLinkedKeys(deps.request, originId)) {
    found.push({ ...l, via: 'remote-link' });
  }
  if (ISSUE_KEY.test(originKey)) {
    for (const phrase of fp.phrases) {
      const jql = `text ~ "\\"${phrase}\\"" AND updated >= -30d AND issue != ${originKey}`;
      const page = await searchJql(deps.request, { jql, fields: ['id'], maxResults: JQL_RESULTS });
      for (const i of page.issues)
        if (i.id && i.key) found.push({ id: i.id, key: i.key, via: 'jql' });
    }
  }
  const seen = new Set<string>([originId, originKey]);
  return found
    .filter((c) => {
      const ids = [c.key, ...(c.id ? [c.id] : [])];
      if (ids.some((x) => seen.has(x))) return false;
      ids.forEach((x) => seen.add(x));
      return true;
    })
    .slice(0, MAX_CANDIDATES);
}

async function scanCandidate(deps: PipelineDeps, issue: IssueForScan): Promise<Scanned[]> {
  const out: Scanned[] = [
    { sourceKey: 'summary:summary', result: scan(deps, 'summary', issue.summary) },
  ];
  if (issue.description) {
    out.push({
      sourceKey: 'description:description',
      result: scan(deps, 'description', issue.description),
    });
  }
  const { comments } = await listRecentComments(deps.request, issue.id, COMMENTS_PER_CANDIDATE);
  for (const c of comments) {
    if (c.id && c.body)
      out.push({ sourceKey: `comment:${c.id}`, result: scan(deps, 'comment', c.body) });
  }
  return out;
}

/** Strongest match wins: a shared hidden payload beats phrase + rule. */
function bestMatch(matches: CopyMatch[]): CopyMatch | undefined {
  return matches.includes('hidden-fp') ? 'hidden-fp' : matches[0];
}

function propagationJobs(link: CopyLink, now: string): QueuedJob[] {
  return link.sources.flatMap((key) => {
    const parsed = parseSourceKey(key);
    return parsed
      ? [
          {
            job: {
              v: 1,
              kind: 'scan-text',
              issueId: link.issueId,
              trigger: 'propagation',
              enqueuedAt: now,
              ...parsed,
            },
          },
        ]
      : [];
  });
}

export async function runTrace(deps: PipelineDeps, job: TraceJob): Promise<TraceResult> {
  const now = deps.clock();
  const previous = await loadTrace(deps.store, job.issueId);
  if (
    job.trigger !== 'manual' &&
    previous &&
    Date.parse(now) - Date.parse(previous.checkedAt) < MIN_INTERVAL_MS
  ) {
    return { status: 'skipped', reason: 'recent' };
  }
  const origin = await originFingerprints(deps, job);
  if (!origin) return { status: 'skipped', reason: 'no-findings' };

  const candidates = await discover(deps, job.issueId, origin.issueKey, origin.fp);
  const links = new Map<string, CopyLink>((previous?.links ?? []).map((l) => [l.issueId, l]));
  const jobs: QueuedJob[] = [];
  for (const c of candidates) {
    const issue = await orGone(getIssueForScan(deps.request, c.id ?? c.key));
    if (!issue || issue.id === job.issueId) continue;
    const matched = (await scanCandidate(deps, issue)).flatMap((s) => {
      const m = matchesCopy(s.result, origin.fp);
      return m ? [{ key: s.sourceKey, match: m }] : [];
    });
    const match = bestMatch(matched.map((m) => m.match));
    if (!match) continue;
    const isProtected = deps.settings.projects.includes(issue.projectKey);
    const link: CopyLink = {
      issueId: issue.id,
      issueKey: issue.key,
      projectKey: issue.projectKey,
      via: c.via,
      match,
      sources: matched.map((m) => m.key),
      handling: isProtected ? 'scanned' : 'flagged-only',
      foundAt: links.get(issue.id)?.foundAt ?? now,
    };
    links.set(issue.id, link);
    if (isProtected) jobs.push(...propagationJobs(link, now));
    else
      await flagCopy(deps.request, issue.id, { originKey: origin.issueKey, match, foundAt: now });
  }

  const record: TraceRecord = {
    checkedAt: now,
    candidates: candidates.length,
    links: [...links.values()].slice(0, MAX_COPY_LINKS),
  };
  await saveTrace(deps.store, job.issueId, record);
  if (jobs.length > 0) await deps.sink.push('scan', jobs);
  return { status: 'done', candidates: candidates.length, copies: links.size };
}
