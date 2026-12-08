import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';

// Builds every Custom UI resource: each `static/<name>/vite.config.ts` (U-2).
const root = join(import.meta.dirname, '..', 'static');
const apps = readdirSync(root).filter((d) => existsSync(join(root, d, 'vite.config.ts')));
for (const app of apps) {
  await build({ configFile: join(root, app, 'vite.config.ts'), logLevel: 'warn' });
  console.log(`built static/${app}`);
}
