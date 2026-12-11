import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Points manifest.yml at one of the two registered apps (forge-apps.json):
// "judges" keeps its installation link for Codegeist; "marketplace" is the copy submitted
// for listing. `npm run deploy:marketplace` switches to the copy and always switches back.

const ID = /^ari:cloud:ecosystem::app\/[0-9a-f-]{36}$/;
const LINE = /^( {2}id: )ari:cloud:ecosystem::app\/[0-9a-f-]{36}$/m;

export type Target = 'judges' | 'marketplace';

export function withAppId(manifest: string, id: string): string {
  if (!ID.test(id)) throw new Error(`not a Forge app id: "${id}"`);
  if (!LINE.test(manifest)) throw new Error('manifest.yml has no app id line');
  return manifest.replace(LINE, `$1${id}`);
}

function main(): void {
  const target = process.argv[2];
  if (target !== 'judges' && target !== 'marketplace') {
    throw new Error('usage: tsx scripts/manifest-app.ts judges|marketplace');
  }
  const root = join(import.meta.dirname, '..');
  const ids = JSON.parse(readFileSync(join(root, 'forge-apps.json'), 'utf8')) as Record<
    Target,
    string
  >;
  const path = join(root, 'manifest.yml');
  writeFileSync(path, withAppId(readFileSync(path, 'utf8'), ids[target]));
  console.log(`manifest.yml now points at the ${target} app`);
}

if (process.argv[1]?.endsWith('manifest-app.ts')) main();
