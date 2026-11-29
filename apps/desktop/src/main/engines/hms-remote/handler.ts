import { post } from "../../api-client";
import { getLocalObsOrigin, isLocalUnlimitedEnabled } from "../../local-dev-api";
import { log } from "../../log-collector";
import { REMOTE_GAME_PARTITION, openRemoteGameWindow } from "../../internal-game/remote-game-window";
import { getWebGamesRoot, installWebGame, webGamePackage } from "../../internal-game/web-games";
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

async function launchLocalWebGame(game) {
  const pkg = webGamePackage(game);
  if (!pkg) throw new Error(`${game.name} is a hosted web game and isn't available in the self-hosted version.`);
  const origin = getLocalObsOrigin();
  if (!origin) throw new Error(`Couldn't start ${game.name}: the local server isn't running.`);
  let reported = -1;
  await installWebGame(getWebGamesRoot(), pkg, {
    onProgress: ({ received, total }) => {
      const percent = total ? Math.floor((received / total) * 10) * 10 : null;
      if (percent === null || percent === reported) return;
      reported = percent;
      log("info", `Downloading ${game.name}: ${percent}% of ${Math.round(total / 1e6)} MB`);
    },
  });
  openRemoteGameWindow(game, `${origin}/play`);
}

export const hmsRemoteHandler = {
  descriptor: descriptor,
  // No Steam scan / install dir — the bundle is remote. Return a non-disk sentinel so the IPC launch
  // path (which requires a non-null installPath) proceeds; `launch` ignores the value.
  resolvePath(game) {
    return game.id;
  },
  async launch(_installPath, game) {
    // Self-hosted: the original game files come from the GitHub release (downloaded and checked on first play)
    // and the local server serves them at /play/<gameKey>/. No session cookie: nothing gates the local files.
    if (isLocalUnlimitedEnabled()) {
      await launchLocalWebGame(game);
      return { success: true };
    }
    const configuredBase = "https://api.hypemystream.com/play";
    const baseUrl = configuredBase;
    await installGameSessionCookie(game, configuredBase);
    openRemoteGameWindow(game, baseUrl);
    return { success: true };
  },
};
