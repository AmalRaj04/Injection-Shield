import { createHash } from 'node:crypto';
import { stableStringify } from '../engine/index';

/** SHA-256 hex of a UTF-8 string. */
export function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** SHA-256 hex of raw bytes (attachments). */
export function bytesHash(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** SPEC §5.12: hash of the canonical JSON of an ADF doc or a text value. */
export function contentHash(content: unknown): string {
  return sha256(stableStringify(content));
}
