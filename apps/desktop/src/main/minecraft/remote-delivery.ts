import { post } from "../api-client";

let lookup = null;
const known = new Map();

export function setRemoteHostingLookup(next) {
  lookup = next;
}

export async function usesRemoteMinecraftDelivery(engine, gameId) {
  if (engine !== "minecraft" || !gameId) return false;
  const cached = known.get(gameId);
  if (cached !== undefined) return cached;
  try {
    const game = await lookup?.(gameId);
    if (!game) return false;
    const remote = game.engineConfig?.hosting === "remote";
    known.set(gameId, remote);
    return remote;
  } catch {
    return false;
  }
}

const MAX_PARAM_CHARS = 200;

export async function sendRemoteMinecraftCommand(gameId, command, params) {
  const trimmed = Object.fromEntries(
    Object.entries(params ?? {}).map(([key, value]) => [key, String(value).slice(0, MAX_PARAM_CHARS)]),
  );
  const result = await post("/api/minecraft/dispatch", {
    gameId,
    command,
    params: trimmed,
  });
  if (result.ok) return { ok: true, data: { success: true, message: "Sent", resultCode: 0 } };
  if (result.code === "NOT_PLAYING") {
    return { ok: false, code: "MOD_UNREACHABLE", message: "Join the game from Minecraft first." };
  }
  return result;
}
