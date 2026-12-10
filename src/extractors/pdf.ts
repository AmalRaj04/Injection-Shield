import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import type { ExtractedFile, HiddenReason } from '../engine/index';
import { luminance, parseHex } from '../engine/rules/h6-hidden-style';
import { TextBuilder } from './builder';

export const MAX_PDF_PAGES = 50;
/** V-9: a 50-page PDF gave 16.6 M characters; keep memory and scan time bounded. */
export const MAX_PDF_CHARS = 500_000;

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export interface PdfOptions {
  nearWhite: number;
  tinyFontPt: number;
  /** Epoch ms after which no further pages are read (`truncated`). */
  deadline: number;
  now: () => number;
  maxPages?: number;
  maxChars?: number;
}

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4],
    m[4] * n[1] + m[5] * n[3] + n[5],
  ];
}

function toMatrix(v: unknown): Matrix | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<number, unknown>;
  const m = [0, 1, 2, 3, 4, 5].map((i) => o[i]);
  return m.every((x) => typeof x === 'number' && Number.isFinite(x)) ? (m as Matrix) : undefined;
}

const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

interface GState {
  ctm: Matrix;
  renderMode: number;
  fill: string;
  fontSize: number;
  leading: number;
}

function reasonFor(
  st: GState,
  tm: Matrix,
  view: number[],
  opts: PdfOptions,
): HiddenReason | undefined {
  if (st.renderMode === 3 || st.renderMode === 7) return 'pdf-render-invisible';
  const rgb = parseHex(st.fill);
  // v1 simplification (SPEC §6.2): assumes a white page under the text.
  if (rgb && luminance(rgb) >= opts.nearWhite) return 'pdf-near-white';
  const m = multiply(tm, st.ctm);
  const size = st.fontSize * Math.hypot(tm[0], tm[1]) * Math.hypot(st.ctm[0], st.ctm[1]);
  if (size > 0 && size < opts.tinyFontPt) return 'pdf-tiny-font';
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = view;
  const [x, y] = [m[4], m[5]];
  if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) return 'pdf-off-page';
  return undefined;
}

function glyphText(glyphs: unknown): string {
  if (!Array.isArray(glyphs)) return '';
  let s = '';
  for (const g of glyphs) {
    if (typeof g === 'number') {
      if (g < -200) s += ' ';
    } else if (typeof g === 'object' && g !== null) {
      const u = (g as { unicode?: unknown }).unicode;
      if (typeof u === 'string') s += u;
    }
  }
  return s;
}

/** SPEC §6.2: text from a PDF's operator lists, with invisible, white, tiny and off-page runs.
 * pdf.js takes ownership of `bytes` (the buffer is detached); pass a copy to reuse it. */
export async function extractPdf(bytes: Uint8Array, opts: PdfOptions): Promise<ExtractedFile> {
  const pdfjs = await getResolvedPDFJS();
  const OPS = pdfjs.OPS;
  const doc = await getDocumentProxy(bytes);
  const out = new TextBuilder(Math.min(opts.maxChars ?? MAX_PDF_CHARS, MAX_PDF_CHARS));
  const warnings: string[] = [];
  const pageCount = Math.min(doc.numPages, opts.maxPages ?? MAX_PDF_PAGES);
  let truncated = doc.numPages > pageCount;
  try {
    for (let p = 1; p <= pageCount && !out.full; p++) {
      if (opts.now() > opts.deadline) {
        truncated = true;
        warnings.push('pdf: time budget reached');
        break;
      }
      const page = await doc.getPage(p);
      const view = page.view;
      let ops: { fnArray: number[]; argsArray: unknown[] } | undefined;
      try {
        ops = await page.getOperatorList();
      } catch {
        if (!warnings.includes('pdf: operator list unavailable'))
          warnings.push('pdf: operator list unavailable');
      }
      if (ops) {
        let st: GState = { ctm: IDENTITY, renderMode: 0, fill: '#000000', fontSize: 0, leading: 0 };
        const stack: GState[] = [];
        let tm: Matrix = IDENTITY;
        let line: Matrix = IDENTITY;
        let lastY: number | undefined;
        const move = (tx: number, ty: number): void => {
          line = multiply([1, 0, 0, 1, tx, ty], line);
          tm = line;
        };
        for (let i = 0; i < ops.fnArray.length && !out.full; i++) {
          const fn = ops.fnArray[i];
          const args = ops.argsArray[i] as unknown[] | null;
          const a0 = args?.[0];
          switch (fn) {
            case OPS.save:
              if (stack.length < 100) stack.push({ ...st });
              break;
            case OPS.restore:
              st = stack.pop() ?? st;
              break;
            case OPS.transform: {
              const m = toMatrix(args);
              if (m) st = { ...st, ctm: multiply(m, st.ctm) };
              break;
            }
            case OPS.beginText:
              tm = IDENTITY;
              line = IDENTITY;
              break;
            case OPS.setTextRenderingMode:
              st = { ...st, renderMode: num(a0) };
              break;
            case OPS.setFillRGBColor:
              if (typeof a0 === 'string') st = { ...st, fill: a0 };
              break;
            case OPS.setFont:
              st = { ...st, fontSize: Math.abs(num(args?.[1])) };
              break;
            case OPS.setLeading:
              st = { ...st, leading: num(a0) };
              break;
            case OPS.setTextMatrix: {
              const m = toMatrix(a0) ?? toMatrix(args);
              if (m) {
                tm = m;
                line = m;
              }
              break;
            }
            case OPS.moveText:
              move(num(a0), num(args?.[1]));
              break;
            case OPS.setLeadingMoveText:
              st = { ...st, leading: -num(args?.[1]) };
              move(num(a0), num(args?.[1]));
              break;
            case OPS.nextLine:
              move(0, -st.leading);
              break;
            case OPS.nextLineShowText:
            case OPS.nextLineSetSpacingShowText:
            case OPS.showText:
            case OPS.showSpacedText: {
              const nextLine = fn === OPS.nextLineShowText || fn === OPS.nextLineSetSpacingShowText;
              if (nextLine) move(0, -st.leading);
              const glyphs = fn === OPS.nextLineSetSpacingShowText ? args?.[2] : a0;
              const text = glyphText(glyphs);
              if (!text) break;
              const y = multiply(tm, st.ctm)[5];
              if (lastY !== undefined && Math.abs(y - lastY) > Math.max(st.fontSize, 1) * 0.5)
                out.newline();
              else if (lastY !== undefined) out.append(' ');
              lastY = y;
              out.append(text, reasonFor(st, tm, view, opts), p);
              break;
            }
          }
        }
      } else {
        const content = await page.getTextContent();
        for (const item of content.items) {
          if (!('str' in item) || !item.str) continue;
          const t = toMatrix(item.transform) ?? IDENTITY;
          const st: GState = {
            ctm: IDENTITY,
            renderMode: 0,
            fill: '#000000',
            fontSize: 1,
            leading: 0,
          };
          out.append(`${item.str} `, reasonFor(st, t, view, { ...opts, nearWhite: 2 }), p);
        }
      }
      out.newline();
      page.cleanup();
    }
  } finally {
    await doc.loadingTask.destroy();
  }
  return {
    kind: 'pdf',
    text: out.text(),
    hiddenSpans: out.spans,
    pages: doc.numPages,
    truncated: truncated || out.truncated,
    warnings,
  };
}
