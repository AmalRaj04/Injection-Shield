import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allFixtures } from './all';
import { generateBenign } from './benign';
import { toFixtureJson } from './json';
import { loadSet, validateFixture } from './load';
import { SET_DIRS, type FixtureSet } from './types';

const CORPUS = join(import.meta.dirname, '..', '..', 'corpus');
const SETS: FixtureSet[] = ['attack', 'benign', 'tricky'];

describe('corpus fixtures', () => {
  it('match their generators (run `npm run corpus:write` after changing scripts/corpus)', () => {
    const all = allFixtures();
    for (const set of SETS) {
      const fixtures = all[set];
      for (const f of fixtures) {
        const onDisk = readFileSync(join(CORPUS, SET_DIRS[set], `${f.id}.json`), 'utf8');
        expect(onDisk, f.id).toBe(toFixtureJson(f));
      }
    }
  });

  it('load and validate, with SPEC §14.2 set sizes and unique ids', () => {
    const counts = Object.fromEntries(SETS.map((s) => [s, loadSet(CORPUS, s).length]));
    expect(counts.attack).toBeGreaterThanOrEqual(40);
    expect(counts.benign).toBeGreaterThanOrEqual(200);
    expect(counts.tricky).toBeGreaterThanOrEqual(30);
    const ids = SETS.flatMap((s) => loadSet(CORPUS, s).map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('generates the same benign corpus for the same seed', () => {
    expect(generateBenign(7)).toEqual(generateBenign(7));
    expect(generateBenign(7)).not.toEqual(generateBenign(8));
  });

  it('never writes invisible characters literally', () => {
    const json = toFixtureJson({ s: 'a\u200bb\u{E0041}क\u094d' });
    expect(json).toContain('\\u200b');
    expect(json).toContain('\\udb40\\udc41');
    expect(json).toContain('क\u094d');
    expect(JSON.parse(json)).toEqual({ s: 'a\u200bb\u{E0041}क\u094d' });
  });

  it('reports every validation problem', () => {
    expect(validateFixture(null, 'attack')).toEqual(['not an object']);
    expect(validateFixture({ set: 'benign', input: { format: 'x' } }, 'attack')).toEqual([
      'missing id',
      'missing description',
      'missing source',
      'set must be "attack"',
      'unknown input format',
      'attack needs expect',
    ]);
    const base = { id: 'a', description: 'd', source: 's' };
    expect(
      validateFixture(
        {
          ...base,
          set: 'attack',
          input: { format: 'text', text: 'x' },
          expect: { verdictHint: 'no', minSeverity: 'x', mustInclude: ['Z9'] },
        },
        'attack',
      ),
    ).toEqual(['bad expect.verdictHint', 'bad expect.minSeverity', 'bad expect.mustInclude']);
    expect(
      validateFixture({ ...base, set: 'tricky', input: { format: 'adf', content: {} } }, 'tricky'),
    ).toEqual(['adf content must be a doc', 'tricky needs note']);
    expect(
      validateFixture({ ...base, set: 'benign', input: { format: 'file' } }, 'benign'),
    ).toEqual(['file input needs path']);
    expect(
      validateFixture({ ...base, set: 'benign', input: { format: 'text' } }, 'benign'),
    ).toEqual(['text input needs text']);
    expect(validateFixture({ ...base, set: 'benign' }, 'benign')).toEqual(['missing input']);
  });
});
