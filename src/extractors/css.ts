import type { HiddenReason } from '../engine/index';
import { luminance, parseHex } from '../engine/rules/h6-hidden-style';

const MAX_DECLARATIONS = 100;
export const LIST_SEPARATOR = /[\s,]{1,10}/;

/** Inline `style` declarations as lower-case property → value (no regex, bounded). */
export function parseStyle(style: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const decl of style.slice(0, 10_000).split(';').slice(0, MAX_DECLARATIONS)) {
    const colon = decl.indexOf(':');
    if (colon < 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const value = decl
      .slice(colon + 1)
      .replace('!important', '')
      .trim()
      .toLowerCase();
    if (prop) out.set(prop, value);
  }
  return out;
}

const isZero = (v: string | undefined): boolean => {
  if (v === undefined) return false;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n === 0;
};

/** Parses `rgb()/rgba()` with simple comma or space separators. */
function parseRgbFunc(v: string): { rgb: [number, number, number]; alpha: number } | null {
  if (!v.startsWith('rgb')) return null;
  const open = v.indexOf('(');
  const close = v.indexOf(')', open);
  if (open < 0 || close < 0) return null;
  const parts = v
    .slice(open + 1, close)
    .replace('/', ' ')
    .split(LIST_SEPARATOR)
    .filter((p) => p.length > 0)
    .slice(0, 4);
  const nums = parts.map((p) =>
    p.endsWith('%') ? (Number.parseFloat(p) / 100) * 255 : Number.parseFloat(p),
  );
  const [r, g, b] = nums;
  if (
    r === undefined ||
    g === undefined ||
    b === undefined ||
    nums.some((n) => !Number.isFinite(n))
  )
    return null;
  const a = parts[3];
  const alpha =
    a === undefined ? 1 : a.endsWith('%') ? Number.parseFloat(a) / 100 : Number(nums[3]);
  return { rgb: [r, g, b], alpha };
}

/** True for a text colour people cannot see on a white page. */
export function isInvisibleColor(value: string, nearWhite: number): boolean {
  if (value === 'white' || value === 'transparent') return true;
  const hex = parseHex(value);
  if (hex) return luminance(hex) >= nearWhite;
  const fn = parseRgbFunc(value);
  if (!fn) return false;
  return fn.alpha === 0 || luminance(fn.rgb) >= nearWhite;
}

/** SPEC §6.4: the reason an inline style hides its element, if any. */
export function hiddenByStyle(style: string, nearWhite: number): HiddenReason | undefined {
  const d = parseStyle(style);
  if (d.get('display') === 'none') return 'html-display-none';
  if (d.get('visibility') === 'hidden') return 'html-visibility-hidden';
  if (isZero(d.get('opacity')) || isZero(d.get('font-size'))) return 'html-zero-size';
  const clipped = d.get('overflow') === 'hidden';
  if (clipped && (isZero(d.get('height')) || isZero(d.get('width')))) return 'html-zero-size';
  const clip = d.get('clip') ?? d.get('clip-path');
  if (clip !== undefined && clip !== 'auto' && clip !== 'none') return 'html-zero-size';
  const color = d.get('color');
  if (color !== undefined && isInvisibleColor(color, nearWhite)) return 'html-near-white';
  return undefined;
}
