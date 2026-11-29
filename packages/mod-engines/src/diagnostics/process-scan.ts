import { execFile } from "node:child_process";
import * as fs from "node:fs";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type RunningProcess = {
  /** Lowercased executable path. */
  path: string;
  /**
   * Lowercased path with junctions/symlinks resolved, when it differs from `path`. Xbox app (Game
   * Pass) games run from a `WindowsApps\<Package>` junction that points at the mutable install
   * (`<gamingRoot>\<Game>\Content`) — often on another drive — so the reported path shares no prefix
   * with the install path we record. Without this the "is the game running?" guard is blind to every
   * Xbox install and would let an install extract over a running game.
   */
  realPath?: string;
  /** Process start time (epoch ms), or 0 if it couldn't be read. */
  started: number;
};

/**
 * Resolve a package-junction executable path to its real location. Deliberately narrow: only paths
 * inside a `WindowsApps` package are resolved, so a normal scan does no extra filesystem work (the
 * realpath syscall per process would otherwise cost more than the scan itself). Returns undefined
 * when the path isn't junction-prone, can't be resolved, or already equals its real path.
 */
async function resolvePackageJunction(lowerPath: string): Promise<string | undefined> {
  if (!lowerPath.includes("\\windowsapps\\")) return undefined;
  try {
    // The native (Win32) resolver, as before the async conversion: the JS realpath walks components
    // itself and does not follow WindowsApps package junctions the way GetFinalPathNameByHandle does.
    const real = (await realpathNative(lowerPath)).toLowerCase();
    return real === lowerPath ? undefined : real;
  } catch {
    return undefined; // unreadable/ACL-locked package — the raw path is all we have
  }
}

// PowerShell that emits "execPath|epochMillis" per process with a readable path + start time.
// StartTime throws for some system processes, so each is wrapped in try/catch and skipped.
const PROCESS_LIST_SCRIPT = `
Get-Process | Where-Object { $_.Path } | ForEach-Object {
  try { $ms = [DateTimeOffset]$_.StartTime; "$($_.Path)|$($ms.ToUnixTimeMilliseconds())" } catch {}
}`;

/**
 * How long a completed scan is reused. Two pollers share it: CoD health (every 5s) and the desktop
 * injection-state poll (every 15s). The age is measured from when the scan *finished* (a scan takes
 * ~150-500ms), so a fixed 5s poll typically reuses each scan for the next two ticks and rescans on the
 * third — about a third of the PowerShell spawns — and the 15s poll rides along. 10s staleness is fine
 * for "is it running / when did it start" status; mutation guards and post-launch checks pass
 * `{ fresh: true }`.
 */
export const PROCESS_SCAN_TTL_MS = 10_000;

const realpathNative = promisify(fs.realpath.native);

// `startedAt` orders writes: a slow non-fresh scan that resolves after a later `fresh` one must not
// overwrite the newer snapshot.
let scanCache: { at: number; startedAt: number; procs: RunningProcess[] } | null = null;
let scanInFlight: Promise<RunningProcess[] | null> | null = null;

/** Drop the cached scan (tests; or after something that changes what's running, e.g. a launch). */
export function invalidateProcessScanCache(): void {
  scanCache = null;
}

/**
 * Currently-running processes (path + start time), or `null` when we can't tell (non-Windows, or the
 * query failed/timed out). Served from a shared short-TTL cache (`PROCESS_SCAN_TTL_MS`) with concurrent
 * callers sharing one in-flight PowerShell spawn. `{ fresh: true }` skips both the cache and any scan
 * already in flight (which may have started before the caller's launch/close) and refreshes the cache
 * with its result. A failed scan (`null`) is never cached.
 *
 * Used to answer "is the game running?" and "when did it start?" so a bundle can tell a real fault
 * from a game-not-launched non-issue, and (with the injection probe) whether the mod loader ran this session. Paths never leave the main process — only derived booleans/timestamps do.
 *
 * Windows-only for now (the games this ships for run on Windows). One query per bundle, not per game.
 * Uses `-EncodedCommand` (base64 UTF-16LE) so the script needs no shell-quote escaping.
 */
export async function listRunningProcesses(options: { fresh?: boolean } = {}): Promise<RunningProcess[] | null> {
  if (process.platform !== "win32") return null;
  if (!options.fresh) {
    if (scanCache && Date.now() - scanCache.at < PROCESS_SCAN_TTL_MS) return scanCache.procs;
    if (scanInFlight) return scanInFlight;
  }
  const startedAt = Date.now();
  const scan = scanProcesses();
  scanInFlight = scan;
  try {
    const procs = await scan;
    if (procs !== null && (!scanCache || startedAt >= scanCache.startedAt)) {
      scanCache = { at: Date.now(), startedAt, procs };
    }
    return procs;
  } finally {
    if (scanInFlight === scan) scanInFlight = null;
  }
}

async function scanProcesses(): Promise<RunningProcess[] | null> {
  try {
    const encoded = Buffer.from(PROCESS_LIST_SCRIPT, "utf16le").toString("base64");
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
      {
        timeout: 5000,
        maxBuffer: 8 * 1024 * 1024,
        windowsHide: true,
      },
    );
    const parsed: Array<{ path: string; started: number }> = [];
    for (const line of stdout.split(/\r?\n/)) {
      const trimmed = line.trim();
      const sep = trimmed.lastIndexOf("|");
      if (sep <= 0) continue;
      const path = trimmed.slice(0, sep).toLowerCase();
      const started = Number(trimmed.slice(sep + 1)) || 0;
      if (!path) continue;
      parsed.push({ path, started });
    }
    return await Promise.all(
      parsed.map(async ({ path, started }): Promise<RunningProcess> => {
        const realPath = await resolvePackageJunction(path);
        return realPath ? { path, realPath, started } : { path, started };
      }),
    );
  } catch {
    return null;
  }
}

/**
 * Narrow fallback for safety-critical mutation guards that only need one executable name. The full
 * path scan above can occasionally be unavailable while Windows is busy; a second independent query
 * lets callers distinguish "definitely not running" from "still unknown" without failing open.
 */
export async function isWindowsProcessRunningByName(executableName: string): Promise<boolean | null> {
  if (process.platform !== "win32" || !/^[a-z0-9][a-z0-9_.-]*\.exe$/i.test(executableName)) return null;
  const processName = executableName.slice(0, -4);
  const script = `
$match = Get-Process -Name '${processName}' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($null -eq $match) { '0' } else { '1' }
`;
  try {
    const encoded = Buffer.from(script, "utf16le").toString("base64");
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
      { timeout: 5000, maxBuffer: 1024 * 1024, windowsHide: true },
    );
    const result = stdout.trim();
    if (result === "0") return false;
    if (result === "1") return true;
    return null;
  } catch {
    return null;
  }
}

/** Path-boundary match so "…/WP" never matches "…/WProng". */
function pathIsUnder(procPath: string, root: string): boolean {
  return procPath === root || procPath.startsWith(`${root}\\`) || procPath.startsWith(`${root}/`);
}

/** A process counts as under `root` by either its reported path or its junction-resolved one. */
function isUnder(proc: RunningProcess, root: string): boolean {
  return pathIsUnder(proc.path, root) || (proc.realPath !== undefined && pathIsUnder(proc.realPath, root));
}

function normalizeRoot(installPath: string): string {
  return installPath.toLowerCase().replace(/[\\/]+$/, "");
}

/**
 * Whether any running process's executable lives under `installPath` (i.e. the game is running).
 * `null` when undecidable — the scan was unavailable, or we have no recorded install path to match.
 */
export function isProcessRunningUnder(installPath: string | null, procs: RunningProcess[] | null): boolean | null {
  if (procs == null || !installPath) return null;
  const root = normalizeRoot(installPath);
  return procs.some((p) => isUnder(p, root));
}

/**
 * Start time (epoch ms) of the EARLIEST running process under `installPath` — the game's own launch,
 * since the main exe starts first and children (anticheat, crash handlers, second-stage exes) spawn
 * later. The mod loader injects at that launch, so the earliest start is what its log should beat.
 * `null` when undeterminable (scan unavailable, no install path, nothing running, unreadable times).
 */
export function gameStartUnder(installPath: string | null, procs: RunningProcess[] | null): number | null {
  if (procs == null || !installPath) return null;
  const root = normalizeRoot(installPath);
  const starts = procs.filter((p) => isUnder(p, root) && p.started > 0).map((p) => p.started);
  return starts.length > 0 ? Math.min(...starts) : null;
}
