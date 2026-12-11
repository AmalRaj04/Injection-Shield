import type { ExtractedFile, Thresholds } from '../engine/index';
import type { FileKind } from './detect';
import { extractDocx } from './docx';
import { extractHtml } from './html';
import { extractPdf } from './pdf';
import { extractText } from './text';

export { detectKind, type FileKind } from './detect';
export { DocxTooLargeError } from './docx';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export interface ExtractOptions {
  thresholds: Pick<Thresholds, 'nearWhiteLuminance' | 'tinyFontPt' | 'hiddenAttrLongChars'>;
  deadline: number;
  now: () => number;
}

/** SPEC §6: dispatches to the extractor for `kind`. */
export async function extract(
  kind: FileKind,
  bytes: Uint8Array,
  opts: ExtractOptions,
): Promise<ExtractedFile> {
  const t = opts.thresholds;
  switch (kind) {
    case 'pdf':
      return extractPdf(bytes, {
        nearWhite: t.nearWhiteLuminance,
        tinyFontPt: t.tinyFontPt,
        deadline: opts.deadline,
        now: opts.now,
      });
    case 'docx':
      return extractDocx(bytes, {
        nearWhite: t.nearWhiteLuminance,
        tinyFontPt: t.tinyFontPt,
        longPropertyChars: t.hiddenAttrLongChars,
      });
    case 'html':
      return extractHtml(bytes, { nearWhite: t.nearWhiteLuminance });
    case 'text':
      return extractText(bytes);
  }
}
