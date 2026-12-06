import { isInvisible } from '../../src/engine/unicode/sets';

// Pretty JSON where every code point the engine treats as invisible (plus control and line
// separators) is written as a \u escape, so committed fixtures never hide characters from reviewers.

const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]/u;

function escapeUnits(ch: string): string {
  let out = '';
  for (let i = 0; i < ch.length; i++) out += `\\u${ch.charCodeAt(i).toString(16).padStart(4, '0')}`;
  return out;
}

export function toFixtureJson(value: unknown): string {
  let out = '';
  for (const ch of JSON.stringify(value, null, 2)) {
    const cp = ch.codePointAt(0) ?? 0;
    const hidden = ch !== '\n' && (CONTROL.test(ch) || (cp >= 0x80 && isInvisible(cp)));
    out += hidden ? escapeUnits(ch) : ch;
  }
  return `${out}\n`;
}
