import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allFixtures } from './corpus/all';
import { toFixtureJson } from './corpus/json';
import { SET_DIRS, type FixtureSet } from './corpus/types';

// Regenerates corpus/{attacks,benign,tricky}/*.json from scripts/corpus/*.ts.

const CORPUS = join(import.meta.dirname, '..', 'corpus');

const all = allFixtures();
const SETS: FixtureSet[] = ['attack', 'benign', 'tricky'];

for (const set of SETS) {
  const fixtures = all[set];
  const dir = join(CORPUS, SET_DIRS[set]);
  mkdirSync(dir, { recursive: true });
  for (const file of readdirSync(dir)) if (file.endsWith('.json')) rmSync(join(dir, file));
  for (const f of fixtures) writeFileSync(join(dir, `${f.id}.json`), toFixtureJson(f));
  console.log(`${SET_DIRS[set]}: ${fixtures.length} fixtures`);
}
