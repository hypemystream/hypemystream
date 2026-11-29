import * as fs from "node:fs";
import * as path from "node:path";
import type { DetectedGameInstall, Game, GameSetupStatus } from "../shared/game-types";
import type { EngineHandler, EngineInstallation } from "./types";

export type InstallSource = NonNullable<GameSetupStatus["installSource"]>;

export type ResolvedInstall = {
  path: string;
  source: InstallSource;
  /**
   * True when `path` came from the recorded installs.json entry — i.e. a copy the user (or a
   * completed install) already committed to. The install flow uses this to skip the which-copy
   * prompt on reinstalls: a recorded choice is never re-asked.
   */
  recorded: boolean;
  /**
   * Every install `detect()` found, in the handler's order — surfaced so GAME_CHECK_SETUP callers
   * can offer a choice when a game exists under more than one store WITHOUT paying for a second
   * scan. This is the same list this resolver already computed (both branches call `detect()`);
   * previously it was discarded after taking the first entry.
   */
  candidates: DetectedGameInstall[];
};

/** Case-insensitive resolved-path equality (Windows installs compare paths of mixed casing). */
function samePath(a: string, b: string): boolean {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
}

function isBelow(parent: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/**
 * Per-game memo of `handler.detect()`. GAME_CHECK_SETUP runs `resolveInstall` on every game-page open
 * and `detect()` always runs (it re-derives a recorded path's source and lists which-copy candidates),
 * so without this every navigation re-walked every store library. Concurrent callers (a page mount's
 * setup check + reportModConnected) share one in-flight scan. Callers that change what is on disk
 * (install / uninstall / set-dir / locate) must call `invalidateDetectCache`.
 */
const DETECT_TTL_MS = 15_000;
const detectCache = new Map<string, { at: number; result: Promise<EngineInstallation[]> }>();

export function detectCached(handler: EngineHandler, game: Game): Promise<EngineInstallation[]> {
  if (!handler.detect) return Promise.resolve([]);
  const hit = detectCache.get(game.id);
  if (hit && Date.now() - hit.at < DETECT_TTL_MS) return hit.result;
  const result = handler.detect(game);
  detectCache.set(game.id, { at: Date.now(), result });
  // A failed scan must not be served from cache for the rest of the TTL.
  result.catch(() => {
    if (detectCache.get(game.id)?.result === result) detectCache.delete(game.id);
  });
  return result;
}

/** Drop the detect memo for one game (or every game when omitted) after anything that changes disk state. */
export function invalidateDetectCache(gameId?: string): void {
  if (gameId === undefined) detectCache.clear();
  else detectCache.delete(gameId);
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

function toCandidate(install: EngineInstallation): DetectedGameInstall {
  return {
    path: install.path,
    label: install.label,
    source: install.source ?? "steam",
    details: install.details,
  };
}

/**
 * Resolve where a game lives on disk and HOW that path was arrived at. Precedence (unchanged from
 * the original resolveInstallPath): the recorded installs.json path, then an engine-owned fixed
 * path, then on-disk detection.
 *
 * The source of a recorded path is re-derived by matching it against `detect()`: installMod records
 * every successful install's path, so "recorded" does NOT mean "manually picked" — a Steam install
 * must keep reading as Steam after install, and a manually-picked folder under an Xbox gaming root
 * should read as Xbox. Only a recorded path detection can't account for is labeled "manual".
 */
export async function resolveInstall(
  handler: EngineHandler,
  game: Game,
  recordedPath: string | null,
): Promise<ResolvedInstall | null> {
  // Async: this is the first touch of the game's drive on every setup check, and a spun-down HDD
  // would otherwise freeze the main process (and with it the window pump) for the spin-up.
  if (recordedPath && (await pathExists(recordedPath))) {
    const detected = await detectCached(handler, game);
    const match = detected.find((inst) => samePath(inst.path, recordedPath));
    if (!match) {
      const detectedChildren = detected.filter((inst) => isBelow(recordedPath, inst.path));
      if (detectedChildren.length === 1) {
        const child = detectedChildren[0];
        return {
          path: child.path,
          source: child.source ?? "steam",
          recorded: true,
          candidates: detected.map(toCandidate),
        };
      }
    }
    return {
      path: recordedPath,
      source: match ? (match.source ?? "steam") : "manual",
      recorded: true,
      candidates: detected.map(toCandidate),
    };
  }
  // A self-resolving engine (hms-internal) owns a fixed path; this overrides `detect` unconditionally
  // and may point at a not-yet-created dir — `inspect` then reports installed:false, which is intended.
  if (handler.resolvePath) {
    const fixed = handler.resolvePath(game);
    return fixed ? { path: fixed, source: "fixed", recorded: false, candidates: [] } : null;
  }
  if (!handler.detect) return null;
  const installs = await detectCached(handler, game);
  const first = installs[0];
  return first
    ? { path: first.path, source: first.source ?? "steam", recorded: false, candidates: installs.map(toCandidate) }
    : null;
}
