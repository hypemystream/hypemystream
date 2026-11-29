import * as fs from "node:fs";
import { platform } from "node:os";
import * as path from "node:path";
import { log } from "../log";
import { isSteamLibraryInstall } from "../steam/library-folders";
import { normalizeStoreGameName, pathExists } from "../store-names";

/**
 * Xbox app (Game Pass PC) install discovery. Modern Xbox app installs live at
 * `<gamingRoot>\<Game Name>\Content` — the `Content` dir is the real game root (exe, `<Game>_Data`,
 * …), fully user-writable and moddable, unlike legacy `WindowsApps` packages which are ACL-locked
 * and deliberately never touched here. Each drive configured for Xbox installs carries a hidden
 * `<drive>:\.GamingRoot` file naming that drive's gaming folder; `<drive>:\XboxGames` is the
 * default when the file is absent or unreadable.
 *
 * Everything here is async for the same reason as `steam/library-folders.ts`: detection runs on the
 * Electron main process and must not block the message pump.
 */

/**
 * `.GamingRoot` header: a 4-byte ASCII magic "RGBX" followed by 4 further bytes (observed
 * `01 00 00 00`). The folder path starts at byte 8. Confirmed against a real file:
 *
 *     R G B X 01 00 00 00 X\0 b\0 o\0 x\0 G\0 a\0 m\0 e\0 s\0 \0\0
 *
 * The magic is ASCII, NOT UTF-16LE — decoding bytes 0–8 as UTF-16LE yields CJK garbage, so a
 * parser that compares that against "RGBX" can never match a real file.
 */
const GAMING_ROOT_MAGIC = "RGBX";
const GAMING_ROOT_HEADER_BYTES = 8;

/**
 * Parse a `.GamingRoot` file: ASCII magic "RGBX", 4 reserved bytes, then a NUL-terminated UTF-16LE
 * folder path relative to the drive root (e.g. "XboxGames"). Returns the relative path, or null on
 * any malformed input — never throws, the caller falls back to the default folder name.
 */
export function parseGamingRootBuffer(buf: Buffer): string | null {
  // Header + at least one UTF-16 code unit of path.
  if (buf.length < GAMING_ROOT_HEADER_BYTES + 2 || buf.length % 2 !== 0) return null;
  // latin1, not ascii: `ascii` masks the high bit, so 0xD2 would decode as "R" and let a garbage
  // buffer pass the magic check. latin1 maps bytes 1:1.
  if (buf.toString("latin1", 0, 4) !== GAMING_ROOT_MAGIC) return null;
  const decoded = buf.toString("utf16le", GAMING_ROOT_HEADER_BYTES);
  const nul = decoded.indexOf("\0");
  const rel = (nul === -1 ? decoded : decoded.slice(0, nul)).trim();
  if (!rel) return null;
  // Defensive: the value must stay a relative folder on the same drive. Win32 semantics
  // explicitly — .GamingRoot is a Windows-only artifact, but tests may run elsewhere.
  if (path.win32.isAbsolute(rel) || rel.split(/[\\/]/).includes("..")) return null;
  return rel;
}

/**
 * Find a game's install root under explicit gaming roots by folder-name match against the game's
 * display name. Returns the `Content` dir (the real game root) — a matching folder without a
 * `Content` dir is skipped, the manual folder pick is the escape hatch for those.
 */
export async function findXboxGameInstallPathInRoots(roots: string[], gameName: string): Promise<string | null> {
  const wanted = normalizeStoreGameName(gameName);
  if (!wanted) return null;
  for (const root of roots) {
    let entries: string[];
    try {
      entries = await fs.promises.readdir(root);
    } catch {
      continue; // missing or unreadable root
    }
    for (const name of entries) {
      if (normalizeStoreGameName(name) !== wanted) continue;
      const content = path.join(root, name, "Content");
      if (await pathExists(content)) return content;
    }
  }
  return null;
}

const DEFAULT_ROOT_FOLDER = "XboxGames";

/**
 * Gaming roots can change mid-session (a drive mounts, the user moves their install drive in the
 * Xbox app), so this uses the same short-TTL + in-flight-dedupe shape as `listSteamCommonGameDirs`:
 * the game-page mount burst shares one drive scan, but a just-configured drive appears within
 * seconds.
 */
const ROOTS_TTL_MS = 15_000;
let rootsCache: { at: number; roots: string[] } | null = null;
let rootsInFlight: Promise<string[]> | null = null;

/**
 * Discover every Xbox gaming root across drive letters C–Z: parse `<drive>:\.GamingRoot` when
 * present, otherwise fall back to `<drive>:\XboxGames`. Missing drives are just ENOENT — the scan
 * never rejects.
 */
export function listXboxGamingRoots(): Promise<string[]> {
  if (rootsCache && Date.now() - rootsCache.at < ROOTS_TTL_MS) {
    return Promise.resolve(rootsCache.roots);
  }
  if (!rootsInFlight) {
    rootsInFlight = scanGamingRoots()
      .then((roots) => {
        rootsCache = { at: Date.now(), roots };
        return roots;
      })
      .finally(() => {
        rootsInFlight = null;
      });
  }
  return rootsInFlight;
}

/**
 * Resolve one drive's gaming root from the `.GamingRoot` file at its root, falling back to
 * `<driveRoot>\XboxGames`. Takes the drive root as a path (rather than a letter) so tests can point
 * it at a temp dir — the `.GamingRoot` naming a NON-default folder is precisely the case the
 * fallback cannot rescue, so it has to be exercised against a real file.
 */
export async function resolveGamingRootIn(driveRoot: string): Promise<string | null> {
  try {
    const buf = await fs.promises.readFile(path.join(driveRoot, ".GamingRoot"));
    const rel = parseGamingRootBuffer(buf);
    if (rel) {
      // Split on either separator before joining: .GamingRoot always stores a Windows-style
      // relative path ("My Games\\Xbox"), but path.join only treats "\\" as a separator on win32.
      // Passing the raw string through would make a nested folder one literal directory name
      // anywhere else, so the resolved root would not exist and the drive would be skipped.
      const root = path.join(driveRoot, ...rel.split(/[\\/]/));
      if (await pathExists(root)) return root;
    }
  } catch {
    /* no .GamingRoot on this drive — fall through to the default folder */
  }
  const fallback = path.join(driveRoot, DEFAULT_ROOT_FOLDER);
  return (await pathExists(fallback)) ? fallback : null;
}

function gamingRootForDrive(drive: string): Promise<string | null> {
  return resolveGamingRootIn(`${drive}:\\`);
}

async function scanGamingRoots(): Promise<string[]> {
  if (platform() !== "win32") return [];
  const letters = Array.from({ length: 24 }, (_, i) => String.fromCharCode(67 + i)); // C–Z
  const found = await Promise.all(letters.map((l) => gamingRootForDrive(l)));
  const roots: string[] = [];
  const seen = new Set<string>();
  for (const root of found) {
    if (!root) continue;
    const key = root.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    roots.push(root);
  }
  if (roots.length > 0) log("info", "Xbox gaming roots detected", { roots });
  return roots;
}

/** Every `<root>\<Game>\Content` dir across all gaming roots (Content = the real game root). */
export async function listXboxGameContentDirs(): Promise<string[]> {
  const roots = await listXboxGamingRoots();
  const dirs: string[] = [];
  for (const root of roots) {
    let entries: string[];
    try {
      entries = await fs.promises.readdir(root);
    } catch {
      continue;
    }
    for (const name of entries) {
      const content = path.join(root, name, "Content");
      if (await pathExists(content)) dirs.push(content);
    }
  }
  return dirs;
}

/** Find a game's Xbox install (its `Content` dir) by display name, or null. */
export async function findXboxGameInstallPath(gameName: string): Promise<string | null> {
  const roots = await listXboxGamingRoots();
  if (roots.length === 0) return null;
  const found = await findXboxGameInstallPathInRoots(roots, gameName);
  if (found) log("info", "Game install auto-detected via Xbox gaming root", { gameName, path: found });
  return found;
}

/**
 * Is this path inside any known Xbox gaming root? Used as the launch guard — it deliberately also
 * catches manually-picked folders under an Xbox root, since those installs can't be started via
 * Steam either. A Steam library inside a gaming root is the exception (support #159): the Xbox app
 * lets you pick any folder (say `D:\Games`) and a Steam library can live under it, so a folder
 * Steam's own appmanifest says it installed is a Steam copy, not Game Pass.
 */
export async function isXboxInstallPath(p: string): Promise<boolean> {
  return isXboxInstallPathIn(await listXboxGamingRoots(), p);
}

/** `isXboxInstallPath` against explicit roots (tests point it at temp dirs). */
export async function isXboxInstallPathIn(roots: string[], p: string): Promise<boolean> {
  const resolved = path.resolve(p).toLowerCase();
  const underRoot = roots.some((root) => {
    const prefix = path.resolve(root).toLowerCase();
    return resolved === prefix || resolved.startsWith(prefix + path.sep);
  });
  return underRoot && !(await isSteamLibraryInstall(path.resolve(p)));
}
