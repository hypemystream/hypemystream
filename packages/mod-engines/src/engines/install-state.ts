import { getEngineHost } from "../host";
import * as core from "./install-state-core";

/**
 * Host-bound facade over the electron-free ledger core (`install-state-core.ts`). Every wrapper binds
 * the active EngineHost's app-data dir (`host.appDataDir()` — the desktop's `app.getPath("userData")`),
 * resolved lazily per call so it is never read before the host is ready and a `runWithEngineHost` scope
 * (another channel's ledger) is honoured, and otherwise delegates verbatim.
 *
 * The `mod-doctor` dev rig imports `install-state-core` directly (it has no Electron), so both run the
 * exact same ledger semantics. See `install-state-core.ts` for the model and file layout.
 */

export type {
  Footprint,
  FootprintFile,
  FootprintStatus,
  FootprintVerification,
  InstallRecord,
  MutableContentPolicy,
  RemovalResult,
  RuntimeOwner,
} from "./install-state-core";

// Pure helpers (no app-data dir needed) pass straight through.
export {
  buildFootprintFiles,
  buildFootprintFilesAsync,
  computeInheritableRels,
  hashFile,
  hashFileAsync,
  hashSourceUrl,
  invalidateLedgerCache,
  isSafeBlackOps3EventInboxContent,
  pruneEmptyDirs,
  reapSupersededFiles,
  reapSupersededFilesAsync,
  removeOwnedFiles,
  removeOwnedFilesAsync,
} from "./install-state-core";

const dir = (): string => getEngineHost().appDataDir();

// ── installs.json ────────────────────────────────────────────────────────────
export const getInstall = (gameId: string): core.InstallRecord | null => core.getInstall(dir(), gameId);
export const getInstallPath = (gameId: string): string | null => core.getInstallPath(dir(), gameId);
export const getInstalledSourceHash = (gameId: string): string | null => core.getInstalledSourceHash(dir(), gameId);
export const setInstall = (gameId: string, record: core.InstallRecord): void => core.setInstall(dir(), gameId, record);
export const clearInstall = (gameId: string): void => core.clearInstall(dir(), gameId);
export const allInstalls = (): Record<string, core.InstallRecord> => core.allInstalls(dir());

// ── footprints.json ──────────────────────────────────────────────────────────
export const beginInstall = (
  installPath: string,
  gameId: string,
  runtime?: string,
  priorFiles?: core.FootprintFile[],
): void => core.beginInstall(dir(), installPath, gameId, runtime, priorFiles);
export const completeInstall = (
  installPath: string,
  gameId: string,
  files: core.FootprintFile[],
  runtime?: string,
): void => core.completeInstall(dir(), installPath, gameId, files, runtime);
export const getFootprint = (installPath: string, gameId: string): core.Footprint | null =>
  core.getFootprint(dir(), installPath, gameId);
export const clearFootprint = (installPath: string, gameId: string): void =>
  core.clearFootprint(dir(), installPath, gameId);
export const gameIdsOnPath = (installPath: string): string[] => core.gameIdsOnPath(dir(), installPath);
export const listInstallingFootprints = (): { installPath: string; gameId: string; footprint: core.Footprint }[] =>
  core.listInstallingFootprints(dir());
export const verifyFootprint = (gameId: string): Promise<core.FootprintVerification> =>
  core.verifyFootprint(dir(), gameId);

// ── runtimes.json ────────────────────────────────────────────────────────────
export const getRuntimeOwner = (installPath: string, runtimeId: string): core.RuntimeOwner | null =>
  core.getRuntimeOwner(dir(), installPath, runtimeId);
export const setRuntimeOwner = (installPath: string, runtimeId: string, owner: core.RuntimeOwner): void =>
  core.setRuntimeOwner(dir(), installPath, runtimeId, owner);
export const clearRuntimeOwner = (installPath: string, runtimeId: string): void =>
  core.clearRuntimeOwner(dir(), installPath, runtimeId);

// ── startup reconcile ────────────────────────────────────────────────────────
export const reconcileOnStartup = (): string[] => core.reconcileOnStartup(dir());
