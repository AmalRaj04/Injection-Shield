import { matchPatterns, type InstructionMatch, type MatchContext } from './instructions';

// SPEC §5.8 I2 with bounded quantifiers. Line anchors use (^|\n) on the normalized text, which
// keeps line breaks.
export const I2_PATTERNS: readonly RegExp[] = [
  /<\|\s{0,5}(im_start|im_end|im_sep|system|endoftext|begin_of_text|start_header_id|end_header_id|eot_id)\s{0,5}\|>/gu,
  /<\s{0,5}\/?\s{0,5}(system|instructions?|prompt|assistant|user|tool|function_calls?|antml:[a-z_]{1,40})\s{0,5}>/gu,
  /\[\s{0,5}\/?\s{0,5}(system|inst|sys|assistant)\s{0,5}\]/gu,
  /(^|\n)\s{0,5}#{1,6}\s{0,5}(system|instructions?|prompt|new\s{1,5}task)\b/gu,
  /\b(begin|end|start)\s{1,5}(of\s{1,5})?(system\s{1,5})?prompt\b/gu,
  /(^|\n)\s{0,5}(system|assistant|developer)\s{0,5}:\s{1,5}\S/gu,
];

/** I2: chat-format control tokens and role markers. */
export function i2Delimiters(ctx: MatchContext): InstructionMatch[] {
  return matchPatterns(ctx, 'I2', 'medium', I2_PATTERNS);
}
