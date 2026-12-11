import type { HiddenReason, HiddenSpan } from '../engine/index';

export const MAX_TEXT_CHARS = 2_000_000;

/** Accumulates extracted text and hidden spans, stopping at a character cap. */
export class TextBuilder {
  private parts: string[] = [];
  private length = 0;
  readonly spans: HiddenSpan[] = [];
  truncated = false;

  constructor(private readonly maxChars: number = MAX_TEXT_CHARS) {}

  get full(): boolean {
    return this.truncated;
  }

  /** Appends text; a reason marks it hidden. Returns false once the cap is reached. */
  append(text: string, reason?: HiddenReason, page?: number): boolean {
    if (this.truncated) return false;
    if (text.length === 0) return true;
    let piece = text;
    if (this.length + piece.length > this.maxChars) {
      piece = piece.slice(0, this.maxChars - this.length);
      const last = piece.charCodeAt(piece.length - 1);
      if (last >= 0xd800 && last <= 0xdbff) piece = piece.slice(0, -1);
      this.truncated = true;
    }
    if (reason && piece.length > 0) {
      const span: HiddenSpan = { start: this.length, end: this.length + piece.length, reason };
      if (page !== undefined) span.page = page;
      const prev = this.spans.at(-1);
      if (prev && prev.end === span.start && prev.reason === reason && prev.page === span.page) {
        prev.end = span.end;
      } else {
        this.spans.push(span);
      }
    }
    this.parts.push(piece);
    this.length += piece.length;
    return !this.truncated;
  }

  /** Adds a line break unless the text is empty or already ends with one. */
  newline(): void {
    const last = this.parts.at(-1);
    if (last !== undefined && !last.endsWith('\n')) this.append('\n');
  }

  text(): string {
    return this.parts.join('');
  }
}
