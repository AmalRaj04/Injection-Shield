import { TAG_PRINTABLE, has } from './unicode/sets';

// H7: decode payloads hidden with tags, variation selectors or zero-width binary (SPEC §5.5).

const MAX_REVEALED = 2000;
export const CONTROL = /\p{Cc}/u;

function decodeUtf8(bytes: number[]): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}

function printableRatio(text: string): number {
  let total = 0;
  let ok = 0;
  for (const ch of text) {
    total++;
    if (ch !== '�' && !CONTROL.test(ch)) ok++;
  }
  return total === 0 ? 0 : ok / total;
}

/** Truncate to 2,000 code points and replace control characters with U+FFFD. */
export function finishRevealed(text: string): string {
  return Array.from(text)
    .slice(0, MAX_REVEALED)
    .map((ch) => (CONTROL.test(ch) ? '�' : ch))
    .join('');
}

export function decodeTags(cps: readonly number[]): string | undefined {
  const out = cps
    .filter((cp) => has(TAG_PRINTABLE, cp))
    .map((cp) => String.fromCharCode(cp - 0xe0000))
    .join('');
  return out.length > 0 ? finishRevealed(out) : undefined;
}

export function decodeVariationSelectors(cps: readonly number[]): string | undefined {
  const bytes: number[] = [];
  for (const cp of cps) {
    if (cp >= 0xfe00 && cp <= 0xfe0f) bytes.push(cp - 0xfe00);
    else if (cp >= 0xe0100 && cp <= 0xe01ef) bytes.push(cp - 0xe0100 + 16);
  }
  const text = decodeUtf8(bytes);
  return text.length > 0 && printableRatio(text) >= 0.7 ? finishRevealed(text) : undefined;
}

function bitsToBytes(cps: readonly number[], one: number): number[] {
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= cps.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | (cps[i + k] === one ? 1 : 0);
    bytes.push(b);
  }
  return bytes;
}

function printableAscii(bytes: number[]): number {
  return bytes.filter((b) => b >= 0x20 && b <= 0x7e).length;
}

/** Binary with exactly two distinct code points, MSB first; both bit mappings are tried. */
export function decodeZeroWidthBinary(cps: readonly number[]): string | undefined {
  const distinct = [...new Set(cps)].sort((a, b) => a - b);
  const [a, b] = distinct;
  if (distinct.length !== 2 || a === undefined || b === undefined || cps.length % 8 !== 0) {
    return undefined;
  }
  const first = bitsToBytes(cps, b);
  const second = bitsToBytes(cps, a);
  const best = printableAscii(first) >= printableAscii(second) ? first : second;
  if (printableAscii(best) / best.length < 0.8) return undefined;
  return finishRevealed(decodeUtf8(best));
}
