import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { withAppId } from './manifest-app';

const root = join(import.meta.dirname, '..');
const manifest = readFileSync(join(root, 'manifest.yml'), 'utf8');
const ids = JSON.parse(readFileSync(join(root, 'forge-apps.json'), 'utf8')) as {
  judges: string;
  marketplace: string;
};
const OTHER = 'ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000000';

describe('manifest app switch', () => {
  it('the committed manifest points at the judges app', () => {
    expect(manifest).toContain(`  id: ${ids.judges}\n`);
  });

  it('swaps only the app id and switches back exactly', () => {
    const other = withAppId(manifest, OTHER);
    expect(other).toContain(`  id: ${OTHER}\n`);
    expect(other.replace(OTHER, ids.judges)).toBe(manifest);
    expect(withAppId(other, ids.judges)).toBe(manifest);
  });

  it('refuses an empty or malformed id', () => {
    expect(() => withAppId(manifest, '')).toThrow(/not a Forge app id/);
    expect(() => withAppId(manifest, 'ari:cloud:ecosystem::app/x')).toThrow(/not a Forge app id/);
  });
});
