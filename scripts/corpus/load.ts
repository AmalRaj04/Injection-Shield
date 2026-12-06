import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_RULES } from '../../src/engine/index';
import { SET_DIRS, type Fixture, type FixtureSet } from './types';

const SEVERITIES = new Set(['critical', 'high', 'medium', 'low', 'info']);
const VERDICTS = new Set(['clean', 'suspicious', 'neutralizable']);
const RULES = new Set<string>(ALL_RULES);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Problems with one parsed fixture; empty when it is valid. */
export function validateFixture(raw: unknown, set: FixtureSet): string[] {
  if (!isRecord(raw)) return ['not an object'];
  const errors: string[] = [];
  for (const key of ['id', 'description', 'source'] as const) {
    if (typeof raw[key] !== 'string' || raw[key] === '') errors.push(`missing ${key}`);
  }
  if (raw.set !== set) errors.push(`set must be "${set}"`);
  const input = raw.input;
  if (!isRecord(input)) {
    errors.push('missing input');
  } else if (input.format === 'adf') {
    if (!isRecord(input.content) || input.content.type !== 'doc')
      errors.push('adf content must be a doc');
  } else if (input.format === 'text') {
    if (typeof input.text !== 'string') errors.push('text input needs text');
  } else if (input.format === 'file') {
    if (typeof input.path !== 'string') errors.push('file input needs path');
  } else {
    errors.push('unknown input format');
  }
  const exp = raw.expect;
  if (set === 'attack') {
    if (!isRecord(exp)) {
      errors.push('attack needs expect');
    } else {
      if (!VERDICTS.has(String(exp.verdictHint))) errors.push('bad expect.verdictHint');
      if (!SEVERITIES.has(String(exp.minSeverity))) errors.push('bad expect.minSeverity');
      const rules = exp.mustInclude;
      if (
        !Array.isArray(rules) ||
        rules.length === 0 ||
        !rules.every((r) => RULES.has(String(r)))
      ) {
        errors.push('bad expect.mustInclude');
      }
    }
  }
  if (set === 'tricky' && (typeof raw.note !== 'string' || raw.note === '')) {
    errors.push('tricky needs note');
  }
  return errors;
}

/** Load and validate every fixture of a set; throws listing all invalid files. */
export function loadSet(corpusDir: string, set: FixtureSet): Fixture[] {
  const dir = join(corpusDir, SET_DIRS[set]);
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  const problems: string[] = [];
  const fixtures: Fixture[] = [];
  for (const file of files) {
    const raw: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const errors = validateFixture(raw, set);
    if (errors.length > 0) problems.push(`${file}: ${errors.join(', ')}`);
    else fixtures.push(raw as Fixture);
  }
  if (problems.length > 0) throw new Error(`Invalid fixtures:\n${problems.join('\n')}`);
  return fixtures;
}
