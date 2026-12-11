import type { ExtractedFile } from '../engine/index';
import { TextBuilder } from './builder';

/** Decodes bytes: BOM-marked UTF-8 / UTF-16, otherwise lenient UTF-8. */
export function decodeText(bytes: Uint8Array): string {
  const [a, b, c] = [bytes[0], bytes[1], bytes[2]];
  if (a === 0xef && b === 0xbb && c === 0xbf)
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (a === 0xfe && b === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/** SPEC §6.5: plain text has no hidden spans; the Unicode rules catch invisible characters. */
export function extractText(bytes: Uint8Array, maxChars?: number): ExtractedFile {
  const out = new TextBuilder(maxChars);
  out.append(decodeText(bytes));
  return {
    kind: 'text',
    text: out.text(),
    hiddenSpans: [],
    truncated: out.truncated,
    warnings: [],
  };
}
