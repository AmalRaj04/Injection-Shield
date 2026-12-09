import type { Verdict } from '../engine/index';
import {
  fail,
  findingRows,
  fitComments,
  GUIDANCE_SAFE,
  GUIDANCE_UNSAFE,
  readTicket,
  resolveIssueKey,
  safeContentOf,
  type FindingRow,
  type SafeContent,
  type SafeReadDeps,
  type SafeReadFail,
} from './safeRead';

// Rovo actions and MCP tools (UPGRADE U-5, U-6). Each returns a small JSON object for a model.

export const CHECK_MAX_BYTES = 20_000;

export interface CheckTicketResult {
  ok: true;
  issueKey: string;
  verdict: Verdict;
  safeToActOn: boolean;
  guidance: string;
  findingsSummary: FindingRow[];
  safeContent: SafeContent;
  /** True when content was cut to fit; older comments are dropped first. */
  truncated: boolean;
  /** False when the project is not protected: the result is an on-demand scan only. */
  protectedProject: boolean;
}

/** `shield-check-ticket`: verdict, guidance and safe text for one ticket. */
export async function checkTicket(
  deps: SafeReadDeps,
  input: { issueKey?: unknown; contextIssueKey?: unknown },
): Promise<CheckTicketResult | SafeReadFail> {
  const key = resolveIssueKey(input.issueKey, input.contextIssueKey);
  if (!key) return fail('invalid-input');
  const read = await readTicket(deps, key, { comments: true });
  if ('reason' in read) return read;
  const { content, truncated } = safeContentOf(read);
  const result: CheckTicketResult = {
    ok: true,
    issueKey: read.issue.key,
    verdict: read.verdict,
    safeToActOn: read.safeToActOn,
    guidance: read.safeToActOn ? GUIDANCE_SAFE : GUIDANCE_UNSAFE,
    findingsSummary: findingRows(read),
    safeContent: content,
    truncated: truncated || read.commentsTotal > read.sources.length - 2,
    protectedProject: read.protected,
  };
  return fitComments(result, CHECK_MAX_BYTES);
}
