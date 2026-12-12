import { describe, expect, it } from 'vitest';
import { LIST_SEPARATOR } from './extractors/css';
import { SECONDS } from './jira/client';
import { BROWSE_KEY, ORIGIN_KEY } from './jira/links';
import { CURSOR, ISO_DATE, PROJECT_KEY as ADMIN_PROJECT_KEY } from './pipeline/admin';
import { PROJECT_KEY as ANALYST_PROJECT_KEY } from './pipeline/analyst';
import { NON_DIGIT } from './pipeline/backfill';
import { ISSUE_ID } from './pipeline/copies';
import { PROJECT_KEY as DEMO_PROJECT_KEY } from './pipeline/demoKit';
import { TZ_OFFSET } from './pipeline/panelStatus';
import { ISSUE_KEY as SAFE_READ_KEY } from './pipeline/safeRead';
import { ISSUE_KEY as TRACE_KEY } from './pipeline/trace';
import { KEY_PATTERN } from './storage/keys';
import { MANIFEST_SUFFIX } from './storage/originals';
import {
  CUSTOM_FIELD,
  DOMAIN,
  MARKER_FORBIDDEN,
  PROJECT_KEY as SETTINGS_PROJECT_KEY,
  WILDCARD_PREFIX,
} from './storage/settings';

// CLAUDE.md / SPEC §15: every regex outside the engine (the engine has its own sweep in
// src/engine/safety.test.ts) completes in < 100 ms on 100 KB adversarial input and uses
// bounded quantifiers only.

const REGEXES: Record<string, RegExp> = {
  LIST_SEPARATOR,
  SECONDS,
  BROWSE_KEY,
  ORIGIN_KEY,
  CURSOR,
  ISO_DATE,
  ADMIN_PROJECT_KEY,
  ANALYST_PROJECT_KEY,
  NON_DIGIT,
  ISSUE_ID,
  DEMO_PROJECT_KEY,
  TZ_OFFSET,
  SAFE_READ_KEY,
  TRACE_KEY,
  KEY_PATTERN,
  MANIFEST_SUFFIX,
  CUSTOM_FIELD,
  DOMAIN,
  MARKER_FORBIDDEN,
  SETTINGS_PROJECT_KEY,
  WILDCARD_PREFIX,
};

const SIZE = 100_000;
const fill = (unit: string): string => unit.repeat(Math.ceil(SIZE / unit.length)).slice(0, SIZE);

const ADVERSARIAL: Record<string, string> = {
  letters: fill('A'),
  digits: `${fill('1')}x`,
  spaces: fill(' '),
  separators: `${fill(' ,')}!`,
  domain: `${fill('a.')}-`,
  keyish: `${fill('AB_')}-x`,
  browse: fill('/browse/ABC-'),
  cursor: `${fill('a=')} `,
  date: fill('2026-12-12T'),
  colons: `${fill(':1')}x`,
};

function fastestMs(run: () => void): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    run();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

describe('regex safety outside the engine (100 KB, < 100 ms each)', () => {
  it.each(Object.entries(REGEXES))('%s', (_name, re) => {
    for (const [kind, input] of Object.entries(ADVERSARIAL)) {
      const ms = fastestMs(() => {
        if (re.global) for (const m of input.matchAll(re)) void m;
        else re.test(input);
      });
      expect(ms, `${kind} took ${ms.toFixed(1)} ms`).toBeLessThan(100);
    }
  });

  it('every regex uses bounded quantifiers only', () => {
    for (const [name, re] of Object.entries(REGEXES)) {
      const unbounded = /(?<!\\)[*+]|\{\d+,\}/.test(re.source.replace(/\[(?:\\.|[^\]\\])*\]/g, ''));
      expect(unbounded, name).toBe(false);
    }
  });
});
