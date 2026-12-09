import { RULE_NAMES } from './rules/names';
import { rank, RULES } from './rules/registry';
import type { Finding, RuleId, Severity, TextUnit } from './types';
import { stripInvisible } from './adf/plaintext';
import { toXray } from './xray';

// Safe text for AI readers (UPGRADE U-5): what a model may read instead of the raw ticket.
// Hidden content is dropped (never decoded into the output), external media and suspicious links
// are replaced by our own labels, and instruction-like text is quoted as customer data.

export const HIDDEN_LABEL = '[hidden content removed by Injection Shield]';
export const MEDIA_LABEL = '[external image removed by Injection Shield]';
export const LINK_LABEL = '[suspicious link removed by Injection Shield]';

export interface SafeText {
  text: string;
  truncated: boolean;
}

function ruleOf(findingId: string): RuleId | undefined {
  const id = findingId.split(':', 1)[0];
  return id !== undefined && id in RULES ? (id as RuleId) : undefined;
}

/** Plain text a model can read safely; `maxChars` bounds the output (UTF-16 code units). */
export function toSafeText(
  units: readonly TextUnit[],
  findings: readonly Finding[],
  maxChars: number,
): SafeText {
  const x = toXray(units, findings, { mode: 'ai', maxChars });
  let text = '';
  let lastHidden = false;
  const hidden = (): void => {
    if (!lastHidden) text += HIDDEN_LABEL;
    lastHidden = true;
  };
  for (const s of x.segments) {
    switch (s.kind) {
      case 'text':
        text += stripInvisible(s.text);
        lastHidden = false;
        break;
      case 'flagged-text': {
        const rule = ruleOf(s.findingId);
        const tier = rule ? RULES[rule].tier : 'I';
        if (tier === 'L') text += LINK_LABEL;
        else if (tier === 'I') text += `[quoted customer text: "${stripInvisible(s.text)}"]`;
        else text += stripInvisible(s.text);
        lastHidden = false;
        break;
      }
      case 'removed-media':
        text += MEDIA_LABEL;
        lastHidden = false;
        break;
      case 'break':
        text += '\n';
        break;
      case 'hidden-chars':
      case 'decoded':
      case 'hidden-styled':
      case 'hidden-attr':
        hidden();
        break;
    }
  }
  // Our labels and quote wrappers add a little; the cap is still a hard limit.
  const out = text.trim();
  if (out.length <= maxChars) return { text: out, truncated: x.truncated };
  let cut = out.slice(0, maxChars);
  const last = cut.charCodeAt(cut.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1);
  return { text: cut, truncated: true };
}

export interface FindingSummary {
  type: string;
  ruleId: RuleId;
  severity: Severity;
  count: number;
}

/** One line per rule, in words; never includes matched or decoded text. */
export function summarizeFindings(findings: readonly Finding[]): FindingSummary[] {
  const byRule = new Map<RuleId, FindingSummary>();
  for (const f of findings) {
    if (f.severity === 'info') continue;
    const cur = byRule.get(f.ruleId);
    if (cur) {
      cur.count++;
      if (rank(f.severity) > rank(cur.severity)) cur.severity = f.severity;
    } else {
      byRule.set(f.ruleId, {
        type: RULE_NAMES[f.ruleId],
        ruleId: f.ruleId,
        severity: f.severity,
        count: 1,
      });
    }
  }
  return [...byRule.values()].sort((a, b) => rank(b.severity) - rank(a.severity));
}
