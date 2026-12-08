import {
  defaultNeutralizeOptions,
  neutralizeAdf,
  neutralizeText,
  scanAdf,
  scanText,
  type AdfDoc,
  type ScanContext,
  type ScanResult,
  type Verdict,
} from '../engine/index';
import { contentHash } from '../lib/hash';
import { storeOriginal } from '../storage/originals';
import { toEngineSettings } from '../storage/settings';
import { loadState } from '../storage/state';
import { applyOutcome, ensureGate } from './applyOutcome';
import type { PipelineDeps } from './deps';
import type { ScanTextJob } from './jobs';
import { loadSource, writeSource } from './sources';
import { resolveTrust } from './trust';

export type TextResult =
  | { status: 'scanned'; verdict: Verdict; ruleIds: string[]; findingCount: number }
  | { status: 'skipped'; reason: 'unchanged' | 'restored' | 'trusted' }
  | { status: 'requeued' }
  | { status: 'gone' };

const REQUEUE_DELAY_S = 5;

/** SPEC §7.4: scan one text source, clean it when allowed, then apply the outcome. */
export async function processText(deps: PipelineDeps, job: ScanTextJob): Promise<TextResult> {
  const started = Date.now();
  const src = await loadSource(deps.request, job);
  if (!src) return { status: 'gone' };
  const sourceKey = `${job.sourceType}:${job.sourceId}`;
  const trust = await resolveTrust(deps, {
    accountId: src.authorAccountId,
    projectKey: src.issue.projectKey,
    labels: src.issue.labels,
  });
  const hash = contentHash(src.content);
  const prev = (await loadState(deps.store, src.issue.id))?.sources[sourceKey];

  // Idempotency (FR-IN-6): unchanged content, our own cleaned output, or restored content.
  if (
    prev &&
    prev.verdict !== 'error' &&
    (prev.contentHash === hash || prev.cleanedHash === hash)
  ) {
    await ensureGate(deps, src.issue);
    return { status: 'skipped', reason: 'unchanged' };
  }
  if (prev?.restoredHash === hash) {
    await ensureGate(deps, src.issue);
    return { status: 'skipped', reason: 'restored' };
  }
  if (trust === 'trusted' && !deps.settings.scanAgentContent) {
    await ensureGate(deps, src.issue);
    return { status: 'skipped', reason: 'trusted' };
  }

  const ctx: ScanContext = {
    sourceType: job.sourceType,
    format: src.format,
    settings: toEngineSettings(deps.settings),
  };
  const result: ScanResult =
    src.format === 'adf'
      ? scanAdf(src.content as AdfDoc, ctx)
      : scanText(src.content as string, ctx);
  const mode = job.flagOnly ? 'flag-only' : job.forceClean ? 'clean' : deps.settings.mode;
  const canClean =
    mode === 'clean' && trust !== 'trusted' && result.verdictHint === 'neutralizable';

  let verdict: Verdict = result.verdictHint === 'clean' ? 'clean' : 'flagged';
  let cleanedHash: string | undefined;
  let origKey: string | undefined;
  if (canClean) {
    const opts = { ...defaultNeutralizeOptions(), markerText: deps.settings.markerText };
    const nr =
      src.format === 'adf'
        ? neutralizeAdf(src.content as AdfDoc, result, opts)
        : neutralizeText(src.content as string, result, opts);
    if (nr.changed) {
      // FR-NEU-4: the original must be stored before anything is rewritten.
      origKey = await storeOriginal(deps.store, {
        issueId: src.issue.id,
        sourceKey,
        content: src.content,
        hash,
        format: src.format,
        now: deps.clock(),
      });
      // FR-NEU-7: optimistic concurrency — abort and retry if it changed meanwhile.
      const fresh = await loadSource(deps.request, job);
      if (!fresh) return { status: 'gone' };
      if (contentHash(fresh.content) !== hash) {
        await deps.sink.push('scan', [{ job, delayInSeconds: REQUEUE_DELAY_S }]);
        return { status: 'requeued' };
      }
      await writeSource(deps.request, src.issue.id, job.sourceType, job.sourceId, nr.output);
      verdict = 'cleaned';
      cleanedHash = contentHash(nr.output);
    }
  }

  await applyOutcome(deps, {
    issue: src.issue,
    sourceType: job.sourceType,
    sourceId: job.sourceId,
    sourceKey,
    label: src.label,
    verdict,
    action: verdict === 'cleaned' ? 'cleaned' : verdict === 'flagged' ? 'flagged' : 'none',
    result,
    contentHash: hash,
    ...(cleanedHash ? { cleanedHash } : {}),
    ...(origKey ? { origKey } : {}),
    trust,
    ...(src.authorAccountId ? { authorAccountId: src.authorAccountId } : {}),
    trigger: job.trigger,
    ...(job.enqueuedAt ? { receivedAt: job.enqueuedAt } : {}),
    durationMs: Date.now() - started,
  });
  return {
    status: 'scanned',
    verdict,
    ruleIds: result.ruleIds,
    findingCount: result.findings.length,
  };
}
