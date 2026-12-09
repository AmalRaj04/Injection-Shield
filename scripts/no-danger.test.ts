import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// AC-U2-3: no raw-HTML rendering anywhere in source.
const ROOT = join(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', 'dist', 'coverage', '.git', '.forge', 'spike-out']);
const BANNED = ['dangerously', 'SetInnerHTML'].join('');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    if (SKIP.has(f)) return [];
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|tsx|js)$/.test(f) ? [p] : [];
  });
}

describe('no raw HTML rendering', () => {
  it('no source file uses the raw-HTML React prop', () => {
    const hits = ['src', 'static', 'scripts']
      .flatMap((d) => sources(join(ROOT, d)))
      .filter((f) => readFileSync(f, 'utf8').includes(BANNED));
    expect(hits).toEqual([]);
  });
});
