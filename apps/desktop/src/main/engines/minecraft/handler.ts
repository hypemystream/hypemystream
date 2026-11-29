import fs from "node:fs";
import path from "node:path";
import { getServerConfig } from "../../minecraft/server-manager";
import { getEngineHost } from "@hms/mod-engines";

const descriptor = {
  engine: "minecraft",
  // The HypeMyStream Bridge plugin exposes a localhost HTTP bridge with no path prefix. That is the
  // legacy stack's transport; a server config with `stack: "v2"` takes commands over RCON instead
  // (`minecraft/rcon-delivery.ts`, chosen per send in send-game-command / live manager).
  transport: { kind: "localhost-http", pathPrefix: "" },
  // Paper Java server is the shared runtime, but it is server-config-scoped (managed in
  // server-manager), so no SharedRuntimeId is declared on the descriptor here.
};

export const minecraftHandler = {
  descriptor,
  /**
   * Disk facts for a configured Minecraft server, recomputed from app-data + the server JAR on disk.
   * `installPath` is the server directory. We report the plugin package + Paper JAR presence; the
   * authoritative install/uninstall state machine remains in server-manager.
   */
  async inspect(installPath, game) {
    const config = getServerConfig(game.id);
    const jarPresent = config ? fs.existsSync(path.join(installPath, config.serverJar)) : false;
    return {
      installed: Boolean(config?.pluginInstalled),
      runtimePresent: jarPresent,
      // Did WE download the Paper JAR — an app-data fact, never re-derived from disk.
      runtimeManagedByUs: Boolean(config?.paperJarManaged),
    };
  },
  async openFolder(installPath) {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },
};
