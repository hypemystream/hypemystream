import { isV2Config, getServerConfig, sendRconCommand } from "./server-manager";

function formatHmsCommand(code, params) {
  const json = params && Object.keys(params).length > 0 ? ` ${JSON.stringify(params)}` : "";
  return `hms ${code}${json}`;
}
function parseHmsReply(reply) {
  const line = reply.trim().split(/\r?\n/)[0]?.trim() ?? "";
  if (line === "ok" || line.startsWith("ok ")) {
    return { ok: true, data: { success: true, message: line.slice(2).trim() || "ok", resultCode: 0 } };
  }
  if (line.startsWith("error:")) {
    return { ok: false, code: "MOD_COMMAND_FAILED", message: line.slice("error:".length).trim() || "Command failed" };
  }
  return {
    ok: false,
    code: "MOD_COMMAND_FAILED",
    message: line ? `Unexpected reply from the server: ${line}` : "The server sent no reply to the command",
  };
}

export function usesRconDelivery(engine, gameId) {
  if (engine !== "minecraft" || !gameId) return false;
  return isV2Config(getServerConfig(gameId));
}

export async function sendMinecraftRconCommand(gameId, code, params) {
  const res = await sendRconCommand(gameId, formatHmsCommand(code, params));
  if (!res.ok) return { ok: false, code: "MOD_UNREACHABLE", message: res.message };
  return parseHmsReply(res.data);
}
