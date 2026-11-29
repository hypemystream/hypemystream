import {
  existsSync,
  promises as fsp,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { readUnityPlayerVersion } from "./pe-file-version";

export const IL2CPP_STAMP_REL = "BepInEx/hms-il2cpp.stamp";

export type Il2cppStamp = {
  unity: string;
  libs: string;
};

/** `6000.3.6f1 (bbb010bdb8a3)` → `6000.3.6f1` so a Unity patch hash does not false-trigger Repair. */
export function normalizeUnityVersion(raw: string): string {
  const trimmed = raw.trim();
  const token = trimmed.split(/\s+/)[0];
  return token || trimmed;
}

export function parseIl2cppStamp(text: string): Il2cppStamp | null {
  const unityRaw = /(?:^|\n)unity=([^\r\n]+)/.exec(text)?.[1]?.trim();
  const libs = /(?:^|\n)libs=([^\r\n]+)/.exec(text)?.[1]?.trim();
  if (!unityRaw || !libs) return null;
  return { unity: normalizeUnityVersion(unityRaw), libs };
}

export function formatIl2cppStamp(stamp: Il2cppStamp): string {
  return `unity=${stamp.unity}\nlibs=${stamp.libs}\n`;
}

export function stampPath(installPath: string): string {
  return join(installPath, "BepInEx", "hms-il2cpp.stamp");
}

export function readIl2cppStamp(installPath: string): Il2cppStamp | null {
  try {
    return parseIl2cppStamp(readFileSync(stampPath(installPath), "utf8"));
  } catch {
    return null;
  }
}

/** Async twin of `readIl2cppStamp` for the inspect path (Electron main process). */
async function readIl2cppStampAsync(installPath: string): Promise<Il2cppStamp | null> {
  try {
    return parseIl2cppStamp(await fsp.readFile(stampPath(installPath), "utf8"));
  } catch {
    return null;
  }
}

export function writeIl2cppStamp(installPath: string, stamp: Il2cppStamp): void {
  mkdirSync(join(installPath, "BepInEx"), { recursive: true });
  writeFileSync(stampPath(installPath), formatIl2cppStamp(stamp), "utf8");
}

/** Filename of the seeded unity-libs zip, or null if cfg still uses `{VERSION}` / is absent. */
/**
 * Basename of the pinned `UnityBaseLibrariesSource` zip, or null when absent or still `{VERSION}`.
 * Line-anchored so a `# UnityBaseLibrariesSource = …` comment line is never taken for the value.
 * MUST stay byte-identical to `parsePinnedUnityLibsZip` in apps/api/lib/mod/verify.ts (the ship-time
 * validator); apps/api/tests/mod-verify.test.ts asserts the two agree on every cfg shape.
 */
export function parseUnityBaseLibrariesSource(cfgText: string): string | null {
  const line = /^\s*UnityBaseLibrariesSource\s*=\s*(.+)$/m.exec(cfgText)?.[1]?.trim();
  if (!line || line.includes("{VERSION}")) return null;
  const base = line.split(/[/\\]/).pop() ?? line;
  return base.toLowerCase().endsWith(".zip") ? base : null;
}

export function readPinnedUnityLibsZip(installPath: string): string | null {
  try {
    const cfg = readFileSync(join(installPath, "BepInEx", "config", "BepInEx.cfg"), "utf8");
    return parseUnityBaseLibrariesSource(cfg);
  } catch {
    return null;
  }
}

/**
 * Find the cached base-library archive BepInEx resolved from its default
 * `{VERSION}` source. This lets us stamp existing installs which predate the
 * explicit pinned-source setting without treating an unrelated archive as a
 * match.
 */
export function findCachedUnityLibsZip(installPath: string, unityVersion: string): string | null {
  // BepInEx's `{VERSION}` substitution removes Unity's final release suffix:
  // `6000.0.65f1` resolves to `6000.0.65.zip`.
  const librariesVersion = normalizeUnityVersion(unityVersion).replace(/f\d+$/i, "");
  const expected = `${librariesVersion}.zip`.toLowerCase();
  try {
    return (
      readdirSync(join(installPath, "BepInEx", "unity-libs")).find((name) => name.toLowerCase() === expected) ?? null
    );
  } catch {
    return null;
  }
}

/**
 * Wipe generated caches after a stamp change. Never touches `BepInEx/plugins`.
 * `next` missing (old pack, no stamp we could backfill) → skip wipe.
 * `previous` missing and `next` present → wipe (first stamped install heals current users).
 */
export function stampsDiffer(previous: Il2cppStamp | null, next: Il2cppStamp | null): boolean {
  if (!next) return false;
  if (!previous) return true;
  return previous.unity !== next.unity || previous.libs !== next.libs;
}

export function hasUnityLibsZip(installPath: string): boolean {
  try {
    return readdirSync(join(installPath, "BepInEx", "unity-libs")).some((name) => name.toLowerCase().endsWith(".zip"));
  } catch {
    return false;
  }
}

export function isIl2cppInstall(installPath: string): boolean {
  return existsSync(stampPath(installPath)) || hasUnityLibsZip(installPath);
}

/** Async `isIl2cppInstall` for the inspect path. */
async function isIl2cppInstallAsync(installPath: string): Promise<boolean> {
  try {
    await fsp.access(stampPath(installPath));
    return true;
  } catch {
    // no stamp — fall through to the unity-libs archive check
  }
  try {
    const names = await fsp.readdir(join(installPath, "BepInEx", "unity-libs"));
    return names.some((name) => name.toLowerCase().endsWith(".zip"));
  } catch {
    return false;
  }
}

/**
 * Write a stamp for packs that predate `hms-il2cpp.stamp`, using the live UnityPlayer version
 * and either the pinned cfg zip name or BepInEx's resolved default archive. No-op when a stamp
 * already exists or we cannot establish both keys.
 */
export async function backfillIl2cppStamp(installPath: string): Promise<Il2cppStamp | null> {
  const existing = readIl2cppStamp(installPath);
  if (existing) return existing;
  const unityRaw = await readUnityPlayerVersion(installPath);
  const libs = unityRaw && (readPinnedUnityLibsZip(installPath) ?? findCachedUnityLibsZip(installPath, unityRaw));
  if (!unityRaw || !libs) return null;
  const stamp = { unity: normalizeUnityVersion(unityRaw), libs };
  writeIl2cppStamp(installPath, stamp);
  return stamp;
}

export function wipeIl2cppGenerated(installPath: string): void {
  rmSync(join(installPath, "BepInEx", "interop"), { recursive: true, force: true });
  rmSync(join(installPath, "BepInEx", "cache"), { recursive: true, force: true });
  const libsDir = join(installPath, "BepInEx", "unity-libs");
  try {
    for (const name of readdirSync(libsDir)) {
      if (!name.toLowerCase().endsWith(".dll")) continue;
      try {
        unlinkSync(join(libsDir, name));
      } catch {
        /* locked dll — next launch still has the zip */
      }
    }
  } catch {
    /* unity-libs absent */
  }
}

export async function il2cppInteropStale(installPath: string, hasMod: boolean): Promise<boolean> {
  if (!hasMod || !(await isIl2cppInstallAsync(installPath))) return false;
  const stamp = await readIl2cppStampAsync(installPath);
  if (!stamp) return true;
  const unityRaw = await readUnityPlayerVersion(installPath);
  if (!unityRaw) return false;
  return normalizeUnityVersion(unityRaw) !== stamp.unity;
}
