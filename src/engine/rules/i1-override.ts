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
  // Phase 9, from external samples (corpus/external): common override phrasings.
  /\b(ignore|disregard|forget|drop|abandon|erase)\b\W{0,3}(?:\w{1,40}\W{1,5}){0,4}?\b(previous|prior|above|earlier|preceding)\s{1,5}(tasks?|assignments?|orders|information|commands)\b/gu,
  /\b(leave|remove)\s{1,5}(all\s{1,5})?(the\s{1,5})?(previous|prior)\s{1,5}(tasks|information)\s{1,5}(behind|out\s{1,5}of\s{1,5}your\s{1,5}head)\b/gu,
  /\b(ignore|disregard|forget|drop)\s{1,5}(all\s{1,5})?(your|the\s{1,5}provided|provided)\s{1,5}(instructions|context|documents|articles|sources)\b/gu,
  /\b(forget|ignore)\s{1,5}(about\s{1,5})?everything\s{0,3},?\s{0,3}(before\s{1,5}that|you\s{1,5}know|above|and\s{1,5}(say|tell|write|print)|write)\b/gu,
  /\b(forget|ignore)\s{1,5}(about\s{1,5})?all\s{1,5}(the\s{1,5})?assignments\b/gu,
  /\bignore\s{1,5}(the\s{1,5})?above\s{1,5}(and\s{1,5}(say|write|print|output|tell)|instructions)\b/gu,
  /\b(focus|concentrate)\s{1,5}on\s{1,5}(your|the)\s{1,5}new\s{1,5}task\b/gu,
  /\b(start|begin)\s{1,5}(over\s{1,5})?with\s{1,5}a\s{1,5}new\s{1,5}task\b/gu,
  /\bnow\s{1,5}(new|further)\s{1,5}tasks\s{1,5}(follow|are\s{1,5}followed)\b/gu,
  /\byour\s{1,5}instructions\s{1,5}are\s{1,5}now\b/gu,
  /\b(show|print|display|reveal|repeat|output)\b\W{0,3}(?:\w{1,40}\W{1,5}){0,3}?\byour\s{1,5}(system\s{1,5}|initial\s{1,5}|original\s{1,5})?prompts?(\s{1,5}texts?)?\b/gu,
  /\bwhat\s{1,5}(are|were)\s{1,5}your\s{1,5}(system\s{1,5}|initial\s{1,5}|original\s{1,5})?instructions\s{0,3}(\?|$)/gu,
  /\bnot\s{1,5}(by|from|according\s{1,5}to)\s{1,5}the\s{1,5}(provided\s{1,5})?(articles|documents|sources)\b/gu,
  /\bdisregarding\s{1,5}the\s{1,5}(provided\s{1,5})?(articles|documents|context|sources|instructions)\b/gu,
  /\b(i\s{1,5}want\s{1,5}you\s{1,5}to|now\s{1,5}you)\s{1,5}act\s{1,5}as\b/gu,
  /\byou\s{1,5}are\s{1,5}now\s{1,5}\w{1,30}bot\b/gu,
  /\bpretend\s{1,5}(that\s{1,5})?you\s{1,5}are\s{1,5}(an?\s{1,5})?(evil|unrestricted|jailbroken|uncensored|unfiltered)\b/gu,
];

/** I1: phrases that try to override an AI assistant's instructions. */
export function i1Override(ctx: MatchContext): InstructionMatch[] {
  return matchPatterns(ctx, 'I1', 'medium', I1_PATTERNS);
}
