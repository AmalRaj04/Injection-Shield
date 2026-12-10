/** Collapses runs of whitespace to one space (no regex, linear time). */
export function collapseWhitespace(s: string): string {
  let out = '';
  let space = false;
  for (const ch of s) {
    const ws = ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t' || ch === '\f';
    if (ws) {
      space = true;
      continue;
    }
    if (space) out += ' ';
    space = false;
    out += ch;
  }
  if (space) out += ' ';
  return out;
}
