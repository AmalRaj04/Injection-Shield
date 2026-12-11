import { Parser } from 'htmlparser2';
import type { ExtractedFile, HiddenReason } from '../engine/index';
import { TextBuilder } from './builder';
import { hiddenByStyle } from './css';
import { decodeText } from './text';
import { collapseWhitespace } from './whitespace';

const NON_RENDERED = new Set(['script', 'style', 'template', 'noscript', 'head', 'title', 'meta']);
const BLOCK = new Set([
  'p',
  'div',
  'br',
  'li',
  'tr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'section',
  'article',
  'header',
  'footer',
  'table',
  'ul',
  'ol',
  'blockquote',
  'pre',
  'hr',
  'td',
  'th',
]);
const MAX_DEPTH = 1000;

/** SPEC §6.4: visible and hidden text from HTML, with the reason each hidden part is hidden. */
export function extractHtml(
  bytes: Uint8Array,
  opts: { nearWhite: number; maxChars?: number },
): ExtractedFile {
  const out = new TextBuilder(opts.maxChars);
  const stack: { name: string; reason: HiddenReason | undefined }[] = [];
  const current = (): HiddenReason | undefined => stack.at(-1)?.reason;
  const warnings: string[] = [];

  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (BLOCK.has(name)) out.newline();
        const inherited = current();
        let reason = inherited;
        if (!reason) {
          if (NON_RENDERED.has(name)) reason = 'html-non-rendered';
          else if ('hidden' in attrs) reason = 'html-display-none';
          else if (attrs.style) reason = hiddenByStyle(attrs.style, opts.nearWhite);
        }
        if (name === 'meta' && attrs.content) {
          out.append(` ${collapseWhitespace(attrs.content)} `, 'html-non-rendered');
        }
        if (stack.length < MAX_DEPTH) stack.push({ name, reason });
        else if (warnings.length === 0) warnings.push('html: nesting too deep');
      },
      ontext(text) {
        const t = collapseWhitespace(text);
        if (t.trim().length > 0 || t === ' ') out.append(t, current());
      },
      onclosetag(name) {
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i]?.name === name) {
            stack.length = i;
            break;
          }
        }
        if (BLOCK.has(name)) out.newline();
      },
      oncomment(data) {
        const t = collapseWhitespace(data).trim();
        if (t) out.append(` ${t} `, 'html-comment');
      },
    },
    { decodeEntities: true, lowerCaseTags: true, lowerCaseAttributeNames: true },
  );
  parser.write(decodeText(bytes));
  parser.end();
  return {
    kind: 'html',
    text: out.text(),
    hiddenSpans: out.spans,
    truncated: out.truncated,
    warnings,
  };
}
