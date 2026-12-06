import type { AdfMark } from '../adf/types';
import type { Finding, HiddenSpan, TextUnit, Thresholds } from '../types';
import { makeFinding } from './registry';

type Rgb = [number, number, number];

export const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHex(color: unknown): Rgb | null {
  if (typeof color !== 'string') return null;
  const m = HEX.exec(color.trim());
  const hex = m?.[1];
  if (!hex) return null;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
}

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function toLab([r, g, b]: Rgb): Rgb {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
  const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;
  const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** CIE76 colour difference. */
export function deltaE(a: Rgb, b: Rgb): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function markColor(marks: readonly AdfMark[] | undefined, type: string): Rgb | null {
  const mark = marks?.find((m) => m.type === type);
  return parseHex(mark?.attrs?.color);
}

/** Near-white text, or text coloured the same as its own highlight. */
export function isHiddenStyle(marks: readonly AdfMark[] | undefined, t: Thresholds): boolean {
  const fg = markColor(marks, 'textColor');
  if (!fg) return false;
  if (luminance(fg) >= t.nearWhiteLuminance) return true;
  const bg = markColor(marks, 'backgroundColor');
  return bg !== null && deltaE(fg, bg) < 5;
}

/** H6 for ADF: whole text units styled to be invisible. */
export function h6Adf(units: readonly TextUnit[], t: Thresholds): Finding[] {
  return units
    .filter((u) => u.loc.kind === 'text' && isHiddenStyle(u.marks, t))
    .map((u) =>
      makeFinding({
        ruleId: 'H6',
        severity: 'high',
        unitIndex: u.index,
        start: 0,
        end: u.text.length,
        neutralizable: true,
      }),
    );
}

/** H6 for files: spans the extractor found hidden. Files are never modified. */
export function h6File(spans: readonly HiddenSpan[], unitIndex: number): Finding[] {
  return spans
    .filter((s) => s.end > s.start)
    .map((s) =>
      makeFinding({
        ruleId: 'H6',
        severity: 'high',
        unitIndex,
        start: s.start,
        end: s.end,
        neutralizable: false,
      }),
    );
}
