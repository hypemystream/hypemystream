import * as path from "node:path";
import extract from "extract-zip";
import * as fs from "node:fs";
import { closeInternalGameWindow, openInternalGameWindow } from "../../internal-game/game-window";
import { internalGameDir } from "../../internal-game/paths";
import { parseHmsInternalEngineConfig } from "@hms/game-manifest";
import {
  getEngineHost,
  downloadFile,
  buildFootprintFiles,
  resolveModDownloadUrl,
  beginInstall,
  completeInstall,
  setInstall,
  hashSourceUrl,
  clearFootprint,
  clearInstall,
} from "@hms/mod-engines";

const DEFAULT_ENTRY = "index.html";
function entryFor(game) {
  return parseHmsInternalEngineConfig(game.engineConfig)?.entry ?? DEFAULT_ENTRY;
}
function toForwardSlashes(p) {
  return p.split(path.sep).join("/");
}
async function installBundleArchiveHashed(installPath, zipUrl) {
  const tmpFile = path.join(getEngineHost().tempDir(), `hms-internal-${Date.now()}.zip`);
  const entries = [];
  try {
    await downloadFile(zipUrl, tmpFile);
    await extract(tmpFile, {
      dir: installPath,
      onEntry: (entry) => {
        const fileName = entry.fileName;
        if (typeof fileName !== "string") return;
        if (fileName.endsWith("/")) return;
        if (fileName.startsWith("__MACOSX/")) return;
        entries.push(toForwardSlashes(fileName));
      },
    });
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {}
  }
  return buildFootprintFiles(installPath, entries);
}
const descriptor = {
  engine: "hms-internal",
  // Command delivery is unchanged from http_webhook: the host fires GETs at the per-command webhook
  // URL (127.0.0.1:<webhookPort>/<path>), received by the vendored inbound server when the window is up.
  transport: { kind: "http-relay", target: "outbound-url", method: "GET", bodyTemplate: "query-params" },
};

export const hmsInternalHandler = {
  descriptor: descriptor,
  // No Steam scan / user folder: the engine owns a fixed app-data dir. The IPC layer prefers this
  // over detect, so install/inspect/launch have a target even before the first install.
  resolvePath(game) {
    return internalGameDir(game.id);
  },
  async inspect(installPath, game) {
    return {
      // The bundle's entry document present ⇒ installed.
      installed: fs.existsSync(path.join(installPath, entryFor(game))),
      // No shared runtime, but StatusStrip's `allReady` requires hasDependencies — report satisfied.
      runtimePresent: true,
      runtimeManagedByUs: false,
    };
  },
  async installMod(installPath, game) {
    if (!game.modFileUrl) throw new Error(`No bundle URL configured for ${game.id}`);
    const zipUrl = await resolveModDownloadUrl(game);
    closeInternalGameWindow(game.id);
    if (fs.existsSync(installPath)) fs.rmSync(installPath, { recursive: true, force: true });
    fs.mkdirSync(installPath, { recursive: true });
    beginInstall(installPath, game.id);
    const files = await installBundleArchiveHashed(installPath, zipUrl);
    completeInstall(installPath, game.id, files);
    setInstall(game.id, { path: installPath, sourceHash: hashSourceUrl(game.modFileUrl) });
    return { success: true, filesWritten: files.length };
  },
  async uninstall(installPath, game) {
    closeInternalGameWindow(game.id);
    const removed = [];
    const failed = [];
    try {
      fs.rmSync(installPath, { recursive: true, force: true });
      removed.push(installPath);
    } catch {
      failed.push(installPath);
    }
    clearFootprint(installPath, game.id);
    clearInstall(game.id);
    return { removed, failed };
  },
  async launch(installPath, game) {
    openInternalGameWindow(game);
    return { success: true };
  },
  async openFolder(installPath) {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },
};
