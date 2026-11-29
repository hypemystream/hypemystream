/** Small pure helpers shared inside the package. Never throw. */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A finite number clamped to [min, max]; anything else (NaN, strings, null) is the fallback. */
export function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  return Math.round(clampNumber(value, fallback, min, max));
}

export function sanitizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** Code-point safe truncation (never splits a surrogate pair). `ellipsis` replaces the last kept char with "…". */
export function truncateText(value: string, max: number, ellipsis = false): string {
  const chars = Array.from(value);
  if (chars.length <= max) return value;
  if (max <= 0) return "";
  if (!ellipsis) return chars.slice(0, max).join("");
  return `${chars
    .slice(0, max - 1)
    .join("")
    .trimEnd()}…`;
}

export function textLength(value: string): number {
  return Array.from(value).length;
}

/** UTF-8 byte length without TextEncoder (not in the ES2022 lib the API and desktop main compile against). */
export function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** Positive modulo: mod(-30, 360) = 330. */
export function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
