// Internal helpers for the registry's `removeBy` calendar dates. Not exported from the package.

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Milliseconds at UTC midnight for a strict `YYYY-MM-DD` string, or null when malformed or non-existent. */
export function isoDateToUtcMs(value: string): number | null {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  // Reject dates that only parse by rolling over (e.g. 2026-02-31 → March 3).
  if (new Date(ms).toISOString().slice(0, 10) !== value) return null;
  return ms;
}

export function isIsoDate(value: string): boolean {
  return isoDateToUtcMs(value) !== null;
}
