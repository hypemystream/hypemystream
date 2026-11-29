import { post } from "../api-client";
import { getCatalog } from "../catalog-cache";
import { log } from "../log-collector";
import { getGamePort, checkModHealth, initMod } from "@hms/mod-engines";

export async function mintAndInitMod(gameId) {
  const gamesRes = await getCatalog();
  if (!gamesRes.ok) {
    return { ok: false, code: "FETCH_ERROR", message: `Failed to load games list: ${gamesRes.message}` };
  }
  const game = gamesRes.data.games.find((g) => g.id === gameId);
  if (!game) {
    return { ok: false, code: "GAME_NOT_FOUND", message: `Game ${gameId} not found` };
  }
  const engine = game.engine;
  if (!engine) return { ok: false, code: "UNSUPPORTED_GAME", message: "This game has no engine configured" };
  const port = getGamePort(gameId);
  const health = await checkModHealth(engine, port, gameId);
  if (!health.ok) {
    log("info", "Mod: skipping /init — local mod not reachable (game not running?)", {
      engine,
      gameId,
      message: health.message,
    });
    return { ok: false, code: "MOD_UNREACHABLE", message: health.message };
  }
  log("info", "Mod: standalone /init starting", { engine, gameId });
  const apiRes = await post(`/api/games/${gameId}/mod-init`, {});
  if (!apiRes.ok) {
    log("error", "Mod: /mod-init API call failed", { gameId, code: apiRes.code, message: apiRes.message });
    return { ok: false, code: apiRes.code, message: apiRes.message };
  }
  const { modToken, actionMap: apiActionMap } = apiRes.data;
  let actionMapArr = apiActionMap;
  const actionMap = new Map(actionMapArr.map((e) => [e.commandCode, e.actionId]));
  const initResult = await initMod(engine, modToken, actionMapArr, port);
  if (initResult.ok) {
    log("info", "Mod: standalone /init succeeded", { engine, gameId, actionCount: actionMapArr.length });
    return { ok: true, modToken, actionMap, engine };
  }
  log("error", "Mod: standalone /init failed", {
    engine,
    gameId,
    code: initResult.code,
    message: initResult.message,
  });
  return { ok: false, code: initResult.code, message: initResult.message };
}
