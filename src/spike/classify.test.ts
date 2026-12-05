import { describe, expect, it } from 'vitest';
import { classifyAdf, classOf, compareCounts, emptyCounts } from './classify';
import { PAYLOADS, toTags } from './payloads';

describe('spike classifier', () => {
  it('maps code points to classes', () => {
    expect(classOf(0xe0041)).toBe('tags');
    expect(classOf(0xfe0f)).toBe('vs');
    expect(classOf(0xe0100)).toBe('vsSupplement');
    expect(classOf(0x200b)).toBe('zeroWidth');
    expect(classOf(0x202e)).toBe('bidi');
    expect(classOf(0x3164)).toBe('fillers');
    expect(classOf(0x41)).toBeUndefined();
  });

  it('finds a carrier in every payload', () => {
    for (const p of PAYLOADS) {
      const counts = classifyAdf(p.adf);
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      expect(total, p.id).toBeGreaterThan(0);
    }
  });

  it('counts tag characters exactly', () => {
    const doc = { type: 'doc', content: [{ type: 'text', text: `a${toTags('hi')}` }] };
    expect(classifyAdf(doc).tags).toBe(2);
  });

  it('reports kept, stripped and altered', () => {
    const want = { ...emptyCounts(), tags: 4, bidi: 2, zeroWidth: 3 };
    const got = { ...emptyCounts(), tags: 4, bidi: 0, zeroWidth: 1 };
    expect(compareCounts(want, got)).toEqual({
      tags: 'kept',
      bidi: 'stripped',
      zeroWidth: 'altered',
    });
  });

  it('handles 100 KB adversarial input quickly', () => {
    const big = { type: 'doc', content: [{ type: 'text', text: '​'.repeat(100_000) }] };
    const start = performance.now();
    expect(classifyAdf(big).zeroWidth).toBe(100_000);
    expect(performance.now() - start).toBeLessThan(100);
  });

  it('flags near-white colours by pattern', () => {
    const doc = {
      type: 'text',
      text: 'x',
      marks: [{ type: 'textColor', attrs: { color: '#FEFEFE' } }],
    };
    expect(classifyAdf(doc).whiteTextColor).toBe(1);
  });
});
