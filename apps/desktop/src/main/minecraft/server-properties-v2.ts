import { randomInt } from "node:crypto";
import { createServer } from "node:net";
import { getServerProperty, setServerProperty } from "./server-properties";
import { MINECRAFT_PACK_PROPERTY_KEYS } from "@hms/game-manifest";

export function buildServerPropertiesV2(opts) {
  return [
    "server-ip=127.0.0.1",
    "enable-rcon=true",
    `rcon.port=${opts.rconPort}`,
    `rcon.password=${escapePropertyValue(opts.rconPassword)}`,
    `max-players=${opts.maxPlayers ?? 2}`,
    "spawn-protection=0",
    "white-list=false",
    "pause-when-empty-seconds=-1",
    `motd=${escapePropertyValue(opts.motd)}`,
    "",
  ].join("\n");
}

export function escapePropertyValue(value) {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    const code = value.charCodeAt(i);
    if (ch === "\\") out += "\\\\";
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "	") out += "\\t";
    else if (ch === " " && i === 0) out += "\\ ";
    else if (code < 32 || code > 126) out += `\\u${code.toString(16).padStart(4, "0")}`;
    else out += ch;
  }
  return out;
}

const PASSWORD_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function generateRconPassword(length = 32) {
  let out = "";
  for (let i = 0; i < length; i++) out += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  return out;
}

function tryListen(port, host) {
  return new Promise((resolve) => {
    const server = createServer();
    server.unref();
    server.once("error", () => resolve(null));
    server.listen({ port, host, exclusive: true }, () => {
      const address = server.address();
      const bound = typeof address === "object" && address ? address.port : null;
      server.close(() => resolve(bound));
    });
  });
}

export async function findFreePort(preferred, host = "127.0.0.1") {
  const bound = (await tryListen(preferred, host)) ?? (await tryListen(0, host));
  if (bound === null) throw new Error(`No free port on ${host}`);
  return bound;
}

export function packPropertyValues(properties) {
  const out = {};
  for (const [key, value] of Object.entries(properties ?? {})) {
    if (!MINECRAFT_PACK_PROPERTY_KEYS.includes(key)) continue;
    out[key] = typeof value === "string" ? escapePropertyValue(value) : String(value);
  }
  return out;
}

export function applyPackProperties(existing, next, previous) {
  let body = existing;
  for (const [key, value] of Object.entries(next)) {
    if (previous?.[key] === value && getServerProperty(body, key) !== null) continue;
    body = setServerProperty(body, key, value);
  }
  if (body !== "" && !body.endsWith("\n")) body += "\n";
  return body;
}
