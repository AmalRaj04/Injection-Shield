/**
 * Canonical JSON: object keys sorted, no whitespace, values that JSON omits (undefined, functions)
 * omitted from objects and written as null in arrays. Hashing itself happens outside the engine.
 */
export function stableStringify(value: unknown): string {
  return encode(value) ?? 'null';
}

function encode(value: unknown): string | undefined {
  if (value === null || typeof value !== 'object') {
    return typeof value === 'function' ? undefined : JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => encode(v) ?? 'null').join(',')}]`;
  }
  const entries = Object.keys(value)
    .sort()
    .flatMap((key) => {
      const encoded = encode((value as Record<string, unknown>)[key]);
      return encoded === undefined ? [] : [`${JSON.stringify(key)}:${encoded}`];
    });
  return `{${entries.join(',')}}`;
}
