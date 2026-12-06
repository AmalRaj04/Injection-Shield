import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function ruleIdsFor(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: 'src/engine/__purity_probe__.ts' });
  return (result?.messages ?? []).map((m) => m.ruleId ?? '');
}

describe('engine purity lint rules', () => {
  it.each([
    "import api from '@forge/api'; export default api;",
    "import { readFileSync } from 'node:fs'; export default readFileSync;",
    "import { createHash } from 'crypto'; export default createHash;",
  ])('bans forbidden imports: %s', async (code) => {
    expect(await ruleIdsFor(code)).toContain('no-restricted-imports');
  });

  it('bans clock, network and randomness', async () => {
    const ids = await ruleIdsFor('export const a = [Date.now(), fetch, Math.random()];');
    expect(ids).toContain('no-restricted-globals');
    expect(ids).toContain('no-restricted-properties');
  });

  it('allows plain code', async () => {
    expect(await ruleIdsFor('export const x = 1;\n')).toEqual([]);
  });
});
