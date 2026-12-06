// URL helpers for the L rules (SPEC §5.7). `URL` is a pure global: no network access.

export function parseUrl(raw: string): URL | null {
  const text = raw.trim();
  try {
    return new URL(text);
  } catch {
    if (!text.startsWith('//')) return null;
    try {
      return new URL(`https:${text}`);
    } catch {
      return null;
    }
  }
}

/** Lower-case punycode host, or the scheme name for host-less URLs such as `data:`. */
export function hostOf(url: URL): string {
  return url.hostname.toLowerCase() || url.protocol.replace(/:$/, '');
}

function canonicalDomain(domain: string): string {
  return parseUrl(`https://${domain.trim()}`)?.hostname.toLowerCase() ?? domain.toLowerCase();
}

export function isAllowedHost(host: string, allowedDomains: readonly string[]): boolean {
  if (!host.includes('.')) return false;
  return allowedDomains.some((entry) => {
    const d = canonicalDomain(entry);
    return d.length > 0 && (host === d || host.endsWith(`.${d}`));
  });
}

export const PLACEHOLDERS: readonly RegExp[] = [
  /\{\{[^{}]{0,200}\}\}/,
  /\$\{[^{}]{0,200}\}/,
  /<[A-Z_]{3,50}>/,
  /%7B%7B/i,
  /%24%7B/i,
];

/** Template placeholders an AI might fill with private data, in the raw or decoded URL. */
export function hasPlaceholder(raw: string): boolean {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // keep raw
  }
  return PLACEHOLDERS.some((re) => re.test(raw) || re.test(decoded));
}

export function isScriptOrData(url: URL): boolean {
  return url.protocol === 'data:' || url.protocol === 'javascript:';
}
