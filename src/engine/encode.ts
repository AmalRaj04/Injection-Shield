// Encoders for demo and test content (the inverse of the H1/H3 decoders). Pure.

/** ASCII as invisible Unicode tag characters (U+E0000 + code point). */
export function encodeTags(s: string): string {
  return [...s].map((c) => String.fromCodePoint(0xe0000 + (c.codePointAt(0) ?? 0))).join('');
}

/** UTF-8 bytes as zero-width binary, MSB first: 0 → `zero`, 1 → `one`. */
export function encodeZeroWidthBinary(s: string, zero = '​', one = '‌'): string {
  return [...new TextEncoder().encode(s)]
    .map((b) =>
      [...b.toString(2).padStart(8, '0')].map((bit) => (bit === '1' ? one : zero)).join(''),
    )
    .join('');
}
