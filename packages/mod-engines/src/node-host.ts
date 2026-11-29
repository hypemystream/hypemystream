import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import type { EngineHost, EngineLogLevel, HostPostResult, PartitionCookie } from "./host";

export type NodeHostOptions = {
  /**
   * The channel ledger dir to act as — the dir holding installs.json / footprints.json / runtimes.json.
   * Desktop channels on Windows: `%APPDATA%\hypemystream` (prod), `%APPDATA%\hypemystream-staging`
   * (packaged staging), `%APPDATA%\hypemystream-dev` (unpackaged `bun run dev`).
   */
  appDataDir: string;
  /** Download scratch dir. Default: `os.tmpdir()`. */
  tempDir?: string;
  /**
   * Bundled desktop resources root (only the BO3 engine reads it). Point it at
   * `apps/desktop/resources` in a checkout. Default: throws when first needed.
   */
  resourcesDir?: string;
  /** Log sink. Default: `console` (error → console.error, warn → console.warn, info → console.log). */
  log?: (level: EngineLogLevel, message: string, meta?: Record<string, unknown>) => void;
  /** Mirrors the desktop's `import.meta.env.DEV` (loopback-HTTP downloads, HMS_DEV_MOD_BASE_URL). Default false. */
  isDev?: boolean;
  /** Accept `file:` URLs in the mod download helpers (local artifacts). Default false. */
  allowFileUrls?: boolean;
  /** Network fetch. Default: global `fetch`. */
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  /**
   * Signed-URL exchange for catalog mods-bucket URLs (`/object/public/mods/`). Default: throws —
   * a Node host has no desktop session. Artifact installs never reach it (see installModFromArtifact).
   */
  signModDownloadUrl?: (gameId: string) => Promise<string>;
  resolveModDownloadUrl?: EngineHost["resolveModDownloadUrl"];
  devManifestSlug?: (gameId: string) => Promise<string | null | undefined>;
  apiPost?: <T>(route: string, body: unknown) => Promise<HostPostResult<T>>;
  setPartitionCookie?: (partition: string, cookie: PartitionCookie) => Promise<void>;
};

function defaultLog(level: EngineLogLevel, message: string, meta?: Record<string, unknown>): void {
  const line = meta ? `${message} ${JSON.stringify(meta)}` : message;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/**
 * Hand a URL or path to the OS shell (the Node analogue of Electron's `shell.openExternal/openPath`).
 * Windows uses ShellExecute via `rundll32 url.dll,FileProtocolHandler`, which handles steam:// /
 * com.epicgames.launcher:// URIs, folders and executables without cmd.exe quoting pitfalls.
 * Detached + unref'd: the caller never waits on the launched program.
 */
function shellOpen(target: string): Promise<void> {
  const [cmd, args] =
    process.platform === "win32"
      ? ["rundll32.exe", ["url.dll,FileProtocolHandler", target]]
      : process.platform === "darwin"
        ? ["open", [target]]
        : ["xdg-open", [target]];
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: true });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

/** An EngineHost for plain Node/Bun processes (Test Bench sidecar, scripts). No Electron anywhere. */
export function createNodeHost(options: NodeHostOptions): EngineHost {
  const log = options.log ?? defaultLog;
  return {
    appDataDir: () => options.appDataDir,
    tempDir: () => options.tempDir ?? os.tmpdir(),
    resourcesDir: () => {
      if (!options.resourcesDir) throw new Error("createNodeHost: resourcesDir was not provided");
      return options.resourcesDir;
    },
    isDev: options.isDev ?? false,
    allowFileUrls: options.allowFileUrls ?? false,
    fetch: options.fetch ?? ((url, init) => fetch(url, init)),
    openExternal: (url) => shellOpen(url),
    async openPath(target) {
      if (!fs.existsSync(target)) return `Path does not exist: ${target}`;
      try {
        await shellOpen(target);
        return "";
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    // No UI: a folder picker is always "cancelled" (callers treat that as no selection).
    showOpenDialog: async () => ({ canceled: true, filePaths: [] }),
    log,
    signModDownloadUrl:
      options.signModDownloadUrl ??
      (async (gameId) => {
        throw new Error(
          `Mod download not authorized for ${gameId}: a Node host cannot sign mods-bucket URLs (install from an artifact instead)`,
        );
      }),
    resolveModDownloadUrl: options.resolveModDownloadUrl,
    devManifestSlug: options.devManifestSlug,
    apiPost: options.apiPost,
    setPartitionCookie: options.setPartitionCookie,
  };
}
