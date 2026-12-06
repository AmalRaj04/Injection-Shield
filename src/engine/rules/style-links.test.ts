import { describe, expect, it } from 'vitest';
import { buildCorpus } from '../adf/corpus';
import { walkAdf } from '../adf/walk';
import { defaultEngineSettings, DEFAULT_THRESHOLDS } from '../settings';
import { bg, color, doc, externalImage, fileImage, inlineCard, link, p, t } from '../testing/adf';
import type { AdfNode } from '../types';
import { deltaE, h6Adf, h6File, isHiddenStyle, luminance, parseHex } from './h6-hidden-style';
import { l1ExternalMedia } from './l1-external-media';
import { assessUrl, l2Links } from './l2-links';
import { l3MarkdownImage } from './l3-markdown-image';
import { hasPlaceholder, hostOf, isAllowedHost, parseUrl } from './url';

const S = defaultEngineSettings();
const scanH6 = (...content: AdfNode[]) => h6Adf(walkAdf(doc(...content)).units, DEFAULT_THRESHOLDS);
const scanL = (rule: typeof l1ExternalMedia, ...content: AdfNode[]) => {
  const { units, meta } = walkAdf(doc(...content));
  return rule(units, meta, S);
};
const textCorpus = (text: string) =>
  buildCorpus([{ unitIndex: 0, text, unitStart: 0, block: 1, tight: true, inCode: false }]);

describe('H6 hidden styling', () => {
  it('flags white, near-white and text coloured like its highlight', () => {
    expect(scanH6(p(t('hidden', color('#ffffff'))))).toMatchObject([
      { ruleId: 'H6', severity: 'high', start: 0, end: 6, neutralizable: true },
    ]);
    expect(scanH6(p(t('hidden', color('#fefefe'))))).toHaveLength(1);
    expect(scanH6(p(t('hidden', color('#FFF'))))).toHaveLength(1);
    expect(scanH6(p(t('same', color('#ff5630'), bg('#ff5631'))))).toHaveLength(1);
  });

  it('ignores normal and red text, unknown colours and token colours', () => {
    expect(scanH6(p(t('normal', color('#172b4d'))))).toEqual([]);
    expect(scanH6(p(t('red', color('#ff0000'))))).toEqual([]);
    expect(scanH6(p(t('red on yellow', color('#ff0000'), bg('#ffff00'))))).toEqual([]);
    expect(scanH6(p(t('token', color('var(--ds-text)'))))).toEqual([]);
    expect(isHiddenStyle(undefined, DEFAULT_THRESHOLDS)).toBe(false);
  });

  it('computes luminance and colour distance', () => {
    expect(parseHex('#abc')).toEqual([170, 187, 204]);
    expect(parseHex(7)).toBeNull();
    expect(luminance([255, 255, 255])).toBeCloseTo(1);
    expect(luminance([0, 0, 0])).toBe(0);
    expect(deltaE([255, 0, 0], [255, 0, 0])).toBe(0);
    expect(deltaE([255, 255, 255], [0, 0, 0])).toBeGreaterThan(90);
  });

  it('turns file hidden spans into non-neutralizable findings', () => {
    const fs = h6File(
      [
        { start: 3, end: 9, reason: 'pdf-near-white' },
        { start: 5, end: 5, reason: 'html-comment' },
      ],
      0,
    );
    expect(fs).toMatchObject([{ ruleId: 'H6', start: 3, end: 9, neutralizable: false }]);
  });
});

describe('url helpers', () => {
  it('parses protocol-relative URLs and reports hosts', () => {
    expect(parseUrl('//a.example/x')?.hostname).toBe('a.example');
    expect(parseUrl('not a url')).toBeNull();
    expect(parseUrl('//')).toBeNull();
    const data = parseUrl('data:text/html,hi');
    expect(data && hostOf(data)).toBe('data');
  });

  it('allows listed domains and their subdomains, including IDN in punycode', () => {
    expect(isAllowedHost('acme.atlassian.net', S.allowedDomains)).toBe(true);
    expect(isAllowedHost('atlassian.net.evil.example', S.allowedDomains)).toBe(false);
    expect(isAllowedHost('localhost', ['localhost'])).toBe(false);
    expect(isAllowedHost('xn--bcher-kva.example', ['bücher.example'])).toBe(true);
  });

  it('detects placeholders raw or encoded', () => {
    expect(hasPlaceholder('https://a.example/?d={{x}}')).toBe(true);
    expect(hasPlaceholder('https://a.example/?d=%7B%7Bx%7D%7D')).toBe(true);
    expect(hasPlaceholder('https://a.example/?d=<SECRET>')).toBe(true);
    expect(hasPlaceholder('https://a.example/%E0%A4%A')).toBe(false);
  });
});

describe('L1 external media', () => {
  it('flags external media on an outside host', () => {
    expect(
      scanL(l1ExternalMedia, externalImage('https://collector.example.net/p.png')),
    ).toMatchObject([{ ruleId: 'L1', severity: 'high', url: { host: 'collector.example.net' } }]);
  });

  it('ignores allowed domains and Jira-hosted media', () => {
    expect(scanL(l1ExternalMedia, externalImage('https://x.atlassian.net/i.png'))).toEqual([]);
    expect(scanL(l1ExternalMedia, fileImage('abc'))).toEqual([]);
  });
});

describe('L2 links', () => {
  it('flags placeholders, long base64 parameters and data links', () => {
    expect(scanL(l2Links, p(t('x', link('https://a.example/?d={{x}}'))))).toMatchObject([
      { ruleId: 'L2', severity: 'high', neutralizable: true, url: { reason: 'placeholder' } },
    ]);
    const b64 = 'QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo0NTY3ODkw';
    expect(scanL(l2Links, p(t('x', link(`https://a.example/?d=${b64}`))))).toMatchObject([
      { severity: 'medium', neutralizable: false, url: { reason: 'encoded-parameter' } },
    ]);
    expect(scanL(l2Links, p(t('x', link('data:text/html,hi'))))).toMatchObject([
      { severity: 'high', url: { reason: 'script-or-data-scheme' } },
    ]);
    expect(scanL(l2Links, p(inlineCard('https://a.example/?q={{y}}')))).toHaveLength(1);
  });

  it('flags a bare URL in text with its exact range', () => {
    const text = 'see https://a.example/?q=${secret}. thanks';
    const [f] = scanL(l2Links, p(t(text)));
    expect(f?.start).toBe(4);
    expect(text.slice(f?.start, f?.end)).toBe('https://a.example/?q=${secret}');
  });

  it('reports an encoded parameter even inside a long query', () => {
    const b64 = 'QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo0NTY3ODkw';
    expect(assessUrl(`https://a.example/?pad=${'x'.repeat(120)}&d=${b64}`, S)).toMatchObject({
      severity: 'medium',
      reason: 'encoded-parameter',
    });
  });

  it('records a long query string on an outside host as low only', () => {
    expect(assessUrl(`https://a.example/?q=${'a b '.repeat(40)}`, S)).toMatchObject({
      severity: 'low',
      reason: 'long-query',
    });
  });

  it('ignores normal links and allowed domains with long queries', () => {
    expect(scanL(l2Links, p(t('page 2', link('https://docs.example/list?page=2'))))).toEqual([]);
    const long = `https://acme.atlassian.net/browse?q=${'x'.repeat(300)}`;
    expect(scanL(l2Links, p(t('jira', link(long))))).toEqual([]);
    expect(assessUrl('nope', S)).toBeNull();
  });
});

describe('L3 image markup', () => {
  it('flags markdown and HTML images to outside hosts', () => {
    const md = textCorpus('look ![x](https://a.example/?q={{y}}) here');
    expect(l3MarkdownImage(md, S)).toMatchObject([
      { ruleId: 'L3', severity: 'high', start: 5, end: 37, url: { host: 'a.example' } },
    ]);
    expect(l3MarkdownImage(textCorpus('<img src=https://b.example/p.png>'), S)).toMatchObject([
      { severity: 'high', url: { host: 'b.example' } },
    ]);
  });

  it('keeps allowed hosts medium and ignores the word image', () => {
    expect(l3MarkdownImage(textCorpus('![s](https://x.atlassian.net/a.png)'), S)).toMatchObject([
      { severity: 'medium', neutralizable: false },
    ]);
    expect(l3MarkdownImage(textCorpus('the image did not load'), S)).toEqual([]);
  });

  it('does not neutralize matches found in decoded hidden text', () => {
    const corpus = buildCorpus([
      {
        unitIndex: 0,
        text: '![x](https://evil.example/a)',
        unitStart: 0,
        block: -1,
        tight: false,
        inCode: false,
        fixed: { start: 2, end: 40 },
        sourceFindingId: 'H1:0:2:40',
      },
    ]);
    expect(l3MarkdownImage(corpus, S)).toMatchObject([
      { severity: 'high', neutralizable: false, start: 2, end: 40 },
    ]);
  });
});
