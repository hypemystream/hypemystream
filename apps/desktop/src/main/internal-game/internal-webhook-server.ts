import * as http from "node:http";

function buildRoutes(commands) {
  const routes = new Map();
  for (const c of commands) {
    if (!c.webhookUrl) continue;
    let pathname;
    try {
      pathname = new URL(c.webhookUrl).pathname;
    } catch {
      continue;
    }
    routes.set(pathname, { giftName: c.webhookGiftName });
  }
  return routes;
}
function isLoopbackHost(host, port) {
  if (!host) return false;
  const lastColon = host.lastIndexOf(":");
  const hasPort = lastColon > host.lastIndexOf("]");
  const hostname = (hasPort ? host.slice(0, lastColon) : host).toLowerCase();
  const portPart = hasPort ? host.slice(lastColon + 1) : "";
  if (portPart && portPart !== String(port)) return false;
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}
const servers = new Map();

export function startInternalWebhookServer(port, commands, sink) {
  const routes = buildRoutes(commands);
  const existing = servers.get(port);
  if (existing) {
    existing.sink = sink;
    existing.routes = routes;
    return;
  }
  const entry = { server: null, sink, routes };
  const sharedKey = process.env.TOWER_WEBHOOK_KEY || "";
  const server = http.createServer((req2, res) => {
    if (!isLoopbackHost(req2.headers.host, port)) {
      res.writeHead(403, { "content-type": "text/plain" }).end("forbidden");
      return;
    }
    let url;
    try {
      url = new URL(req2.url ?? "/", "http://127.0.0.1");
    } catch {
      res.writeHead(400).end();
      return;
    }
    const route = entry.routes.get(url.pathname);
    if (!route || (sharedKey && url.searchParams.get("key") !== sharedKey)) {
      res.writeHead(404, { "content-type": "text/plain" }).end("not found");
      return;
    }
    const q = url.searchParams;
    const username = String(q.get("userName") || q.get("nickname") || q.get("name") || "viewer").slice(0, 40);
    const count = Math.max(1, Math.min(1000, Math.floor(Number(q.get("count")) || 1)));
    const rawAmount = q.get("amount") ?? q.get("blocks") ?? q.get("seconds");
    let amount;
    if (rawAmount !== null) {
      const n = Math.floor(Number(rawAmount));
      if (Number.isFinite(n) && n > 0) amount = Math.min(10000, n);
    }
    const rawTime = q.get("time");
    let time;
    if (rawTime !== null) {
      const n = Math.floor(Number(rawTime));
      if (Number.isFinite(n) && n > 0) time = Math.min(600, n);
    }
    const rawPicture = q.get("userPicture") || q.get("avatar") || "";
    const userPicture = rawPicture ? { userPicture: rawPicture.slice(0, 2048) } : undefined;
    const timePart = time === undefined ? undefined : { time };
    const event =
      route.giftName === null
        ? { type: "follow", username, ...userPicture }
        : amount === undefined
          ? { type: "gift", username, giftName: route.giftName, count, ...timePart, ...userPicture }
          : { type: "gift", username, giftName: route.giftName, count, amount, ...timePart, ...userPicture };
    try {
      entry.sink(event);
      res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}');
    } catch {
      res.writeHead(500, { "content-type": "application/json" }).end('{"ok":false}');
    }
  });
  server.on("error", (err) => {
    console.error(`[internal-webhook] port ${port} error: ${err.message}`);
  });
  server.listen(port, "127.0.0.1");
  entry.server = server;
  servers.set(port, entry);
}

export function stopInternalWebhookServer(port) {
  const running = servers.get(port);
  if (!running) return;
  servers.delete(port);
  try {
    running.server?.close();
  } catch {}
}
