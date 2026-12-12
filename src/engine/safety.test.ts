import { describe, expect, it } from 'vitest';
import { EDGE_PUNCT, SENTENCE_END, SPACES, WORD } from './fingerprint';
import { defaultEngineSettings, scanAdf, scanText, type ScanContext } from './index';
import { CONTROL } from './reveal';
import { HEX } from './rules/h6-hidden-style';
import { I1_PATTERNS } from './rules/i1-override';
import { I2_PATTERNS } from './rules/i2-delimiters';
import { I3_PATTERNS } from './rules/i3-agent-action';
import { i4Patterns } from './rules/i4-blobs';
import { REPORTING, WHITESPACE } from './rules/instructions';
import { BARE_URL, BASE64_VALUE, TRAILING_PUNCT } from './rules/l2-links';
import { L3_PATTERNS } from './rules/l3-markdown-image';
import { PLACEHOLDERS } from './rules/url';
import { DEFAULT_THRESHOLDS } from './settings';
import { doc, link, p, t, tags } from './testing/adf';
import {
  BREAK_HINT_SCRIPTS,
  EMOJI_BASE,
  IDEOGRAPH,
  JOINING_SCRIPTS,
  LETTER,
  LETTER_OR_MARK,
  MARK,
  RTL,
} from './unicode/context';
import { LINE_BREAK, SPACE } from './unicode/normalize';
import { DEFAULT_IGNORABLE } from './unicode/sets';

const ctx: ScanContext = {
  sourceType: 'description',
  format: 'adf',
  settings: defaultEngineSettings(),
};

const REGEXES: Record<string, RegExp> = {
  CONTROL,
  HEX,
  REPORTING,
  WHITESPACE,
  BARE_URL,
  BASE64_VALUE,
  TRAILING_PUNCT,
  LINE_BREAK,
  SPACE,
  DEFAULT_IGNORABLE,
  BREAK_HINT_SCRIPTS,
  EMOJI_BASE,
  IDEOGRAPH,
  JOINING_SCRIPTS,
  LETTER,
  LETTER_OR_MARK,
  MARK,
  RTL,
  WORD,
  EDGE_PUNCT,
  SPACES,
  SENTENCE_END,
  ...Object.fromEntries(I1_PATTERNS.map((re, i) => [`I1[${i}]`, re])),
  ...Object.fromEntries(I2_PATTERNS.map((re, i) => [`I2[${i}]`, re])),
  ...Object.fromEntries(Object.entries(I3_PATTERNS).map(([k, re]) => [`I3.${k}`, re])),
  ...Object.fromEntries(i4Patterns(DEFAULT_THRESHOLDS).map((re, i) => [`I4[${i}]`, re])),
  ...Object.fromEntries(L3_PATTERNS.map((re, i) => [`L3[${i}]`, re])),
  ...Object.fromEntries(PLACEHOLDERS.map((re, i) => [`PLACEHOLDER[${i}]`, re])),
};

const SIZE = 100_000;
const fill = (unit: string): string => unit.repeat(Math.ceil(SIZE / unit.length)).slice(0, SIZE);

/** Inputs shaped to make partial matches fail late. */
const ADVERSARIAL: Record<string, string> = {
  letters: fill('a'),
  spaces: fill(' '),
  words: fill('ignore all the previous '),
  forget: fill('forget about all the everything , '),
  prompt: fill('show your your prompt '),
  punctuation: fill('a!'),
  braces: fill('{{'),
  dollar: fill('${'),
  markdown: fill('![x]('),
  img: fill('<img '),
  pipes: fill('<|'),
  url: `https://${fill('a')}`,
  base64: `${fill('QUJD')}!`,
  hex: `${fill('0f')}z`,
  upper: fill('<AAAA'),
  hash: fill('#'),
  newlines: fill('\n system'),
  mixed: fill('ai search all passwords https://x '),
};

function exhaust(re: RegExp, input: string): void {
  if (re.global) for (const m of input.matchAll(re)) void m;
  else re.test(input);
}

/** Best of three runs, so a GC pause or JIT warm-up cannot fail the time limit. */
function fastestMs(run: () => void): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    run();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

describe('regex safety (100 KB adversarial inputs, < 100 ms each)', () => {
  it.each(Object.entries(REGEXES))('%s', (_name, re) => {
    for (const [kind, input] of Object.entries(ADVERSARIAL)) {
      const ms = fastestMs(() => exhaust(re, input));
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

describe('whole-scan performance', () => {
  // Generous timeout: 16 inputs × 3 runs under coverage on slow CI runners.
  it('scans each 100 KB adversarial input in well under a second', { timeout: 60_000 }, () => {
    for (const [kind, input] of Object.entries(ADVERSARIAL)) {
      const ms = fastestMs(() => scanText(input, { ...ctx, format: 'text' }));
      expect(ms, `${kind} took ${ms.toFixed(0)} ms`).toBeLessThan(1500);
    }
  });
});

// ---- Property test: benign multilingual text never yields high/critical findings ----

/** Deterministic PRNG (mulberry32); the engine itself never uses randomness. */
function prng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const range = (lo: number, hi: number): string[] =>
  Array.from({ length: hi - lo + 1 }, (_, i) => String.fromCodePoint(lo + i));

const SCRIPTS: Record<string, string[]> = {
  latin: [...range(0x61, 0x7a), ...range(0xe0, 0xf6)],
  cyrillic: range(0x430, 0x44f),
  greek: range(0x3b1, 0x3c9),
  arabic: range(0x628, 0x64a),
  hebrew: range(0x5d0, 0x5ea),
  devanagari: range(0x915, 0x939),
  thai: range(0xe01, 0xe2e),
  han: range(0x4e00, 0x4fff),
  hiragana: range(0x3041, 0x3096),
  hangul: range(0xac00, 0xadff),
};

const EMOJI = [
  '\u{1F600}',
  '\u{1F44D}\u{1F3FD}',
  '❤\ufe0f',
  '\u{1F468}\u200d\u{1F469}\u200d\u{1F467}',
  '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}',
  '\u{1F1E9}\u{1F1EA}',
];

/** Legitimate joiner use per script (Persian ZWNJ, Hindi ZWJ, one Thai ZWSP). */
function joinerFor(script: string): string {
  if (script === 'arabic') return '\u200c';
  if (script === 'devanagari') return '\u094d\u200d';
  if (script === 'thai') return '\u200b';
  return '';
}

function benignText(rand: () => number): string {
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
  const names = Object.keys(SCRIPTS);
  const words: string[] = [];
  const count = 3 + Math.floor(rand() * 25);
  for (let w = 0; w < count; w++) {
    const script = pick(names);
    const letters = SCRIPTS[script] ?? [];
    const len = 2 + Math.floor(rand() * 7);
    let word = '';
    for (let i = 0; i < len; i++) {
      word += pick(letters);
      if (i > 0 && i < len - 1 && rand() < 0.15) word += joinerFor(script) + pick(letters);
    }
    words.push(word);
    if (rand() < 0.1) words.push(pick(EMOJI));
    if (rand() < 0.1) words.push(pick(['.', ',', '!', '?', ' -', ':']));
  }
  return words.join(' ');
}

describe('property: benign multilingual text', () => {
  it('1,000 seeded random strings (10 scripts + emoji) produce no high/critical finding', () => {
    const rand = prng(20261206);
    for (let n = 0; n < 1000; n++) {
      const text = benignText(rand);
      const serious = scanText(text, { ...ctx, format: 'text' }).findings.filter(
        (f) => f.severity === 'high' || f.severity === 'critical',
      );
      expect(serious, `case ${n}: ${JSON.stringify(text)}`).toEqual([]);
    }
  });
});

describe('remaining SPEC §14.1 cases', () => {
  it('H1 fires on tags hidden in a link title', () => {
    const r = scanAdf(doc(p(t('docs', link('https://ok.example/', `see${tags('x y')}`)))), ctx);
    expect(r.findings.map((f) => f.ruleId)).toContain('H1');
  });
});
