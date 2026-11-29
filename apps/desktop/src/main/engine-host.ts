import { app, net, shell, dialog, session } from "electron";
import * as path from "node:path";
import { withExpectedSha256 } from "@hms/mod-engines";
import { apiClient } from "./api-client";
import { isLocalUnlimitedEnabled } from "./local-dev-api";
import { log } from "./log-collector";

/**
 * Local mode: catalog mods are GitHub release files. The local API's mod-download returns the release URL with
 * the catalog sha256, which rides along as a `#sha256=` fragment so the download helpers verify the file.
 */
async function resolveLocalModDownloadUrl(game) {
  if (!game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);
  const res = await apiClient.get(`/api/games/${encodeURIComponent(game.id)}/mod-download`);
  if (!res.ok) throw new Error(`Mod download not available for ${game.id}: ${res.message}`);
  // Never install an unverified package: every catalog mod has a sha256.
  if (!res.data.url || !res.data.sha256) throw new Error(`No verified mod package for ${game.id}`);
  return withExpectedSha256(res.data.url, res.data.sha256);
}

export function createElectronHost() {
  return {
    appDataDir: () => app.getPath("userData"),
    tempDir: () => app.getPath("temp"),
    resourcesDir: () => (app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), "resources")),
    isDev: false,
    fetch: (url, init) => net.fetch(url, init),
    openExternal: (url) => shell.openExternal(url),
    openPath: (target) => shell.openPath(target),
    showOpenDialog: (options) => dialog.showOpenDialog(options),
    log: (level, message, meta) => log(level, message, meta),
    async signModDownloadUrl(gameId) {
      const { get: get2 } = await Promise.resolve().then(() => apiClient);
      const res = await get2(`/api/games/${encodeURIComponent(gameId)}/mod-download`);
      if (!res.ok) {
        throw new Error(`Mod download not authorized for ${gameId}: ${res.message}`);
      }
      return res.data.url;
    },
    resolveModDownloadUrl: isLocalUnlimitedEnabled() ? resolveLocalModDownloadUrl : undefined,
    // Behind import.meta.env.DEV so the dev-only local-manifest bridge stays tree-shaken from packaged
    // builds, exactly like the inline `await import("../../dev/local-manifest")` it replaces.
    devManifestSlug: undefined,
    async apiPost(route, body) {
      const { post: post2 } = await Promise.resolve().then(() => apiClient);
      return post2(route, body);
    },
    async setPartitionCookie(partition, cookie) {
      await session.fromPartition(partition).cookies.set(cookie);
    },
  };
}
