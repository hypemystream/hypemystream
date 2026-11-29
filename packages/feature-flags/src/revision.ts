import { fnv1a32 } from "./bucket";

/**
 * A short fingerprint of the rule rows, carried on the presence heartbeat so the desktop refetches flags
 * only when something changed. Order-insensitive; any update or deletion changes it. `"empty"` when there
 * are no rows.
 */
export function computeRevision(rows: ReadonlyArray<{ key: string; updatedAt: string }>): string {
  if (rows.length === 0) return "empty";
  const lines = rows.map((row) => `${row.key}@${row.updatedAt}`).sort();
  return fnv1a32(lines.join("\n")).toString(16).padStart(8, "0");
}
