import { buildCorpus, type CorpusPart } from './adf/corpus';
import { walkAdf, type UnitMeta } from './adf/walk';
import { h1Tags } from './rules/h1-tags';
import { h2Variation } from './rules/h2-variation';
import { h3ZeroWidth } from './rules/h3-zero-width';
import { h4Bidi } from './rules/h4-bidi';
import { h5Fillers } from './rules/h5-fillers';
import { h6Adf, h6File } from './rules/h6-hidden-style';
import { h8HiddenAttr } from './rules/h8-hidden-attr';
import { i1Override } from './rules/i1-override';
import { i2Delimiters } from './rules/i2-delimiters';
import { i3AgentAction } from './rules/i3-agent-action';
import { i4Blobs } from './rules/i4-blobs';
import { prepare, type InstructionMatch, type MatchContext } from './rules/instructions';
import { l1ExternalMedia } from './rules/l1-external-media';
import { l2Links } from './rules/l2-links';
import { l3MarkdownImage } from './rules/l3-markdown-image';
import { unitText } from './rules/runs';
import { dedupe, escalate, hiddenInstructions, summarize } from './severity';
import type {
  AdfDoc,
  ExtractedFile,
  Finding,
  HiddenSpan,
  RuleId,
  ScanContext,
  ScanResult,
  TextUnit,
} from './types';
import { ENGINE_VERSION, RULESET_VERSION } from './version';

interface ScanInput {
  units: TextUnit[];
  meta: UnitMeta[];
  truncated: boolean;
  hiddenSpans: readonly HiddenSpan[];
}

function part(u: TextUnit, meta: readonly UnitMeta[]): CorpusPart {
  const m = meta[u.index];
  return {
    unitIndex: u.index,
    text: u.text,
    unitStart: 0,
    block: m?.block ?? 0,
    tight: u.loc.kind === 'text' && m?.nodeType === 'text',
    inCode: m?.inCode ?? false,
  };
}

/** Hidden corpus parts: hidden units, file hidden spans, and decoded H7 payloads. */
function hiddenParts(input: ScanInput, hFindings: readonly Finding[]): CorpusPart[] {
  const parts = input.units.filter((u) => !u.loc.visible).map((u) => part(u, input.meta));
  const fileUnit = input.units[0];
  if (fileUnit?.loc.kind === 'file') {
    input.hiddenSpans.forEach((s, i) => {
      parts.push({
        unitIndex: 0,
        text: fileUnit.text.slice(s.start, s.end),
        unitStart: s.start,
        block: -1 - i,
        tight: false,
        inCode: false,
      });
    });
  }
  let block = -1 - input.hiddenSpans.length;
  for (const f of hFindings) {
    if (f.revealed === undefined) continue;
    parts.push({
      unitIndex: f.unitIndex,
      text: f.revealed,
      unitStart: 0,
      block: block--,
      tight: false,
      inCode: false,
      fixed: { start: f.start, end: f.end },
      sourceFindingId: f.id,
    });
  }
  return parts;
}

function run(input: ScanInput, ctx: ScanContext): ScanResult {
  const { settings } = ctx;
  const t = settings.thresholds;
  const on = (id: RuleId): boolean => settings.enabledRules[id];
  const findings: Finding[] = [];

  if (on('H6')) {
    if (ctx.format === 'file') {
      findings.push(...h6File(input.hiddenSpans, 0));
    } else {
      const hidden = h6Adf(input.units, t);
      for (const f of hidden) {
        const u = input.units[f.unitIndex];
        if (u) u.loc = { ...u.loc, visible: false };
      }
      findings.push(...hidden);
    }
  }

  for (const u of input.units) {
    const ut = unitText(u.index, u.text);
    if (on('H1')) findings.push(...h1Tags(ut));
    if (on('H2')) findings.push(...h2Variation(ut));
    if (on('H3')) findings.push(...h3ZeroWidth(ut, t));
    if (on('H4')) findings.push(...h4Bidi(ut));
    if (on('H5')) findings.push(...h5Fillers(ut, t));
  }
  if (on('L1')) findings.push(...l1ExternalMedia(input.units, input.meta, settings));
  if (on('L2')) findings.push(...l2Links(input.units, input.meta, settings));

  const visible = buildCorpus(
    input.units.filter((u) => u.loc.visible).map((u) => part(u, input.meta)),
  );
  const hidden = buildCorpus(hiddenParts(input, findings));
  if (on('L3')) {
    findings.push(...l3MarkdownImage(visible, settings), ...l3MarkdownImage(hidden, settings));
  }

  const contexts: MatchContext[] = [prepare(visible, false), prepare(hidden, true)];
  const matches: InstructionMatch[] = contexts.flatMap((c) => [
    ...(on('I1') ? i1Override(c) : []),
    ...(on('I2') ? i2Delimiters(c) : []),
    ...(on('I3') ? i3AgentAction(c, settings) : []),
  ]);
  findings.push(...matches.map((m) => m.finding));
  if (on('I4')) findings.push(...i4Blobs(visible, t));

  if (on('H8')) {
    const instructionUnits = new Set(hiddenInstructions(matches).map((m) => m.finding.unitIndex));
    findings.push(...h8HiddenAttr(input.units, instructionUnits, t));
  }

  escalate(findings, matches);
  const final = dedupe(findings);
  return {
    units: input.units,
    findings: final,
    ...summarize(final),
    truncated: input.truncated,
    engineVersion: ENGINE_VERSION,
    rulesetVersion: RULESET_VERSION,
  };
}

export function scanAdf(doc: AdfDoc, ctx: ScanContext): ScanResult {
  const walked = walkAdf(doc);
  return run({ ...walked, hiddenSpans: [] }, ctx);
}

function single(text: string, kind: 'text' | 'file'): Pick<ScanInput, 'units' | 'meta'> {
  return {
    units: [{ index: 0, text, loc: { kind, path: [], visible: true } }],
    meta: [{ block: 1, inCode: false, nodeType: 'text' }],
  };
}

export function scanText(text: string, ctx: ScanContext): ScanResult {
  return run({ ...single(text, 'text'), truncated: false, hiddenSpans: [] }, ctx);
}

export function scanFile(extracted: ExtractedFile, ctx: ScanContext): ScanResult {
  return run(
    {
      ...single(extracted.text, 'file'),
      truncated: extracted.truncated,
      hiddenSpans: extracted.hiddenSpans,
    },
    { ...ctx, format: 'file' },
  );
}
