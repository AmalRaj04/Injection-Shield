import { describe, expect, it } from 'vitest';
import { code, doc, externalImage, fileImage, inlineCard, link, p, t } from '../testing/adf';
import { buildCorpus, mapRange, type CorpusPart } from './corpus';
import { toPlainVisible } from './plaintext';
import { MAX_DEPTH, MAX_UNITS, walkAdf } from './walk';

describe('walkAdf', () => {
  it('produces a unit for every element in SPEC §5.2, in document order', () => {
    const d = doc(
      p(t('Hello '), t('site', link('https://a.example/x', 'tip'))),
      externalImage('https://img.example/p.png', 'screenshot'),
      fileImage('abc'),
      p(inlineCard('https://card.example', { name: 'x' })),
      { type: 'blockCard', attrs: { url: 'https://block.example' } },
      { type: 'embedCard', attrs: { url: 'https://embed.example', data: { a: 1 } } },
      p(
        { type: 'mention', attrs: { id: '1', text: '@Ann' } },
        { type: 'status', attrs: { text: 'DONE' } },
        { type: 'emoji', attrs: { shortName: ':smile:', text: '😄' } },
        { type: 'emoji', attrs: { shortName: ':x:' } },
        { type: 'date', attrs: { timestamp: '1' } },
      ),
      { type: 'expand', attrs: { title: 'More' }, content: [p(t('inside'))] },
      code('let x = 1;'),
    );
    const { units, meta, truncated } = walkAdf(d);
    expect(truncated).toBe(false);
    expect(units.map((u) => [u.text, u.loc.kind, u.loc.attr, u.loc.visible])).toEqual([
      ['Hello ', 'text', undefined, true],
      ['site', 'text', undefined, true],
      ['https://a.example/x', 'attr', 'link.href', false],
      ['tip', 'attr', 'link.title', false],
      ['screenshot', 'attr', 'alt', false],
      ['https://img.example/p.png', 'attr', 'url', false],
      ['https://card.example', 'attr', 'url', false],
      ['{"name":"x"}', 'attr', 'data', false],
      ['https://block.example', 'attr', 'url', false],
      ['https://embed.example', 'attr', 'url', false],
      ['@Ann', 'attr', 'text', true],
      ['DONE', 'attr', 'text', true],
      ['😄', 'attr', 'text', true],
      [':x:', 'attr', 'shortName', true],
      ['More', 'attr', 'title', true],
      ['inside', 'text', undefined, true],
      ['let x = 1;', 'text', undefined, true],
    ]);
    expect(units[1]?.loc.path).toEqual(['content', 0, 'content', 1]);
    expect(units[2]?.loc.path).toEqual(['content', 0, 'content', 1]);
    expect(units[4]?.loc.path).toEqual(['content', 1, 'content', 0]);
    expect(units[1]?.marks?.[0]?.type).toBe('link');
    expect(meta[16]?.inCode).toBe(true);
    expect(meta[0]?.inCode).toBe(false);
    expect(units.every((u, i) => u.index === i)).toBe(true);
  });

  it('ignores malformed nodes and non-string values', () => {
    const { units } = walkAdf({
      type: 'doc',
      content: [
        null,
        5,
        { type: 1 },
        { type: 'text', text: 7 },
        { type: 'paragraph', content: 'x' },
      ],
    });
    expect(units).toEqual([]);
    expect(walkAdf('not adf').units).toEqual([]);
  });

  it('stops at the depth cap and reports truncation', () => {
    let node: Record<string, unknown> = t('deep') as unknown as Record<string, unknown>;
    for (let i = 0; i < MAX_DEPTH + 5; i++) node = { type: 'blockquote', content: [node] };
    const r = walkAdf({ type: 'doc', version: 1, content: [node] });
    expect(r.truncated).toBe(true);
    expect(r.units).toEqual([]);
  });

  it('stops at the unit cap and reports truncation', () => {
    const big = doc(p(...Array.from({ length: MAX_UNITS + 10 }, () => t('a'))));
    const r = walkAdf(big);
    expect(r.truncated).toBe(true);
    expect(r.units.length).toBe(MAX_UNITS);
  });
});

describe('buildCorpus / mapRange', () => {
  const part = (unitIndex: number, text: string, block: number, tight = true): CorpusPart => ({
    unitIndex,
    text,
    unitStart: 0,
    block,
    tight,
    inCode: false,
  });

  it('joins adjacent text nodes tightly, inline non-text with a space, blocks with a newline', () => {
    const c = buildCorpus([
      part(0, 'ign', 1),
      part(1, 'ore', 1),
      part(2, '@Ann', 1, false),
      part(3, 'next', 2),
      part(4, '', 2),
    ]);
    expect(c.text).toBe('ignore @Ann\nnext');
    expect(mapRange(c, 0, 6)).toEqual({ unitIndex: 0, start: 0, end: 3, inCode: false });
    expect(mapRange(c, 4, 5)).toEqual({ unitIndex: 1, start: 1, end: 2, inCode: false });
    expect(mapRange(c, 6, 8)).toEqual({ unitIndex: 2, start: 0, end: 1, inCode: false });
    expect(mapRange(c, 12, 16)).toEqual({ unitIndex: 3, start: 0, end: 4, inCode: false });
    expect(mapRange(c, 99, 100)).toBeNull();
  });

  it('maps every match in revealed text to the fixed source range', () => {
    const c = buildCorpus([
      {
        ...part(0, 'decoded words', -1),
        fixed: { start: 5, end: 40 },
        sourceFindingId: 'H1:0:5:40',
      },
    ]);
    expect(mapRange(c, 8, 13)).toEqual({
      unitIndex: 0,
      start: 5,
      end: 40,
      inCode: false,
      sourceFindingId: 'H1:0:5:40',
    });
  });
});

describe('toPlainVisible', () => {
  it('keeps visible text, drops hidden attrs and invisible code points', () => {
    const d = doc(p(t('Hi\u200b '), t('there', link('https://x.example', 'secret'))), p(t('bye')));
    expect(toPlainVisible(d)).toBe('Hi there\nbye');
  });
});
