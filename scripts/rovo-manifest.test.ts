import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Keeps Rovo/MCP wiring consistent (V-18): skills name their folder and mention their tools,
// every referenced action exists, and every action points at a declared function.

const root = process.cwd();
const manifest = readFileSync(join(root, 'manifest.yml'), 'utf8');

/** Items of a YAML list under `  <module>:` at module level, matched by `- key:`. */
function moduleKeys(module: string): string[] {
  const start = manifest.indexOf(`\n  ${module}:\n`);
  if (start < 0) return [];
  const rest = manifest.slice(start + module.length + 5);
  const end = rest.search(/\n {2}[a-z][\w:]*:\n/);
  const block = end < 0 ? rest : rest.slice(0, end);
  return [...block.matchAll(/^ {4}- key: ([\w-]+)$/gm)].map((m) => m[1] ?? '');
}

const actions = moduleKeys('action');
const functions = moduleKeys('function');

describe('Rovo manifest wiring', () => {
  it('every action uses a declared function', () => {
    const used = [...manifest.matchAll(/^ {6}function: ([\w-]+)$/gm)].map((m) => m[1]);
    for (const f of used) expect(functions).toContain(f);
  });

  it('every tool or action referenced by Rovo modules is a declared action', () => {
    const refs = [
      ...manifest.matchAll(/^ {8,10}- (shield-[\w-]+)$/gm),
    ].map((m) => m[1] ?? '');
    const skills = moduleKeys('rovo:skill');
    for (const r of refs) {
      if (skills.includes(r)) continue;
      expect(actions).toContain(r);
    }
  });

  it('each skill folder has SKILL.md named after the folder that mentions its tools', () => {
    const dir = join(root, 'resources', 'skills');
    for (const name of readdirSync(dir)) {
      const text = readFileSync(join(dir, name, 'SKILL.md'), 'utf8');
      expect(text).toMatch(new RegExp(`^---\\nname: ${name}\\n`));
      const allowed = /^allowed-tools: (.+)$/m.exec(text)?.[1]?.split(/[ ,]+/) ?? [];
      expect(allowed.length).toBeGreaterThan(0);
      for (const tool of allowed) {
        expect(actions).toContain(tool);
        expect(text.split('---').slice(2).join('---')).toContain(tool);
      }
    }
  });
});
