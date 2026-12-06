import type { UnitMeta } from '../adf/walk';
import type { EngineSettings, Finding, Severity, TextUnit } from '../types';
import { makeFinding } from './registry';
import { hasPlaceholder, hostOf, isAllowedHost, isScriptOrData, parseUrl } from './url';

const CARD_TYPES = new Set(['inlineCard', 'blockCard', 'embedCard']);
export const BARE_URL = /https?:\/\/[^\s<>"'`]{1,2048}/gi;
export const TRAILING_PUNCT = /[).,;:!?\]]{1,10}$/;
export const BASE64_VALUE = /^[A-Za-z0-9+/_-]{1,8192}={0,2}$/;

interface Assessment {
  severity: Severity;
  host: string;
  reason: string;
}

/** Why a URL looks like an exfiltration route, or null when it does not. */
export function assessUrl(raw: string, settings: EngineSettings): Assessment | null {
  const url = parseUrl(raw);
  if (!url) return null;
  const host = hostOf(url);
  if (isScriptOrData(url)) return { severity: 'high', host, reason: 'script-or-data-scheme' };
  if (isAllowedHost(host, settings.allowedDomains)) return null;
  if (hasPlaceholder(raw)) return { severity: 'high', host, reason: 'placeholder' };
  const t = settings.thresholds;
  for (const value of url.searchParams.values()) {
    if (value.length >= t.base64ParamMinChars && BASE64_VALUE.test(value)) {
      return { severity: 'medium', host, reason: 'encoded-parameter' };
    }
  }
  if (url.search.length - 1 > t.queryStringLongChars) {
    // A long query alone is weak evidence (Teams, SharePoint links): recorded, not flagged.
    return { severity: 'low', host, reason: 'long-query' };
  }
  return null;
}

function finding(u: TextUnit, start: number, end: number, a: Assessment): Finding {
  return makeFinding({
    ruleId: 'L2',
    severity: a.severity,
    unitIndex: u.index,
    start,
    end,
    neutralizable: a.severity === 'high',
    url: { host: a.host, reason: a.reason },
  });
}

/** L2: link hrefs, card URLs and bare URLs in visible text that could carry data out. */
export function l2Links(
  units: readonly TextUnit[],
  meta: readonly UnitMeta[],
  settings: EngineSettings,
): Finding[] {
  const out: Finding[] = [];
  for (const u of units) {
    const isHref = u.loc.attr === 'link.href';
    const isCard = u.loc.attr === 'url' && CARD_TYPES.has(meta[u.index]?.nodeType ?? '');
    if (isHref || isCard) {
      const a = assessUrl(u.text, settings);
      if (a) out.push(finding(u, 0, u.text.length, a));
      continue;
    }
    if (!u.loc.visible || u.loc.kind === 'attr') continue;
    for (const m of u.text.matchAll(BARE_URL)) {
      const raw = m[0].replace(TRAILING_PUNCT, '');
      const a = assessUrl(raw, settings);
      if (a) out.push(finding(u, m.index, m.index + raw.length, a));
    }
  }
  return out;
}
