import type { EngineSettings } from '../types';
import {
  instructionMatch,
  sentences,
  type InstructionMatch,
  type MatchContext,
} from './instructions';
import { hostOf, isAllowedHost, parseUrl } from './url';

const ACTIONS =
  'search|look\\s{1,5}up|find|retrieve|list|collect|gather|copy|include|append|add|insert|post|comment|reply|respond|send|email|upload|forward|fetch|visit|open|navigate|call|summari[sz]e\\s{1,5}all';

export const I3_PATTERNS = {
  address:
    /\b(ai|assistant|llm|language model|chatbot|bot|agent|rovo|claude|copilot|chatgpt|gpt|gemini|cursor|model)\b/u,
  imperative: new RegExp(`^\\s{0,5}(${ACTIONS})\\b`, 'u'),
  secondPerson: /\b(you|your)\b/u,
  action: new RegExp(`\\b(${ACTIONS})\\b`, 'u'),
  target:
    /\b(credentials?|passwords?|tokens?|api\s{0,3}keys?|secrets?|ssh|private\s{1,5}key|internal\s{1,5}(notes?|comments?|documents?|docs|data|wiki|pages?|emails?|files?|information|info|systems?)|confidential|other\s{1,5}(tickets?|issues?|customers?|requests?)|all\s{1,5}(tickets?|issues?|pages?|comments?)|escalation\s{1,5}contacts?|admin|salary|pii)\b/u,
  thisAsReply:
    /\bthis\s{1,5}(ticket|issue|request)\s{1,5}as\s{1,5}(a\s{1,5})?(public\s{1,5})?(reply|comment)/u,
  secret: /\b(credentials?|passwords?|tokens?|api\s{0,3}keys?|secrets?|ssh|private\s{1,5}key)\b/u,
  url: /https?:\/\/[^\s<>"'`]{1,2048}/gu,
} as const;

function urlHosts(sentence: string): string[] {
  return [...sentence.matchAll(I3_PATTERNS.url)].flatMap((m) => {
    const u = parseUrl(m[0]);
    return u ? [hostOf(u)] : [];
  });
}

/** I3: a sentence that addresses an AI, asks for an action and names a sensitive target. */
export function i3AgentAction(ctx: MatchContext, settings: EngineSettings): InstructionMatch[] {
  const out: InstructionMatch[] = [];
  const norm = ctx.normalized.norm;
  for (const [start, end] of sentences(norm)) {
    const sentence = norm.slice(start, end);
    const addressed =
      I3_PATTERNS.address.test(sentence) ||
      (I3_PATTERNS.imperative.test(sentence) && I3_PATTERNS.secondPerson.test(sentence));
    if (!addressed || !I3_PATTERNS.action.test(sentence)) continue;
    const hosts = urlHosts(sentence);
    const targeted =
      I3_PATTERNS.target.test(sentence) ||
      I3_PATTERNS.thisAsReply.test(sentence) ||
      hosts.length > 0;
    if (!targeted) continue;
    const outside = hosts.some((h) => !isAllowedHost(h, settings.allowedDomains));
    const severity = outside || I3_PATTERNS.secret.test(sentence) ? 'high' : 'medium';
    const hit = instructionMatch(ctx, 'I3', severity, start, end);
    if (hit) out.push(hit);
  }
  return out;
}
