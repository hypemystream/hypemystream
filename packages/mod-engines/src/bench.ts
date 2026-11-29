import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { probeInjection } from "./diagnostics/injection-probe";
import { gameStartUnder, isProcessRunningUnder, listRunningProcesses } from "./diagnostics/process-scan";
import { type ActionMapEntry, initMod, sendModCommand } from "./embedded-server/mod-client";
import { getFootprint, getInstallPath } from "./engines/install-state";
import { type ResolvedInstall, resolveInstall } from "./engines/resolve-install";
import { type EngineHandler, type InstallResult, type RuntimeResult, runtimeGateApplies } from "./engines/types";
import { epicLaunchUrl, findEpicAppByInstallPath } from "./epic/library";
import { getModEngineHandler } from "./handlers";
import { type EngineHost, getEngineHost, runWithEngineHost } from "./host";
import { downloadFile } from "./mod-installer";
import type { InjectionProbe } from "./shared/diagnostics-types";
import type { GameEngine } from "./shared/game-connection-types";
import type { Game, IpcResult } from "./shared/game-types";

/**
 * Bench-facing orchestration over the engine handlers. Every function takes the channel `host`
 * explicitly and runs inside `runWithEngineHost(host, …)`, so the ledger read/written is exactly
 * `host.appDataDir()` and concurrent calls for different channels never cross.
 * These mirror the desktop IPC flows (apps/desktop/src/main/ipc-handlers.ts GAME_*), minus the UI.
 */

function handlerFor(game: Game, handler?: EngineHandler): EngineHandler {
  const resolved = handler ?? getModEngineHandler(game.engine);
  if (!resolved) throw new Error(`@hms/mod-engines has no handler for engine '${game.engine}'`);
  return resolved;
}

/** (1) Resolve where a game lives: the channel's recorded path, then a fixed path, then store detection. */
export function resolveGameInstall(
  host: EngineHost,
  game: Game,
  options: { handler?: EngineHandler; recordedPath?: string | null } = {},
): Promise<ResolvedInstall | null> {
  return runWithEngineHost(host, () => {
    const handler = handlerFor(game, options.handler);
    const recorded = options.recordedPath === undefined ? getInstallPath(game.id) : options.recordedPath;
    return resolveInstall(handler, game, recorded);
  });
}

/** A mod archive to install: a local file, or a URL whose bytes must hash to `sha256` (hex). */
export type ModArtifact = { path: string } | { url: string; sha256: string };

export type MaterializedArtifact = { path: string; sha256: string; cleanup(): void };

function sha256File(file: string): string {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

/**
 * Turn an artifact into a verified local file. `{ path }` is used in place (never deleted);
 * `{ url, sha256 }` is downloaded (HTTPS, or loopback HTTP when `host.isDev`) into `host.tempDir()`
 * and rejected — file removed — unless its sha256 matches.
 */
export async function materializeArtifact(host: EngineHost, artifact: ModArtifact): Promise<MaterializedArtifact> {
  if ("path" in artifact) {
    if (!fs.existsSync(artifact.path)) throw new Error(`Artifact not found: ${artifact.path}`);
    return { path: artifact.path, sha256: sha256File(artifact.path), cleanup: () => {} };
  }
  const ext = path.extname(new URL(artifact.url).pathname) || ".zip";
  const dest = path.join(host.tempDir(), `hms-bench-artifact-${Date.now()}-${process.pid}${ext}`);
  await runWithEngineHost(host, () => downloadFile(artifact.url, dest));
  const actual = sha256File(dest);
  if (actual.toLowerCase() !== artifact.sha256.toLowerCase()) {
    fs.rmSync(dest, { force: true });
    throw new Error(`Artifact sha256 mismatch for ${artifact.url}: expected ${artifact.sha256}, got ${actual}`);
  }
  return { path: dest, sha256: actual, cleanup: () => fs.rmSync(dest, { force: true }) };
}

export type InstallFromArtifactOptions = {
  host: EngineHost;
  game: Game;
  installPath: string;
  artifact: ModArtifact;
  handler?: EngineHandler;
  /**
   * Run `ensureRuntime` first (UE4SS / ScriptHookV / CLEO) when the engine gates on a separate runtime
   * and it is missing/stale. Default true. Unity bundles BepInEx in the mod zip, so it never applies.
   */
  ensureRuntime?: boolean;
};

export type InstallFromArtifactResult = {
  runtime: RuntimeResult | null;
  install: InstallResult;
  artifactSha256: string;
};

/**
 * (3) Install a mod from a local or downloaded artifact through the REAL handler path, as the channel
 * `host` represents (its ledger records the install). The handler still hashes `game.modFileUrl` as the
 * recorded sourceHash — pass the catalog identity URL there so the desktop of that channel sees the
 * install as current; only the bytes come from the artifact. Note: with `host.isDev` and
 * HMS_DEV_MOD_BASE_URL set, gta/BO3 prefer that dev URL exactly like `bun run dev` does.
 */
export async function installModFromArtifact(options: InstallFromArtifactOptions): Promise<InstallFromArtifactResult> {
  const { host, game, installPath } = options;
  const handler = handlerFor(game, options.handler);
  if (!handler.installMod) throw new Error(`Engine '${game.engine}' has no mod installer`);
  const artifact = await materializeArtifact(host, options.artifact);
  const artifactUrl = pathToFileURL(artifact.path).toString();
  const artifactHost: EngineHost = {
    ...host,
    allowFileUrls: true,
    resolveModDownloadUrl: async () => artifactUrl,
  };
  try {
    return await runWithEngineHost(artifactHost, async () => {
      let runtime: RuntimeResult | null = null;
      if (
        options.ensureRuntime !== false &&
        runtimeGateApplies(handler, game) &&
        handler.inspect &&
        handler.ensureRuntime
      ) {
        const state = await handler.inspect(installPath, game);
        if (state.runtimeBaselineRequired || state.runtimeNeedsRepair || !state.runtimePresent) {
          runtime = await handler.ensureRuntime(installPath, game);
        }
      }
      const install = await (handler.installMod as NonNullable<EngineHandler["installMod"]>)(installPath, game);
      return { runtime, install, artifactSha256: artifact.sha256 };
    });
  } finally {
    artifact.cleanup();
  }
}

/** (4) Uninstall exactly the footprint recorded in the channel `host`'s ledger (+ runtime decref). */
export function uninstallMod(
  host: EngineHost,
  game: Game,
  installPath: string,
  handler?: EngineHandler,
): Promise<{ removed: string[]; failed: string[] }> {
  return runWithEngineHost(host, () => {
    const h = handlerFor(game, handler);
    if (!h.uninstall) throw new Error(`Engine '${game.engine}' has no uninstaller`);
    return h.uninstall(installPath, game);
  });
}

export type GameProcessState = {
  /** true/false, or null when the process scan could not decide (non-Windows / scan failure). */
  running: boolean | null;
  /** Epoch ms the earliest matching process started, when known. */
  startedAt: number | null;
};

/** (5a) Is a process running from under `installPath`? One PowerShell process scan (Windows). */
export async function checkGameRunning(installPath: string): Promise<GameProcessState> {
  // Fresh: the bench calls this right after launching/closing, which a cached scan could predate.
  const procs = await listRunningProcesses({ fresh: true });
  return { running: isProcessRunningUnder(installPath, procs), startedAt: gameStartUnder(installPath, procs) };
}

/**
 * (5b) Why didn't the loader inject? Uses the channel ledger's footprint for owned files. Returns null
 * for engines without a probe spec (only unity/gta/unreal have one) or an unlocatable loader.
 */
export function probeGameInjection(
  host: EngineHost,
  game: Game,
  installPath: string,
  gameStart: number | null,
): InjectionProbe | null {
  return runWithEngineHost(host, () => {
    const owned = getFootprint(installPath, game.id)?.files.map((f) => f.rel) ?? [];
    return probeInjection(game.engine, installPath, gameStart, owned);
  });
}

/**
 * (6) Launch the game the way the desktop does (Steam URI / Epic URI / direct exe per engine config).
 * An engine with no handler or no launcher of its own (e.g. a new engine still mid-bring-up) falls back
 * to the plain store launch: Epic when the install lives under an Epic library, else `steam://run`.
 */
export function launchGame(
  host: EngineHost,
  game: Game,
  installPath: string,
  handler?: EngineHandler,
): Promise<{ success: true }> {
  return runWithEngineHost(host, async () => {
    const h = handler ?? getModEngineHandler(game.engine);
    if (h?.launch) return h.launch(installPath, game);
    return storeLaunch(game, installPath);
  });
}

async function storeLaunch(game: Game, installPath: string): Promise<{ success: true }> {
  const epicApp = await findEpicAppByInstallPath(installPath);
  if (epicApp) {
    await getEngineHost().openExternal(epicLaunchUrl(epicApp));
    return { success: true };
  }
  if (!game.steamAppId) throw new Error(`No Steam App ID configured for ${game.name} — can't launch it`);
  await getEngineHost().openExternal(`steam://run/${game.steamAppId}`);
  return { success: true };
}

/**
 * (7a) HMAC handshake for localhost-http mods: hands `modToken` + the command→actionId map to the mod.
 * `port` is the game's `engine_config.port` (several unreal games share the engine but not the port).
 */
export function initModSession(
  host: EngineHost,
  engine: GameEngine,
  modToken: string,
  actionMap: ActionMapEntry[],
  port?: number,
): Promise<IpcResult<{ initialized: boolean }>> {
  return runWithEngineHost(host, () => initMod(engine, modToken, actionMap, port));
}

export type SendCommandOptions = {
  engine: GameEngine;
  command: string;
  params?: Record<string, string> | null;
  gameId?: string;
  /** Omit token + actionMap to send unsigned (games with hmacEnabled=false). */
  modToken?: string;
  actionMap?: ActionMapEntry[];
  /** outbound-url engines (http_webhook / hms-*): the per-command webhook URL. */
  webhookUrl?: string | null;
  port?: number;
  /** Wait for the Lua dispatcher to dequeue (queue-backed mods). Default true, like the desktop. */
  awaitDequeue?: boolean;
};

/** (7b) Sign (when a token is given) and send one command over the engine's transport. */
export function sendCommand(host: EngineHost, options: SendCommandOptions) {
  const actionMap = options.actionMap
    ? new Map(options.actionMap.map((entry) => [entry.commandCode, entry.actionId]))
    : undefined;
  return runWithEngineHost(host, () =>
    sendModCommand(
      options.command,
      options.engine,
      options.params,
      options.gameId,
      options.modToken,
      actionMap,
      options.webhookUrl,
      options.port,
      options.awaitDequeue ?? true,
    ),
  );
}
