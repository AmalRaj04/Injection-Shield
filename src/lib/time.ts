/** Current time as an ISO-8601 UTC string. Injected so storage and pipeline code are testable. */
export type Clock = () => string;

export const systemClock: Clock = () => new Date().toISOString();

const HOUR_MS = 3_600_000;

/** Whole hours between two ISO timestamps (b − a); NaN-safe (invalid input counts as very old). */
export function hoursBetween(a: string, b: string): number {
  const diff = Date.parse(b) - Date.parse(a);
  return Number.isNaN(diff) ? Number.POSITIVE_INFINITY : diff / HOUR_MS;
}
