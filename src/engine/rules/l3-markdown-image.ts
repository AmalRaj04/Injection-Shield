import { mapRange, type Corpus } from '../adf/corpus';
import type { EngineSettings, Finding } from '../types';
import { makeFinding } from './registry';
import { hasPlaceholder, hostOf, isAllowedHost, parseUrl } from './url';

// `[^<>]` (not `[^>]`) stops each attempt at the next tag, keeping the scan linear.
export const L3_PATTERNS: readonly RegExp[] = [
  /!\[[^\]\n]{0,200}\]\(\s{0,10}<?((?:https?:|data:)[^)\s>]{1,2000})>?(?:\s{1,10}"[^"]{0,200}")?\s{0,10}\)/giu,
  /<img\b[^<>]{0,500}?\bsrc\s{0,5}=\s{0,5}["']?((?:https?:|data:)[^\s"'>]{0,2000})/giu,
];

/** L3: Markdown or HTML image markup that would make an AI renderer fetch a URL. */
export function l3MarkdownImage(corpus: Corpus, settings: EngineSettings): Finding[] {
  const out: Finding[] = [];
  for (const re of L3_PATTERNS) {
    for (const m of corpus.text.matchAll(re)) {
      const raw = m[1] ?? '';
      const url = parseUrl(raw);
      const host = url ? hostOf(url) : 'unknown';
      const high = !url || !isAllowedHost(host, settings.allowedDomains) || hasPlaceholder(raw);
      const range = mapRange(corpus, m.index, m.index + m[0].length);
      if (!range) continue;
      out.push(
        makeFinding({
          ruleId: 'L3',
          severity: high ? 'high' : 'medium',
          unitIndex: range.unitIndex,
          start: range.start,
          end: range.end,
          // Matches inside decoded hidden text are removed with their H finding.
          neutralizable: high && range.sourceFindingId === undefined,
          url: { host, reason: 'image-markup' },
        }),
      );
    }
  }
  return out;
}
