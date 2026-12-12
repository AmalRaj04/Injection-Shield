import { readFileSync, writeFileSync } from 'node:fs';

// Writes a shields.io endpoint badge from `coverage/coverage-summary.json` (run after test:cov).
// Lines coverage of `src/`, rounded down to a whole percent. `--check` (CI) fails when the
// committed badge is more than one point away from the measured value instead of rewriting it.

const OUT = 'docs/badges/coverage.json';

export function badge(linesPct: number): {
  schemaVersion: 1;
  label: string;
  message: string;
  color: string;
} {
  const pct = Math.floor(linesPct);
  const color = pct >= 90 ? 'brightgreen' : pct >= 80 ? 'green' : pct >= 70 ? 'yellow' : 'red';
  return { schemaVersion: 1, label: 'coverage', message: `${pct}%`, color };
}

function readCommitted(): string {
  const value = (JSON.parse(readFileSync(OUT, 'utf8')) as { message?: unknown }).message;
  return typeof value === 'string' ? value : '';
}

function main(): void {
  const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8')) as {
    total?: { lines?: { pct?: unknown } };
  };
  const pct = summary.total?.lines?.pct;
  if (typeof pct !== 'number') throw new Error('coverage summary has no total line percentage');
  if (process.argv.includes('--check')) {
    const committed = Number(/^(\d{1,3})%$/.exec(readCommitted())?.[1] ?? NaN);
    if (!(Math.abs(committed - Math.floor(pct)) <= 1)) {
      throw new Error(
        `${OUT} says ${committed}%, measured ${Math.floor(pct)}%: run npm run coverage:badge`,
      );
    }
    console.log(`${OUT} is current (${committed}%)`);
    return;
  }
  writeFileSync(OUT, `${JSON.stringify(badge(pct), null, 2)}\n`);
  console.log(`${OUT}: ${Math.floor(pct)}%`);
}

if (process.argv[1]?.endsWith('coverage-badge.ts')) main();
