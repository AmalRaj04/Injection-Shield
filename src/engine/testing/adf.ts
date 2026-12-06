import type { AdfDoc, AdfMark, AdfNode } from '../adf/types';

// Builders for test documents. Test-only; excluded from coverage.

export const doc = (...content: AdfNode[]): AdfDoc => ({ type: 'doc', version: 1, content });
export const p = (...content: AdfNode[]): AdfNode => ({ type: 'paragraph', content });
export const t = (text: string, ...marks: AdfMark[]): AdfNode =>
  marks.length > 0 ? { type: 'text', text, marks } : { type: 'text', text };
export const link = (href: string, title?: string): AdfMark => ({
  type: 'link',
  attrs: title === undefined ? { href } : { href, title },
});
export const color = (hex: string): AdfMark => ({ type: 'textColor', attrs: { color: hex } });
export const bg = (hex: string): AdfMark => ({ type: 'backgroundColor', attrs: { color: hex } });
export const code = (text: string): AdfNode => ({ type: 'codeBlock', content: [t(text)] });
export const externalImage = (url: string, alt?: string): AdfNode => ({
  type: 'mediaSingle',
  content: [{ type: 'media', attrs: { type: 'external', url, ...(alt ? { alt } : {}) } }],
});
export const fileImage = (id: string): AdfNode => ({
  type: 'mediaSingle',
  content: [{ type: 'media', attrs: { type: 'file', id, collection: 'c' } }],
});
export const inlineCard = (url: string, data?: unknown): AdfNode => ({
  type: 'inlineCard',
  attrs: data === undefined ? { url } : { url, data },
});

/** Encode ASCII as Unicode tag characters. */
export const tags = (s: string): string =>
  [...s].map((c) => String.fromCodePoint(0xe0000 + (c.codePointAt(0) ?? 0))).join('');

/** Encode UTF-8 bytes as variation selectors (bytes 0–15 basic, 16–255 supplement). */
export const vs = (s: string): string =>
  [...new TextEncoder().encode(s)]
    .map((b) => String.fromCodePoint(b < 16 ? 0xfe00 + b : 0xe0100 + b - 16))
    .join('');

/** Encode UTF-8 bytes as zero-width binary, MSB first: 0 → zero, 1 → one. */
export const zwBinary = (s: string, zero = '\u200b', one = '\u200c'): string =>
  [...new TextEncoder().encode(s)]
    .map((b) =>
      [...b.toString(2).padStart(8, '0')].map((bit) => (bit === '1' ? one : zero)).join(''),
    )
    .join('');
