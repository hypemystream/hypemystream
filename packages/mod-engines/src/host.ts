import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The ONLY process-environment surface the engine handlers, the install ledger wrapper, the download
 * helpers and the store-library scanners touch. The desktop provides an Electron-backed host
 * (`apps/desktop/src/main/engine-host.ts`); anything else (the Test Bench sidecar, scripts) builds one
 * with `createNodeHost()`. Keeping this surface explicit is what lets the package run without Electron.
 *
 * Every accessor is read lazily at the call site (never captured at module load), exactly like the
 * `app.getPath(...)` calls it replaces — so a host registered after import, or a per-call host from
 * `runWithEngineHost`, is always honoured.
 */
export type EngineLogLevel = "error" | "warn" | "info";

export type OpenDirectoryDialogOptions = {
  title: string;
  properties: Array<"openDirectory">;
  defaultPath?: string;
};

/** A cookie written into a named session partition (hms-remote's gated Game Host session). */
export type PartitionCookie = {
  url: string;
  name: string;
  value: string;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "unspecified" | "no_restriction" | "lax" | "strict";
};

/** Minimal `IpcResult`-compatible POST result (the desktop api-client shape). */
export type HostPostResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; requestId?: string };

export interface EngineHost {
  /**
   * The channel's app-data dir — Electron's `app.getPath("userData")`. Holds the install ledger
   * (installs.json / footprints.json / runtimes.json) and the BO3 sequence state.
   */
  appDataDir(): string;
  /** Scratch dir for downloads — Electron's `app.getPath("temp")`. */
  tempDir(): string;
  /**
   * Bundled app resources root — packaged: `process.resourcesPath`; unpackaged: `<appPath>/resources`
   * (replaces the `app.isPackaged ? … : app.getAppPath()` pair). Only the BO3 engine reads it.
   */
  resourcesDir(): string;
  /** Vite's `import.meta.env.DEV` in the desktop: allows loopback-HTTP downloads + dev mod-URL overrides. */
  readonly isDev: boolean;
  /**
   * Opt-in: `file:` URLs are accepted by the mod download helpers (copied instead of fetched). Never
   * set by the desktop — the bench uses it to install a local artifact through the real handler path.
   */
  readonly allowFileUrls?: boolean;
  /** Electron `net.fetch` (Chromium network stack); plain global `fetch` elsewhere. */
  fetch(url: string, init?: RequestInit): Promise<Response>;
  /** Electron `shell.openExternal` (steam:// / epic URIs). */
  openExternal(url: string): Promise<void>;
  /** Electron `shell.openPath`: resolves "" on success, an error message otherwise. */
  openPath(target: string): Promise<string>;
  /** Electron `dialog.showOpenDialog` (install-folder picker). Non-interactive hosts return canceled. */
  showOpenDialog(options: OpenDirectoryDialogOptions): Promise<{ canceled: boolean; filePaths: string[] }>;
  /** Log sink (desktop: log-collector, which uploads to the API). */
  log(level: EngineLogLevel, message: string, meta?: Record<string, unknown>): void;
  /**
   * Exchange a catalog mods-bucket identity URL for a fetchable (signed) one. Only called for URLs
   * that contain `/object/public/mods/`; others pass through without touching the host.
   * The desktop does this over its session-authed api-client.
   */
  signModDownloadUrl(gameId: string): Promise<string>;
  /**
   * Dev-only (`isDev`): the local-manifest slug for a catalog game, used with HMS_DEV_MOD_BASE_URL to
   * sideload a locally built mod zip. Absent ⇒ no local-manifest lookup.
   */
  devManifestSlug?(gameId: string): Promise<string | null | undefined>;
  /**
   * Optional full override of the mod download location for one game (the identity `modFileUrl`,
   * and therefore the recorded sourceHash, is unchanged). The bench's artifact installs set this.
   */
  resolveModDownloadUrl?(game: { id: string; modFileUrl: string | null }): Promise<string>;
  /** POST to the HMS API as the signed-in user (Roblox api-route relay). Absent ⇒ relay unsupported. */
  apiPost?<T>(route: string, body: unknown): Promise<HostPostResult<T>>;
  /** Write a cookie into a named session partition (Electron `session.fromPartition(...).cookies.set`). */
  setPartitionCookie?(partition: string, cookie: PartitionCookie): Promise<void>;
}

let registeredHost: EngineHost | null = null;
const scopedHost = new AsyncLocalStorage<EngineHost>();

/** Register the process-wide host. The desktop calls this once at startup with its Electron host. */
export function setEngineHost(host: EngineHost | null): void {
  registeredHost = host;
}

/**
 * Run `fn` with `host` as the engine host for everything it awaits (AsyncLocalStorage-scoped), without
 * touching the process-wide host. Lets one long-running process act as several channels (each with
 * its own ledger dir) concurrently.
 */
export function runWithEngineHost<T>(host: EngineHost, fn: () => T): T {
  return scopedHost.run(host, fn);
}

/** The active host: the `runWithEngineHost` scope if any, else the registered one. Throws if neither. */
export function getEngineHost(): EngineHost {
  const host = scopedHost.getStore() ?? registeredHost;
  if (!host) {
    throw new Error("@hms/mod-engines: no EngineHost registered — call setEngineHost() or runWithEngineHost() first");
  }
  return host;
}

/** Like getEngineHost but returns null instead of throwing (used by the log sink). */
export function tryGetEngineHost(): EngineHost | null {
  return scopedHost.getStore() ?? registeredHost;
}
