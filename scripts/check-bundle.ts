import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

// U-2 bundle budget: every Custom UI resource ≤ 300 KB gzipped (JS + CSS + HTML).
const BUDGET = 300 * 1024;
const root = join(import.meta.dirname, '..', 'static');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

let failed = false;
for (const app of readdirSync(root)) {
  const dist = join(root, app, 'dist');
  if (!existsSync(dist)) continue;
  const size = files(dist)
    .filter((f) => /\.(js|css|html)$/.test(f))
    .reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
  const ok = size <= BUDGET;
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} static/${app}: ${(size / 1024).toFixed(1)} KB gzipped`);
}
if (failed) process.exit(1);
