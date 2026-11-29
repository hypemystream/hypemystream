import { post } from "../../api-client";
import { isLocalUnlimitedEnabled } from "../../local-dev-api";
import { REMOTE_GAME_PARTITION, openRemoteGameWindow } from "../../internal-game/remote-game-window";
import { parseHmsRemoteEngineConfig } from "@hms/game-manifest";
import { getEngineHost } from "@hms/mod-engines";

const descriptor = {
  engine: "hms-remote",
  transport: { kind: "http-relay", target: "outbound-url", method: "GET", bodyTemplate: "query-params" },
};
async function installGameSessionCookie(game, baseUrl) {
  const res = await post("/api/game-session/token", { gameId: game.id });
  if (!res.ok) {
    if (res.code === "NOT_ENTITLED") throw new Error(`${game.name} isn't available yet.`);
    throw new Error(`Couldn't start ${game.name}: ${res.message}`);
  }
  const gameKey = parseHmsRemoteEngineConfig(game.engineConfig)?.gameKey ?? "";
  const cookiePath = gameKey ? `/play/${gameKey}` : "/play";
  const origin = new URL(baseUrl).origin;
  const setPartitionCookie = getEngineHost().setPartitionCookie;
  if (!setPartitionCookie) throw new Error("hms-remote: the engine host cannot write session cookies");
  await setPartitionCookie(REMOTE_GAME_PARTITION, {
    url: `${origin}${cookiePath}`,
    name: "hms_game_session",
    value: res.data.token,
    path: cookiePath,
    secure: true,
    httpOnly: true,
    sameSite: "strict",
  });
}

export const hmsRemoteHandler = {
  descriptor: descriptor,
  // No Steam scan / install dir — the bundle is remote. Return a non-disk sentinel so the IPC launch
  // path (which requires a non-null installPath) proceeds; `launch` ignores the value.
  resolvePath(game) {
    return game.id;
  },
  async launch(_installPath, game) {
    // Hosted web games are served from the HypeMyStream cloud (/play); the self-hosted build never opens them.
    if (isLocalUnlimitedEnabled()) {
      throw new Error(`${game.name} is a hosted web game and isn't available in the self-hosted version.`);
    }
    const configuredBase = "https://api.hypemystream.com/play";
    const baseUrl = configuredBase;
    await installGameSessionCookie(game, configuredBase);
    openRemoteGameWindow(game, baseUrl);
    return { success: true };
  },
};
