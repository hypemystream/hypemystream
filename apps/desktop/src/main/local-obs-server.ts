import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { servedWebGameDir, WEB_GAME_CSP, webGameMimeType } from "./internal-game/web-games";
import {
  getLocalCatalogDirectory,
  getLocalObsSnapshot,
  handleLocalApiRequest,
  setLocalObsOrigin,
} from "./local-dev-api";

const MAX_BODY_BYTES = 8 * 1024 * 1024;
const DEFAULT_OBS_PORT = 39217;
let server = null;

function mimeType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return (
    {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".woff2": "font/woff2",
      ".mp3": "audio/mpeg",
      ".wav": "audio/wav",
    }[extension] ?? "application/octet-stream"
  );
}

function respond(response, status, body, contentType = "application/json; charset=utf-8") {
  const payload = Buffer.isBuffer(body) || typeof body === "string" ? body : JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  response.end(payload);
}

async function readJsonBody(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY_BYTES) throw new Error("Request body is too large");
    chunks.push(chunk);
  }
  if (chunks.length === 0) return undefined;
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function containedFile(root, parts) {
  const filePath = path.resolve(root, ...parts);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) return null;
  return filePath;
}

function rendererFile(parts) {
  return containedFile(path.resolve(__dirname, "../renderer"), parts);
}

/** Bundled catalog artwork and gift icons (/catalog/art/..., /catalog/gifts/...): read-only, cacheable. */
async function serveCatalogFile(request, response, parts) {
  if (parts[1] !== "art" && parts[1] !== "gifts") return false;
  const filePath = containedFile(path.resolve(getLocalCatalogDirectory(), parts[1]), parts.slice(2));
  if (!filePath || path.extname(filePath) === ".json") return false;
  let body;
  try {
    body = await readFile(filePath);
  } catch {
    return false;
  }
  response.writeHead(200, {
    "Content-Type": mimeType(filePath),
    "Content-Length": body.length,
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(request.method === "HEAD" ? undefined : body);
  return true;
}

/**
 * Installed hosted web games (/play/<gameKey>/...): the files of the installed version only, read-only, never a
 * directory listing. A game that is not installed (or not in the catalog) is a 404.
 */
async function serveWebGameFile(request, response, parts) {
  if (parts.length < 3) return false;
  const root = servedWebGameDir(parts[1]);
  if (!root) return false;
  const filePath = containedFile(path.resolve(root), parts.slice(2));
  if (!filePath || filePath === path.resolve(root)) return false;
  let info;
  try {
    info = await stat(filePath);
  } catch {
    return false;
  }
  if (!info.isFile()) return false;
  const contentType = webGameMimeType(filePath);
  const headers = {
    "Content-Type": contentType,
    "Content-Length": info.size,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  if (contentType.startsWith("text/html")) headers["Content-Security-Policy"] = WEB_GAME_CSP;
  response.writeHead(200, headers);
  if (request.method === "HEAD") {
    response.end();
    return true;
  }
  await new Promise((resolve, reject) => {
    const stream = createReadStream(filePath);
    stream.on("error", (error) => {
      response.destroy(error);
      reject(error);
    });
    response.on("close", resolve);
    stream.pipe(response);
  });
  return true;
}

async function handleRequest(request, response) {
  const host = request.headers.host ?? "";
  if (!/^127\.0\.0\.1:\d+$/.test(host)) {
    respond(response, 403, { error: "Loopback requests only" });
    return;
  }
  const url = new URL(request.url, `http://${host}`);
  const parts = url.pathname
    .split("/")
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));

  if (request.method === "POST" && parts[0] === "api") {
    const body = await readJsonBody(request);
    const result = await handleLocalApiRequest("POST", `${url.pathname}${url.search}`, body);
    respond(response, result.ok ? 200 : 400, result);
    return;
  }

  if (parts[0] === "obs" && parts.length >= 4) {
    const [, family, id, token, suffix] = parts;
    if (suffix === "state") {
      const result = getLocalObsSnapshot(family, id, token);
      respond(response, result.status, result.snapshot ?? { error: result.error });
      return;
    }
    if (parts.length === 4 && !suffix) {
      const filePath = rendererFile(["obs-overlay.html"]);
      respond(response, 200, await readFile(filePath), mimeType(filePath));
      return;
    }
  }

  if ((request.method === "GET" || request.method === "HEAD") && parts[0] === "catalog") {
    if (await serveCatalogFile(request, response, parts)) return;
  }

  if ((request.method === "GET" || request.method === "HEAD") && parts[0] === "play") {
    if (await serveWebGameFile(request, response, parts)) return;
  }

  if (request.method === "GET" || request.method === "HEAD") {
    const relative = parts[0] === "assets" ? parts : [];
    if (relative.length > 0) {
      const filePath = rendererFile(relative);
      if (filePath) {
        const body = await readFile(filePath);
        if (request.method === "HEAD") {
          response.writeHead(200, { "Content-Type": mimeType(filePath), "Content-Length": body.length });
          response.end();
        } else {
          respond(response, 200, body, mimeType(filePath));
        }
        return;
      }
    }
  }
  respond(response, 404, { error: "Not found" });
}

export async function startLocalObsServer() {
  if (server) return server.origin;
  server = createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
      if (!response.headersSent)
        respond(response, 500, { error: error instanceof Error ? error.message : String(error) });
      else response.destroy();
    });
  });
  // A fixed port keeps OBS browser-source URLs stable across restarts; fall back to any free port if it is taken.
  const requestedPort = Number.parseInt(process.env.HMS_LOCAL_OBS_PORT ?? "", 10) || DEFAULT_OBS_PORT;
  const listen = (port) =>
    new Promise((resolve, reject) => {
      const onError = (error) => {
        server.off("listening", onListening);
        reject(error);
      };
      const onListening = () => {
        server.off("error", onError);
        resolve(undefined);
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "127.0.0.1");
    });
  try {
    await listen(requestedPort);
  } catch (error) {
    if (error?.code !== "EADDRINUSE" || requestedPort === 0) throw error;
    await listen(0);
  }
  const address = server.address();
  server.origin = `http://127.0.0.1:${address.port}`;
  setLocalObsOrigin(server.origin);
  return server.origin;
}

export async function stopLocalObsServer() {
  if (!server) return;
  const closing = server;
  server = null;
  setLocalObsOrigin(null);
  await new Promise((resolve) => closing.close(resolve));
}
