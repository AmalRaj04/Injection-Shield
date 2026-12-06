import { codePointsOf, isInvisible } from '../unicode/sets';
import { buildCorpus } from './corpus';
import { walkAdf } from './walk';

/** What a person sees: visible units joined like the corpus, with invisible code points removed. */
export function toPlainVisible(doc: unknown): string {
  const { units, meta } = walkAdf(doc);
  const corpus = buildCorpus(
    units
      .filter((u) => u.loc.visible)
      .map((u) => {
        const m = meta[u.index];
        return {
          unitIndex: u.index,
          text: u.text,
          unitStart: 0,
          block: m?.block ?? 0,
          tight: u.loc.kind === 'text' && m?.nodeType === 'text',
          inCode: m?.inCode ?? false,
        };
      }),
  );
  return stripInvisible(corpus.text);
}

export function stripInvisible(text: string): string {
  const { cps } = codePointsOf(text);
  let out = '';
  for (const cp of cps) if (!isInvisible(cp)) out += String.fromCodePoint(cp);
  return out;
}
