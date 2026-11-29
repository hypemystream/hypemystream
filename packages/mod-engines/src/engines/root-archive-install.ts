import * as fs from "node:fs";
import * as path from "node:path";
import AdmZip from "adm-zip";
import extract from "extract-zip";
import { getEngineHost } from "../host";
import { downloadFileWithNet } from "../mod-installer";
import type { InstallConflict } from "../shared/game-types";

/**
 * Root-level mod archives shared by the engines whose mod is a few files dropped next to the game
 * exe (GTA's interleaved footprint, the Insomniac winmm.dll proxy). The download/extract reports what
 * it wrote and what was already there, so the caller's footprint claims only our own files; the
 * quarantine moves another mod's files into a backup folder inside the game directory.
 */

/** Backup folder (inside the game directory) that conflict recovery moves foreign files into. */
export const CONFLICT_BACKUP_DIR = ".hms-conflict-backups";

function toForwardSlashes(p: string): string {
  return p.split(path.sep).join("/");
}

/**
 * Download + extract a mod zip into the game folder `gamePath`,
 * reporting the rels written and which were on
 * disk BEFORE their entry was written (interleaved paths under scripts/ etc. may be the streamer's —
 * never claimed as ours unless the prior footprint proves otherwise; the caller resolves that via
 * computeInheritableRels + buildFootprintFiles). Existence is sampled only on the FIRST encounter of
 * a rel — a duplicate entry inside one zip would otherwise see our own first copy and self-demote.
 * We deliberately do NOT write the old `scripts/rarvibe-version.txt` / `rarvibe-install-manifest.json`
 * — version comes from the catalog and the file list is the app-data footprint (MOD-NORMALIZATION.md §3,§4).
 */
export async function installModArchiveHashed(
  gamePath: string,
  zipUrl: string,
  allowedFiles?: readonly string[],
  label = "mod",
): Promise<{ rels: string[]; preexistedRels: Set<string> }> {
  const tmpFile = path.join(getEngineHost().tempDir(), `hms-mod-${Date.now()}.zip`);
  const rels: string[] = [];
  const seen = new Set<string>();
  const preexistedRels = new Set<string>();
  try {
    await downloadFileWithNet(zipUrl, tmpFile);
    if (allowedFiles) {
      const expected = new Map(allowedFiles.map((rel) => [rel.toLowerCase(), rel]));
      const found = new Set<string>();
      for (const entry of new AdmZip(tmpFile).getEntries()) {
        if (entry.isDirectory) continue;
        const rel = entry.entryName.replaceAll("\\", "/");
        const key = rel.toLowerCase();
        if (!expected.has(key)) throw new Error(`The ${label} mod archive contains an unexpected file: ${rel}`);
        if (found.has(key)) throw new Error(`The ${label} mod archive contains a duplicate file: ${rel}`);
        found.add(key);
      }
      const missing = Array.from(expected, ([key, rel]) => (!found.has(key) ? rel : null)).filter(
        (rel): rel is string => rel !== null,
      );
      if (missing.length > 0) throw new Error(`The ${label} mod archive is missing: ${missing.join(", ")}`);
    }
    await extract(tmpFile, {
      dir: gamePath,
      onEntry: (entry) => {
        const fileName = (entry as { fileName?: unknown }).fileName;
        if (typeof fileName !== "string") return;
        if (fileName.endsWith("/")) return;
        if (fileName.startsWith("__MACOSX/")) return;
        const rel = toForwardSlashes(fileName);
        // Case-insensitive like the reap compare: on Windows a case-variant duplicate lands on the
        // SAME file, so the second encounter would sample our own first write and self-demote.
        const key = rel.toLowerCase();
        if (seen.has(key)) return; // duplicate entry — first encounter already sampled
        seen.add(key);
        rels.push(rel);
        // Sample existence BEFORE this entry is written so a file the streamer already had at that
        // interleaved path (under scripts/, etc.) is never claimed as ours and later deleted.
        if (fs.existsSync(path.join(gamePath, ...rel.split("/")))) preexistedRels.add(rel);
      },
    });
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore cleanup failure */
    }
  }
  return { rels, preexistedRels };
}

export function quarantineConflict(
  installPath: string,
  backupRelativePath: string,
  conflict: InstallConflict,
): { quarantined: string[]; failed: string[] } {
  const root = path.resolve(installPath);
  const backupRoot = path.resolve(root, backupRelativePath);
  if (!backupRoot.startsWith(root + path.sep)) throw new Error("Conflict backup path escaped the game directory");

  const moved: Array<{ rel: string; source: string; destination: string }> = [];
  try {
    for (const rel of conflict.paths) {
      const source = path.resolve(root, rel);
      const destination = path.resolve(backupRoot, rel);
      if (!source.startsWith(root + path.sep) || !destination.startsWith(backupRoot + path.sep)) {
        throw new Error(`Unsafe conflict path: ${rel}`);
      }
      if (!fs.existsSync(source)) continue;
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.renameSync(source, destination);
      moved.push({ rel, source, destination });
    }
    return { quarantined: moved.map((entry) => entry.rel), failed: [] };
  } catch {
    const failed = conflict.paths.filter((rel) => !moved.some((entry) => entry.rel === rel));
    for (const entry of moved.reverse()) {
      try {
        fs.mkdirSync(path.dirname(entry.source), { recursive: true });
        fs.renameSync(entry.destination, entry.source);
      } catch {
        failed.push(entry.rel);
      }
    }
    return { quarantined: [], failed: [...new Set(failed)] };
  }
}
