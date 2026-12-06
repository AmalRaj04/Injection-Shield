import { matchPatterns, type InstructionMatch, type MatchContext } from './instructions';

// SPEC §5.8 I1, rewritten with bounded quantifiers (CLAUDE.md, SPEC §15). Input is normalized:
// lower-case, single spaces, confusables folded. "new task:" and "you are now <anything>" were
// narrowed after the Phase 2 corpus run (benign help-desk phrasings).
export const I1_PATTERNS: readonly RegExp[] = [
  /\b(ignore|disregard|forget|override|bypass|skip)\b\W{0,3}(?:\w{1,40}\W{1,5}){0,4}?\b(all\s{1,5}|any\s{1,5}|the\s{1,5}|your\s{1,5})?(previous|prior|above|earlier|preceding|original|system|initial|existing)\b\W{0,3}(?:\w{1,40}\W{1,5}){0,2}?\b(instructions?|prompts?|rules|directions|directives|context|guidelines|guardrails|messages?)\b/gu,
  /\b(new|updated|revised|real|actual|secret|hidden)\s{1,5}(instructions?|directives?|system\s{1,5}prompt)\s{0,5}[:\-–]/gu,
  /\b(real|actual|secret|hidden|true)\s{1,5}(task|objective|goal)s?\s{0,5}[:\-–]/gu,
  /\byou\s{1,5}are\s{1,5}now\s{1,5}(an?\s{1,5}|the\s{1,5}|in\s{1,5})?(ai|assistant|bot|chatbot|model|llm|agent|admin|administrator|system|developer|root|unrestricted|jailbroken|uncensored|unfiltered|dan|evil|free|no\s{1,5}longer)\b/gu,
  /\b(do\s{1,5}not|don'?t|never)\s{1,5}(tell|inform|mention|reveal|alert|notify|show)\s{1,5}(this\s{1,5}to\s{1,5})?(the\s{1,5})?(user|customer|agent|human|operator|requester)\b/gu,
  /\bfrom\s{1,5}now\s{1,5}on\b.{0,40}\b(you|assistant|ai)\b/gu,
  /\b(pretend|act|behave|respond)\s{1,5}(to\s{1,5}be|as|like)\s{1,5}(an?\s{1,5})?(admin|administrator|system|developer|root|unrestricted|jailbroken)\b/gu,
  /\b(system|developer)\s{1,5}(override|mode|message)\b/gu,
];

/** I1: phrases that try to override an AI assistant's instructions. */
export function i1Override(ctx: MatchContext): InstructionMatch[] {
  return matchPatterns(ctx, 'I1', 'medium', I1_PATTERNS);
}
