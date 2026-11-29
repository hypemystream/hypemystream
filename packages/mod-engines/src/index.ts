/**
 * @hms/mod-engines — Electron-free mod install/uninstall/detect/launch/command code shared by the
 * desktop app and the Test Bench. See ../README.md for the bench-facing API. Subpaths are also
 * importable directly (`@hms/mod-engines/engines/install-state-core`, …) via the `./*` export.
 */

// Host injection
export * from "./host";
export * from "./node-host";

// Bench orchestration (explicit-host wrappers around the handlers)
export * from "./bench";

// Handlers + contracts
export * from "./handlers";
export * from "./engines/types";
export { callOfDutyZombiesHandler } from "./engines/call-of-duty-zombies/handler";
export { godotHandler } from "./engines/godot/handler";
export { gtaHandler } from "./engines/gta/handler";
export { insomniacHandler } from "./engines/insomniac/handler";
export { unityHandler } from "./engines/unity/handler";
export { unrealHandler } from "./engines/unreal/handler";
export {
  headReachable,
  httpWebhookHandler,
  keyboardHandler,
  noPhysicalInstallPath,
  robloxHandler,
} from "./engines/no-physical";
export * from "./engines/resolve-install";

// Install ledger: host-bound wrappers (active host's appDataDir) at the top level, and the explicit-dir
// core as `ledger` (`ledger.getInstall(appDataDir, gameId)`, `ledger.readLedger(appDataDir, { fresh })`).
export * from "./engines/install-state";
export * as ledger from "./engines/install-state-core";
export type { LedgerSnapshot } from "./engines/install-state-core";

// Downloads
export {
  checksumMismatchError,
  downloadFile,
  downloadFileWithNet,
  pickInstallDir,
  resolveModDownloadUrl,
  splitExpectedSha256,
  withExpectedSha256,
} from "./mod-installer";

// Store discovery
export * from "./steam/library-folders";
export * from "./steam/launch-options";
export * from "./epic/library";
export * from "./xbox/library";
export { resolveXboxRegisteredExecutable } from "./xbox/registered-exe";
export { normalizeStoreGameName, pathExists } from "./store-names";

// Diagnostics
export * from "./diagnostics/process-scan";
export { probeInjection } from "./diagnostics/injection-probe";

// Commands
export * from "./embedded-server/mod-client";
export * from "./embedded-server/port-registry";

// Shared types
export type { GameEngine } from "./shared/game-connection-types";
export type {
  ConflictRecoveryResult,
  DetectedGameInstall,
  Game,
  GameSetupStatus,
  GameState,
  InstallConflict,
  IpcResult,
} from "./shared/game-types";
export type { InjectionProbe, InjectionVerdict } from "./shared/diagnostics-types";
export type { GtaToolLatest } from "./shared/gta-types";
