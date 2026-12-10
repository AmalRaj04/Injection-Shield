import type { ExtractedFile } from '../engine/index';

export type FileKind = Exclude<ExtractedFile['kind'], 'eml'>;

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const TEXT_EXT = new Set(['txt', 'md', 'csv', 'json', 'log', 'xml', 'yaml', 'yml']);

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot < 0 ? '' : filename.slice(dot + 1).toLowerCase();
}

/** SPEC §6.1: the extractor for a file, or undefined when it is not supported. */
export function detectKind(mimeType: string | undefined, filename: string): FileKind | undefined {
  const mime = (mimeType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const ext = extensionOf(filename);
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime === DOCX_MIME || ext === 'docx') return 'docx';
  if (mime === 'text/html' || ext === 'html' || ext === 'htm') return 'html';
  if (mime.startsWith('text/') || mime === 'application/json' || TEXT_EXT.has(ext)) return 'text';
  return undefined;
}
