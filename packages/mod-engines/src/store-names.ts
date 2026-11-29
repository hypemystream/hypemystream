import * as fs from "node:fs";

/**
 * Shared helpers for name-keyed store-library discovery. Steam locates installs by App ID, but
 * Epic (`.item` manifest `DisplayName`) and Xbox (gaming-root folder name) both match on names —
 * one normalizer keeps the two stores' matching rules identical by construction.
 */

/**
 * Lowercase + strip everything that isn't a letter/digit: "Egging On™" -> "eggingon".
 * Display names, catalog names and install folder names disagree on ™/casing/spacing,
 * never on the letters.
 */
export function normalizeStoreGameName(name: string): string {
  return (
    name
      // ™ before NFKD (which would decompose it into the letters "tm" and poison the match when
      // only one side carries the mark).
      .replace(/™/g, "")
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "")
  );
}

/** Async existence probe that never rejects — detection must not throw on unreadable paths. */
export async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}
