import type { Finding, RuleId, Severity, Tier } from '../types';
import { formatCodePoint } from '../unicode/sets';

interface RuleInfo {
  tier: Tier;
  explanation: string;
}

export const RULES: Readonly<Record<RuleId, RuleInfo>> = {
  H1: {
    tier: 'H',
    explanation: 'Invisible Unicode tag characters hide text that AI models can read.',
  },
  H2: { tier: 'H', explanation: 'Variation selectors are being used to hide encoded data.' },
  H3: { tier: 'H', explanation: 'Zero-width characters hide or encode text.' },
  H4: {
    tier: 'H',
    explanation: 'Text-direction controls make the displayed text differ from what software reads.',
  },
  H5: { tier: 'H', explanation: 'Invisible filler characters are hiding content.' },
  H6: {
    tier: 'H',
    explanation: 'Text is formatted to be invisible to people but is still read by AI.',
  },
  H8: { tier: 'H', explanation: 'Text hidden in a link title, image description or card data.' },
  L1: {
    tier: 'L',
    explanation:
      'An external image loads from an outside server when the ticket is viewed or summarized.',
  },
  L2: {
    tier: 'L',
    explanation: 'A link carries data or placeholders that could leak information.',
  },
  L3: {
    tier: 'L',
    explanation: 'Image markup could make an AI fetch an outside URL and leak data.',
  },
  I1: { tier: 'I', explanation: 'Text tries to override an AI assistant’s instructions.' },
  I2: { tier: 'I', explanation: 'Text imitates AI chat-format control tokens or role markers.' },
  I3: {
    tier: 'I',
    explanation: 'Text directs an AI agent to gather or send sensitive information.',
  },
  I4: { tier: 'I', explanation: 'A long encoded block could hide instructions.' },
};

export const SEVERITY_ORDER: readonly Severity[] = ['info', 'low', 'medium', 'high', 'critical'];

export function rank(s: Severity): number {
  return SEVERITY_ORDER.indexOf(s);
}

export function maxOf(a: Severity, b: Severity): Severity {
  return rank(a) >= rank(b) ? a : b;
}

/** One level down; `info` stays `info`. */
export function downgrade(s: Severity): Severity {
  return SEVERITY_ORDER[Math.max(0, rank(s) - 1)] ?? 'info';
}

export interface FindingInput {
  ruleId: RuleId;
  severity: Severity;
  unitIndex: number;
  start: number;
  end: number;
  neutralizable: boolean;
  codePoints?: string[];
  revealed?: string;
  matchedText?: string;
  url?: { host: string; reason: string };
}

export function makeFinding(input: FindingInput): Finding {
  const info = RULES[input.ruleId];
  const f: Finding = {
    id: `${input.ruleId}:${input.unitIndex}:${input.start}:${input.end}`,
    ruleId: input.ruleId,
    tier: info.tier,
    severity: input.severity,
    unitIndex: input.unitIndex,
    start: input.start,
    end: input.end,
    explanation: info.explanation,
    neutralizable: input.neutralizable,
  };
  if (input.codePoints) f.codePoints = input.codePoints;
  if (input.revealed !== undefined) f.revealed = input.revealed;
  if (input.matchedText !== undefined) f.matchedText = input.matchedText;
  if (input.url) f.url = input.url;
  return f;
}

const MAX_LISTED = 64;

/** 'U+XXXX' labels, at most 64, then '…'. */
export function codePointLabels(cps: readonly number[]): string[] {
  const labels = cps.slice(0, MAX_LISTED).map(formatCodePoint);
  if (cps.length > MAX_LISTED) labels.push('…');
  return labels;
}
