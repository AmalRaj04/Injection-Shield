import { scanFile, type ScanContext, type ScanResult, type Verdict } from '../engine/index';
import { fileExcerpt } from '../extractors/excerpt';
import { detectKind, extract, MAX_FILE_BYTES, type FileKind } from '../extractors/index';
import { downloadAttachment, getAttachmentMeta, type AttachmentMeta } from '../jira/attachments';
import { orGone } from '../jira/client';
import { getIssueForScan } from '../jira/issues';
import { bytesHash } from '../lib/hash';
import { toEngineSettings } from '../storage/settings';
import { loadState } from '../storage/state';
import { applyOutcome, ensureGate, type IssueRef } from './applyOutcome';
import type { PipelineDeps } from './deps';
import type { ScanAttachmentJob } from './jobs';
import { resolveTrust } from './trust';

/** SPEC §6.1: per-file wall-clock budget, well inside the consumer's 900 s timeout. */
export const FILE_BUDGET_MS = 600_000;

export type AttachmentResult =
  | {
      status: 'scanned';
      verdict: Verdict;
      kind: FileKind;
      ruleIds: string[];
      findingCount: number;
      pages?: number;
      truncated: boolean;
      bytes: number;
    }
  | { status: 'skipped'; reason: 'unchanged' | 'trusted' | 'too-large' | 'unsupported' }
  | { status: 'gone' };

const labelOf = (meta: AttachmentMeta): string => `Attachment ${meta.filename || meta.id}`;

/**
 * SPEC §7.5: scan one attachment. Files are never modified (FR-NEU-8): the verdict is `flagged`
 * or `clean`. Unsupported or oversized files are recorded as not scanned and stay `clean`.
 */
export async function processAttachment(
  deps: PipelineDeps,
  job: ScanAttachmentJob,
  now: () => number = Date.now,
): Promise<AttachmentResult> {
  const started = now();
  const meta = await orGone(getAttachmentMeta(deps.request, job.attachmentId));
  if (!meta) return { status: 'gone' };
  const scanned = await orGone(getIssueForScan(deps.request, job.issueId));
  if (!scanned) return { status: 'gone' };
  const issue: IssueRef = {
    id: scanned.id,
    key: scanned.key,
    projectKey: scanned.projectKey,
    labels: scanned.labels,
  };
  const sourceKey = `attachment:${meta.id}`;
  const prev = (await loadState(deps.store, issue.id))?.sources[sourceKey];
  if (prev && prev.verdict !== 'error') {
    // Attachments are immutable in Jira: a second job for the same file is a duplicate.
    await ensureGate(deps, issue);
    return { status: 'skipped', reason: 'unchanged' };
  }
  const authorAccountId = meta.authorAccountId ?? job.actorAccountId;
  const trust = await resolveTrust(deps, {
    accountId: authorAccountId,
    projectKey: issue.projectKey,
    labels: issue.labels,
  });
  if (trust === 'trusted' && !deps.settings.scanAgentContent) {
    await ensureGate(deps, issue);
    return { status: 'skipped', reason: 'trusted' };
  }

  const base = {
    issue,
    sourceType: 'attachment' as const,
    sourceId: meta.id,
    sourceKey,
    label: labelOf(meta),
    trust,
    ...(authorAccountId ? { authorAccountId } : {}),
    trigger: job.trigger,
    ...(job.enqueuedAt ? { receivedAt: job.enqueuedAt } : {}),
  };
  const notScanned = async (reason: 'too-large' | 'unsupported', kind?: FileKind) => {
    await applyOutcome(deps, {
      ...base,
      verdict: 'clean',
      action: 'none',
      contentHash: '',
      durationMs: now() - started,
      reason,
      extra: { filename: meta.filename, ...(kind ? { kind } : {}) },
    });
    return { status: 'skipped' as const, reason };
  };

  const kind = detectKind(meta.mimeType, meta.filename);
  if (!kind) return notScanned('unsupported');
  if (meta.size > MAX_FILE_BYTES) return notScanned('too-large', kind);
  const bytes = await downloadAttachment(deps.request, meta.id, MAX_FILE_BYTES);
  if (bytes === 'too-large') return notScanned('too-large', kind);
  const hash = bytesHash(bytes);
  const size = bytes.byteLength;

  const extracted = await extract(kind, bytes, {
    thresholds: toEngineSettings(deps.settings).thresholds,
    deadline: started + FILE_BUDGET_MS,
    now,
  });
  const ctx: ScanContext = {
    sourceType: 'attachment',
    format: 'file',
    settings: toEngineSettings(deps.settings),
  };
  const result: ScanResult = scanFile(extracted, ctx);
  const verdict: Verdict = result.verdictHint === 'clean' ? 'clean' : 'flagged';
  await applyOutcome(deps, {
    ...base,
    verdict,
    action: verdict === 'flagged' ? 'flagged' : 'none',
    result,
    contentHash: hash,
    durationMs: now() - started,
    ...(verdict === 'flagged' ? { excerpt: fileExcerpt(extracted, result.findings) } : {}),
    extra: {
      filename: meta.filename,
      kind,
      truncated: extracted.truncated,
      ...(extracted.pages !== undefined ? { pages: extracted.pages } : {}),
    },
  });
  return {
    status: 'scanned',
    verdict,
    kind,
    ruleIds: result.ruleIds,
    findingCount: result.findings.length,
    ...(extracted.pages !== undefined ? { pages: extracted.pages } : {}),
    truncated: extracted.truncated,
    bytes: size,
  };
}
