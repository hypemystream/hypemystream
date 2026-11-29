import * as fs from "node:fs";
import * as path from "node:path";
import type { InjectionProbe, InjectionVerdict } from "../shared/diagnostics-types";

// Log mtime within this window before the recorded game-start still counts as "this session"
// (clock skew between the process start time and the filesystem timestamp).
const LOG_SKEW_MS = 5000;
// Cap the MoTW scan so a huge plugin set can't turn one probe into hundreds of stat calls.
const MAX_MOTW_DLLS = 10;

function exists(p: string): boolean {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

async function existsAsync(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Whether a file carries a Mark-of-the-Web (Zone.Identifier ADS). Windows-only; null off-Windows. */
function hasMarkOfTheWeb(file: string): boolean | null {
  if (process.platform !== "win32") return null;
  try {
    return fs.existsSync(`${file}:Zone.Identifier`);
  } catch {
    return null;
  }
}

async function hasMarkOfTheWebAsync(file: string): Promise<boolean | null> {
  if (process.platform !== "win32") return null;
  return existsAsync(`${file}:Zone.Identifier`);
}

/** doorstop_config.ini `[General] enabled = true|false` (skips `debug_enabled` — different key). */
function parseDoorstopEnabled(cfg: string): boolean | null {
  const m = cfg.match(/^[ \t]*enabled[ \t]*=[ \t]*(true|false)/im);
  return m ? m[1].toLowerCase() === "true" : null;
}

function readDoorstopEnabled(configPath: string): boolean | null {
  try {
    return parseDoorstopEnabled(fs.readFileSync(configPath, "utf8"));
  } catch {
    return null;
  }
}

async function readDoorstopEnabledAsync(configPath: string): Promise<boolean | null> {
  try {
    return parseDoorstopEnabled(await fs.promises.readFile(configPath, "utf8"));
  } catch {
    return null;
  }
}

/**
 * One engine's probe targets, before any disk access (so the sync and async probes share the spec).
 * `loaderCandidates` are tried in order and the first that exists is the loader; when none exists the
 * first is used (→ loaderPresent false).
 */
type InjectionSpec = {
  /** The loader/proxy DLL that must load first (presence + MoTW). */
  loaderCandidates: string[];
  /** The log the loader writes when it runs — fresh vs. game-start decides "ran this session". */
  logPath: string;
  /** Config whose `enabled` toggle gates the loader (unity doorstop); null when the engine has none. */
  enabledConfigPath: string | null;
  /** DLLs to sample for Mark-of-the-Web after the resolved loader (which is always sampled first). */
  extraMotwCandidates: string[];
};

const findOwned = (owned: string[], name: RegExp): string | undefined => owned.find((rel) => name.test(rel));

/**
 * Per-engine mapping from (install path, owned files) → the loader/log to inspect. Each mod loader
 * writes a log on load and rides a proxy DLL, so the same three signals (present / ran-this-session /
 * MoTW) apply — only the filenames differ. Returns null when we can't locate the loader (→ the probe
 * returns null → the classifier keeps the hedged `mod-not-loading`, never a false certainty).
 *
 *   - unity   BepInEx:      winhttp.dll doorstop → BepInEx/LogOutput.log (+ doorstop_config.ini toggle).
 *   - gta     ScriptHookV:  ScriptHookV.dll → ScriptHookV.log (both flat in the game root).
 *   - unreal  UE4SS:        dwmapi.dll proxy next to UE4SS.dll → UE4SS.log (nested; derived from the footprint).
 */
const ENGINE_SPECS: Record<string, (installPath: string, owned: string[]) => InjectionSpec | null> = {
  unity: (ip, owned) => {
    // Native hosts do not use Doorstop. A missing winhttp.dll cannot diagnose their startup.
    if (owned.some((rel) => /^(?:HypeMyStream|Mods)[\\/][^\\/]+[\\/]EmbeddedServer\.dll$/i.test(rel))) return null;
    return {
      loaderCandidates: [path.join(ip, "winhttp.dll")],
      logPath: path.join(ip, "BepInEx", "LogOutput.log"),
      enabledConfigPath: path.join(ip, "doorstop_config.ini"),
      extraMotwCandidates: [],
    };
  },
  gta: (ip) => ({
    loaderCandidates: [path.join(ip, "ScriptHookV.dll")],
    logPath: path.join(ip, "ScriptHookV.log"),
    enabledConfigPath: null,
    extraMotwCandidates: [path.join(ip, "dinput8.dll")],
  }),
  unreal: (ip, owned) => {
    // UE4SS lives under a game-specific …/Binaries/Win64(/ue4ss) — locate it from what we installed.
    // UE4SS.log sits next to UE4SS.dll. The loader Windows actually loads is the dwmapi.dll proxy, so
    // `loaderPresent` must track dwmapi (a deleted proxy = loader-disabled, not blocked): take its exact
    // path from the footprint if recorded, else probe both known layouts — next to UE4SS.dll (flat) and
    // one level up in Binaries/Win64 (ue4ss-subdir). Falls back to a non-existent path (→ loaderPresent
    // false → loader-disabled) rather than masking a missing proxy behind UE4SS.dll's presence.
    const ue4ssRel = findOwned(owned, /(^|[\\/])UE4SS\.dll$/i);
    if (!ue4ssRel) return null;
    const ue4ssPath = path.resolve(ip, ue4ssRel);
    const ue4ssDir = path.dirname(ue4ssPath);
    const dwmapiRel = findOwned(owned, /(^|[\\/])dwmapi\.dll$/i);
    const proxyCandidates = dwmapiRel
      ? [path.resolve(ip, dwmapiRel)]
      : [path.join(ue4ssDir, "dwmapi.dll"), path.join(path.dirname(ue4ssDir), "dwmapi.dll")];
    return {
      loaderCandidates: proxyCandidates,
      logPath: path.join(ue4ssDir, "UE4SS.log"),
      enabledConfigPath: null,
      extraMotwCandidates: [ue4ssPath],
    };
  },
};

function specFor(engine: string, installPath: string | null, ownedRelFiles: string[]): InjectionSpec | null {
  if (!installPath) return null;
  const spec = ENGINE_SPECS[engine];
  return spec ? spec(installPath, ownedRelFiles) : null;
}

/** MoTW: the loader loads first, so a mark on it is the most direct block signal; also sample owned DLLs. */
function motwTargets(loaderPath: string, spec: InjectionSpec, installPath: string, ownedRelFiles: string[]): string[] {
  return [
    loaderPath,
    ...spec.extraMotwCandidates,
    ...ownedRelFiles
      .filter((rel) => rel.toLowerCase().endsWith(".dll"))
      .slice(0, MAX_MOTW_DLLS)
      .map((rel) => path.resolve(installPath, rel)),
  ];
}

/** Did the loader run THIS session? `logMtimeMs` null = no log (→ never ran); undefined = unreadable. */
function ranThisSessionFrom(logMtimeMs: number | null | undefined, gameStart: number | null): boolean | null {
  if (logMtimeMs === null) return false;
  if (gameStart == null || gameStart <= 0 || logMtimeMs === undefined) return null;
  return logMtimeMs >= gameStart - LOG_SKEW_MS;
}

function classify(
  loaderPresent: boolean,
  loaderEnabled: boolean | null,
  ranThisSession: boolean | null,
  markOfTheWeb: boolean | null,
): InjectionProbe {
  let verdict: InjectionVerdict;
  if (ranThisSession === true) {
    verdict = "crashed";
  } else if (ranThisSession === false) {
    verdict = !loaderPresent || loaderEnabled === false ? "loader-disabled" : "blocked";
  } else {
    verdict = "unknown";
  }
  return { loaderPresent, loaderEnabled, ranThisSession, markOfTheWeb, verdict };
}

/**
 * Mod-loader injection probe. For a game whose mod bridge is dead while the game runs and the files are
 * intact (`mod-not-loading`), work out WHY the mod didn't load: was the loader blocked from running
 * (AV/SmartScreen), disabled/removed (a game update / config), or did it run and the mod crash?
 *
 * Engine-agnostic logic over a per-engine file spec (unity/gta/unreal). Returns null for engines with
 * no spec, no install path, or an unlocatable loader — the classifier then keeps the hedged fallback.
 */
export function probeInjection(
  engine: string,
  installPath: string | null,
  gameStart: number | null,
  ownedRelFiles: string[],
): InjectionProbe | null {
  const spec = specFor(engine, installPath, ownedRelFiles);
  if (!spec || !installPath) return null;

  const loaderPath = spec.loaderCandidates.find(exists) ?? spec.loaderCandidates[0]!;
  const loaderPresent = exists(loaderPath);
  const loaderEnabled = spec.enabledConfigPath ? readDoorstopEnabled(spec.enabledConfigPath) : null;

  // Its log is rewritten/appended on every injected launch; a mtime older than the game's start means
  // it never ran this run (the customer's signature). No log → never ran.
  let logMtimeMs: number | null | undefined = null;
  if (exists(spec.logPath)) {
    try {
      logMtimeMs = fs.statSync(spec.logPath).mtimeMs;
    } catch {
      logMtimeMs = undefined;
    }
  }

  let markOfTheWeb: boolean | null = null;
  for (const f of motwTargets(loaderPath, spec, installPath, ownedRelFiles)) {
    if (!exists(f)) continue;
    const m = hasMarkOfTheWeb(f);
    if (m === true) {
      markOfTheWeb = true;
      break;
    }
    if (m === false) markOfTheWeb = false;
  }

  return classify(loaderPresent, loaderEnabled, ranThisSessionFrom(logMtimeMs, gameStart), markOfTheWeb);
}

/**
 * Async `probeInjection` (same spec, same verdicts) for main-process callers on a poll — the desktop's
 * GET_INJECTION_STATE runs every 15s and the sync probe's per-file stats would block the window pump.
 * Independent probes run concurrently; MoTW keeps the sync probe's first-hit-wins order.
 */
export async function probeInjectionAsync(
  engine: string,
  installPath: string | null,
  gameStart: number | null,
  ownedRelFiles: string[],
): Promise<InjectionProbe | null> {
  const spec = specFor(engine, installPath, ownedRelFiles);
  if (!spec || !installPath) return null;

  const [candidatePresence, loaderEnabled, logMtimeMs] = await Promise.all([
    Promise.all(spec.loaderCandidates.map(existsAsync)),
    spec.enabledConfigPath ? readDoorstopEnabledAsync(spec.enabledConfigPath) : Promise.resolve(null),
    (async (): Promise<number | null | undefined> => {
      if (!(await existsAsync(spec.logPath))) return null;
      try {
        return (await fs.promises.stat(spec.logPath)).mtimeMs;
      } catch {
        return undefined;
      }
    })(),
  ]);
  const found = candidatePresence.indexOf(true);
  const loaderPath = spec.loaderCandidates[found >= 0 ? found : 0]!;
  const loaderPresent = found >= 0;

  const targets = motwTargets(loaderPath, spec, installPath, ownedRelFiles);
  const marks = await Promise.all(
    targets.map(async (f) => ((await existsAsync(f)) ? hasMarkOfTheWebAsync(f) : undefined)),
  );
  let markOfTheWeb: boolean | null = null;
  for (const m of marks) {
    if (m === true) {
      markOfTheWeb = true;
      break;
    }
    if (m === false) markOfTheWeb = false;
  }

  return classify(loaderPresent, loaderEnabled, ranThisSessionFrom(logMtimeMs, gameStart), markOfTheWeb);
}
