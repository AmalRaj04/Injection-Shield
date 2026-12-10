import { describe, expect, it } from 'vitest';
import { defaultEngineSettings, encodeTags, scanAdf, scanText, toSafeText } from './index';
import { doc, p, t } from './testing/adf';

// Long single runs of each invisible kind must scan in linear time (UPGRADE AC-U6-4: < 5 s for
// 100,000 characters). The budget here is generous for slow CI machines and coverage runs.

const ctx = { sourceType: 'description', format: 'text', settings: defaultEngineSettings() } as const;
const N = 100_000;

const runs: Record<string, string> = {
  tags: encodeTags('x'.repeat(N / 2)),
  'zero-width space': '​'.repeat(N),
  'zero-width joiner': '‍'.repeat(N),
  'bidi marks': '‎'.repeat(N),
  'bidi overrides': '‮'.repeat(N),
  'variation selectors': `a${'️'.repeat(N)}`,
  'supplementary selectors': `a${'󠄀'.repeat(N / 2)}`,
  fillers: 'ㅤ'.repeat(N),
  'soft hyphens': `a${'­'.repeat(N)}b`,
  'combining grapheme joiner': `a${'͏'.repeat(N)}`,
  'flag-like tags': `\u{1F3F4}${encodeTags('gbeng'.repeat(N / 10))}\u{E007F}`,
};

describe('linear-time scans of 100 KB single runs', () => {
  it.each(Object.entries(runs))('%s', { timeout: 30_000 }, (_name, text) => {
    const started = performance.now();
    const r = scanText(text, ctx);
    toSafeText(r.units, r.findings, 40_000);
    expect(performance.now() - started).toBeLessThan(2000);
    expect(r.findings.length).toBeGreaterThan(0);
  });

  it('the same in ADF', { timeout: 30_000 }, () => {
    const started = performance.now();
    scanAdf(doc(p(t(runs.tags ?? ''))), { ...ctx, format: 'adf' });
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
