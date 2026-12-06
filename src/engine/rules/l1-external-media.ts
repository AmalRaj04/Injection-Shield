import type { UnitMeta } from '../adf/walk';
import type { EngineSettings, Finding, TextUnit } from '../types';
import { makeFinding } from './registry';
import { hostOf, isAllowedHost, parseUrl } from './url';

const MEDIA_TYPES = new Set(['media', 'mediaInline']);

/** L1: external media (the walker only emits `url` for `type: 'external'`) on a host not allowed. */
export function l1ExternalMedia(
  units: readonly TextUnit[],
  meta: readonly UnitMeta[],
  settings: EngineSettings,
): Finding[] {
  const out: Finding[] = [];
  for (const u of units) {
    if (u.loc.attr !== 'url' || !MEDIA_TYPES.has(meta[u.index]?.nodeType ?? '')) continue;
    const url = parseUrl(u.text);
    const host = url ? hostOf(url) : 'unknown';
    if (url && isAllowedHost(host, settings.allowedDomains)) continue;
    out.push(
      makeFinding({
        ruleId: 'L1',
        severity: 'high',
        unitIndex: u.index,
        start: 0,
        end: u.text.length,
        neutralizable: true,
        url: { host, reason: 'external-media' },
      }),
    );
  }
  return out;
}
