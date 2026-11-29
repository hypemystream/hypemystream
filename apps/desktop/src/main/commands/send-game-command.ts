import { getGameEngine } from "../../shared/game-connection-types";
import { isModConnectionFailure } from "../../shared/mod-connection";
import { shouldAwaitManualDispatcherAck, manualQueuedMessage } from "../embedded-server/dispatcher-policy";
import { mintAndInitMod } from "../embedded-server/mod-init";
import { log } from "../log-collector";
import { usesRconDelivery, sendMinecraftRconCommand } from "../minecraft/rcon-delivery";
import { usesRemoteMinecraftDelivery, sendRemoteMinecraftCommand } from "../minecraft/remote-delivery";
import { mergeCommandParams } from "./command-params";
import { getGamePort, sendModCommand } from "@hms/mod-engines";

// ---- out/main/index.js 14836-14939 ----
const RECOVERABLE_HMAC_CODES = new Set([
  "MOD_HMAC_UNINITIALIZED",
  "MOD_HMAC_INVALID_SIG",
  "MOD_HMAC_ENVELOPE_REQUIRED",
]);

export async function runModInit(gameId, host) {
  const res = await mintAndInitMod(gameId);
  if (res.ok) {
    host.setModAuth({ gameId, modToken: res.modToken, actionMap: res.actionMap });
    host.modAuthState = "ok";
    host.notifyStatus();
    return { ok: true, modToken: res.modToken, actionMap: res.actionMap };
  }
  host.setModAuth(null);
  host.modAuthState = isModConnectionFailure(res.code) ? "n/a" : "mod_outdated";
  host.notifyStatus();
  return { ok: false, code: res.code, message: res.message };
}

export function shouldPersistAuth(host, gameId) {
  return host.activeGameId === null || host.activeGameId === gameId;
}

function fillTestPlaceholders(params, testName) {
  return Object.fromEntries(
    Object.entries(params).map(([k, v]) => [
      k,
      v
        .replace(/\{nickname\}/gi, testName)
        .replace(/\{username\}/gi, testName)
        .replace(/\{userPicture\}/gi, ""),
    ]),
  );
}

export async function sendGameCommand(input, host, options) {
  try {
    const engine = input.engine ? input.engine : input.gameId ? getGameEngine(input.gameId) : null;
    if (!engine)
      return {
        ok: false,
        code: "COMMAND_ERROR",
        message: `No engine or gameId provided (got: ${JSON.stringify(input)})`,
      };
    const gameId = input.gameId;
    const port = getGamePort(gameId);
    const awaitDequeue = shouldAwaitManualDispatcherAck(engine, gameId);
    const useStoredAuth = gameId !== undefined && host.modAuthGameId === gameId;
    const merged = input.fields != null ? mergeCommandParams({ fields: input.fields }, input.params) : input.params;
    const params = merged ? fillTestPlaceholders(merged, host.connectedUsername ?? "HypeMyStream") : merged;
    log("info", "Mod: sendGameCommand", {
      command: input.command,
      engine,
      inputGameId: gameId,
      modAuthGameId: host.modAuthGameId,
      useStoredAuth,
      modAuthState: host.modAuthState,
      persistAuth: options.persistAuth,
    });
    if (gameId && (await usesRemoteMinecraftDelivery(engine, gameId))) {
      return await sendRemoteMinecraftCommand(gameId, input.command, params);
    }
    if (gameId && usesRconDelivery(engine, gameId)) {
      return await sendMinecraftRconCommand(gameId, input.command, params);
    }
    let res = await sendModCommand(
      input.command,
      engine,
      params,
      gameId,
      useStoredAuth ? host.modToken : undefined,
      useStoredAuth ? host.actionMap : undefined,
      input.webhookUrl,
      port,
      awaitDequeue,
    );
    if (!res.ok && RECOVERABLE_HMAC_CODES.has(res.code) && gameId) {
      log("info", "Mod: HMAC failure, attempting auto re-init", {
        gameId,
        reason: res.code,
        persistAuth: options.persistAuth,
      });
      const reinit = options.persistAuth ? await runModInit(gameId, host) : await mintAndInitMod(gameId);
      if (reinit.ok) {
        res = await sendModCommand(
          input.command,
          engine,
          params,
          gameId,
          reinit.modToken,
          reinit.actionMap,
          input.webhookUrl,
          port,
          awaitDequeue,
        );
      }
    }
    if (!res.ok) return res;
    return {
      ok: true,
      data: {
        success: res.data.success,
        message: manualQueuedMessage(engine, gameId, res.data.message),
        resultCode: res.data.resultCode,
      },
    };
  } catch (err) {
    return { ok: false, code: "COMMAND_ERROR", message: String(err) };
  }
}

// ---- out/main/index.js 14940-14949 ----
export function luckyTestSendInput(command, engine, params) {
  return {
    gameId: command.gameId,
    engine: engine ?? undefined,
    command: command.code,
    params,
    webhookUrl: command.webhookUrl,
    fields: command.fields,
  };
}
