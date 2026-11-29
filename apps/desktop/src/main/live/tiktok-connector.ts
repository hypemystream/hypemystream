import { API_BASE_URL, post } from "../api-client";
import { LIVE_CAPABILITIES } from "../../shared/game-types";
import { log } from "../log-collector";
import { RELAY_RECONNECT_POLICY } from "./reconnect-policy";
import { EventEmitter } from "node:events";
import WebSocket from "ws";

export function extractErrorDetail(err) {
  if (err == null) return "Unknown error";
  if (typeof err === "string") return err || "Unknown error";
  if (err instanceof Error) return err.message || err.name || "Error";
  if (typeof err === "object") {
    const value = err;
    if (typeof value.message === "string" && value.message) return value.message;
    if (typeof value.reason === "string" && value.reason) return value.reason;
    if (typeof value.code === "string" && value.code) return value.code;
    if (typeof value.code === "number") return `code ${value.code}`;
    if (value.error !== undefined && value.error !== err) {
      const nested = extractErrorDetail(value.error);
      if (nested !== "Unknown error") return nested;
    }
    try {
      const json = JSON.stringify(value);
      if (json && json !== "{}") return json.length > 500 ? `${json.slice(0, 500)}…` : json;
    } catch {}
    const constructorName = value.constructor?.name;
    if (constructorName && constructorName !== "Object") return constructorName;
  }
  return String(err);
}

export function classifyConnectError(err) {
  const msg = typeof err === "string" ? err : err?.message || "";
  const lower = msg.toLowerCase();
  if (lower.includes("isn't online") || lower.includes("not live") || lower.includes("live has ended"))
    return "TikTok user not online";
  if (lower.includes("room id") || lower.includes("roomid") || lower.includes("failed to retrieve live status"))
    return "TikTok user not found";
  if (lower.includes("invalid") && lower.includes("uniqueid")) return "Invalid TikTok username";
  if (lower.includes("already connect")) return "Already connecting — please wait";
  if (lower.includes("captcha") || lower.includes("blocked")) return "Temporarily blocked by TikTok — try again later";
  if (lower.includes("too many") || lower.includes("rate limit"))
    return "Too many connection attempts — try again later";
  if (lower.includes("max connec")) return "Connection service at capacity — try again shortly";
  if (
    lower.includes("sign server") ||
    lower.includes("sign a request") ||
    lower.includes("missing tokens") ||
    lower.includes("no cookies received") ||
    lower.includes("permission") ||
    lower.includes("premium") ||
    lower.includes("api key") ||
    lower.includes("api error") ||
    lower.includes("invalid response") ||
    lower.includes("missing cursor") ||
    lower.includes("failed to fetch") ||
    lower.includes("authentication failed") ||
    lower.includes("service error")
  )
    return "Connection service error — try again later";
  if (lower.includes("websocket") || lower.includes("econnrefused") || lower.includes("etimedout"))
    return "Connection failed — check your internet";
  return msg || "Failed to connect";
}

export function parseRelayEvent(raw) {
  let value;
  try {
    value = JSON.parse(raw.toString());
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const message = value;
  if (message.protocolVersion !== 1 || typeof message.type !== "string") return null;
  if (message.type === "ready") return message;
  if (message.type === "ended" || message.type === "fatal") {
    return typeof message.message === "string" ? message : null;
  }
  if (
    message.type === "event" &&
    ["gift", "like", "follow", "share", "chat"].includes(String(message.event)) &&
    "payload" in message
  ) {
    return message;
  }
  return null;
}

export function relayUrl() {
  const url = new URL(API_BASE_URL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws/live";
  url.search = "";
  return url.toString();
}

export const EARLY_END_CONNECT_RETRIES = 2;
export const EARLY_END_RETRY_DELAY_MS = 3000;
export const RELAY_SILENCE_TIMEOUT_MS = 40000;
export const RELAY_LIVENESS_CHECK_MS = 5000;

export class EarlyEndError extends Error {}

export class TikTokLiveConnector {
  constructor(handle, sessionId) {
    this.handle = handle;
    this.sessionId = sessionId;
  }
  reconnectPolicy;
  platform = "tiktok";
  capabilities = LIVE_CAPABILITIES.tiktok;
  connection = null;
  emitter = new EventEmitter();
  intentional = false;
  terminal = false;
  generation = 0;
  livenessTimer = null;
  livenessSocket = null;
  on(event, handler) {
    this.emitter.on(event, handler);
  }
  async connect() {
    if (!this.handle || !this.sessionId) throw new Error("Streaming session is missing");
    const generation = ++this.generation;
    this.intentional = false;
    this.terminal = false;
    for (let attempt = 0; ; attempt++) {
      try {
        await this.connectOnce(generation);
        return;
      } catch (err) {
        if (
          !(err instanceof EarlyEndError) ||
          attempt >= EARLY_END_CONNECT_RETRIES ||
          this.intentional ||
          generation !== this.generation
        ) {
          if (err instanceof EarlyEndError) {
            this.terminal = true;
            this.emitter.emit("end");
          }
          throw err;
        }
        log("info", "Live: Early stream end before readiness; retrying the same session", {
          sessionId: String(this.sessionId),
          attempt: attempt + 1,
          delayMs: EARLY_END_RETRY_DELAY_MS,
        });
        await new Promise((resolve) => setTimeout(resolve, EARLY_END_RETRY_DELAY_MS));
        if (this.intentional || generation !== this.generation) throw new Error("Connection was cancelled");
      }
    }
  }
  async connectOnce(generation) {
    const sessionId = this.sessionId;
    if (!sessionId) throw new Error("Streaming session is missing");
    const ticket = await post(
      `/api/sessions/${encodeURIComponent(sessionId)}/live-relay-ticket`,
      {},
      { timeoutMs: 10000 },
    );
    if (generation !== this.generation || this.intentional) throw new Error("Connection was cancelled");
    if (!ticket.ok) {
      if (["SESSION_NOT_ACTIVE", "LIVE_HANDLE_REQUIRED", "UNAUTHORIZED", "FORBIDDEN"].includes(ticket.code)) {
        this.terminal = true;
        this.emitter.emit("fatal", ticket.message);
      }
      throw new Error(ticket.message);
    }
    this.reconnectPolicy = RELAY_RECONNECT_POLICY;
    const requestedTimeout = ticket.data.connectTimeoutMs;
    const connectTimeoutMs =
      typeof requestedTimeout === "number" &&
      Number.isInteger(requestedTimeout) &&
      requestedTimeout >= 20000 &&
      requestedTimeout <= 60000
        ? requestedTimeout
        : ticket.data.provider === "hms"
          ? 45000
          : 20000;
    await new Promise((resolve, reject) => {
      let ready = false;
      let settled = false;
      const startedAt = Date.now();
      let lastMessageAt = null;
      let lastPingAt = null;
      let silenceDropped = false;
      const socket = new WebSocket(relayUrl(), {
        headers: { Authorization: `Bearer ${ticket.data.ticket}` },
        maxPayload: 64 * 1024,
      });
      this.connection = socket;
      socket.on("ping", () => {
        lastPingAt = Date.now();
      });
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          log("warn", "Live: Relay connection timed out", { sessionId: this.sessionId, timeoutMs: connectTimeoutMs });
          socket.close();
          reject(new Error("Connection timed out"));
        }
      }, connectTimeoutMs);
      const fail = (message) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        reject(new Error(classifyConnectError(message)));
      };
      socket.on("message", (raw) => {
        lastMessageAt = Date.now();
        if (this.intentional || this.terminal) return;
        const message = parseRelayEvent(raw);
        if (!message) return;
        if (message.type === "ready") {
          ready = true;
          this.startLivenessWatchdog(
            socket,
            () => Math.max(lastPingAt ?? 0, lastMessageAt ?? 0),
            () => {
              silenceDropped = true;
            },
          );
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve();
          }
          return;
        }
        if (message.type === "ended") {
          if (message.retryable === true) {
            if (!ready) {
              if (settled) return;
              settled = true;
              clearTimeout(timeout);
              reject(new EarlyEndError(classifyConnectError(message.message)));
              return;
            }
            this.terminal = true;
            this.emitter.emit("end", { retryable: true });
            return;
          }
          this.terminal = true;
          if (!ready) fail(message.message);
          this.emitter.emit("end");
          return;
        }
        if (message.type === "fatal") {
          if (!ready) fail(message.message);
          if (!message.retryable) {
            this.terminal = true;
            this.emitter.emit("fatal", message.message);
          } else if (ready) this.emitter.emit("error", new Error(message.message));
          return;
        }
        if (message.type !== "event") return;
        if (message.event === "gift") this.emitter.emit("gift", message.payload);
        else if (message.event === "like") this.emitter.emit("like", message.payload);
        else if (message.event === "follow") this.emitter.emit("follow", message.payload);
        else if (message.event === "share") this.emitter.emit("share", message.payload);
        else if (message.event === "chat") this.emitter.emit("chat", message.payload);
      });
      socket.on("close", (code, reason) => {
        clearTimeout(timeout);
        this.stopLivenessWatchdog(socket);
        const knownReasons = {
          "User disconnected": "user_disconnect",
          "Server shutting down": "server_shutdown",
          "Superseded by a new connection": "superseded",
          "Session stopped": "session_stopped",
        };
        log("info", "Live: Relay socket closed", {
          sessionId: this.sessionId,
          code,
          reasonCategory: Object.hasOwn(knownReasons, reason.toString())
            ? knownReasons[reason.toString()]
            : "unrecognized",
          intentional: this.intentional,
          terminal: this.terminal,
          ready,
          durationMs: Date.now() - startedAt,
          lastMessageAgeMs: lastMessageAt === null ? null : Date.now() - lastMessageAt,
          lastServerPingAgeMs: lastPingAt === null ? null : Date.now() - lastPingAt,
        });
        if (this.connection === socket) this.connection = null;
        if (!ready) fail(reason.toString() || `Connection closed (${code})`);
        else if (!this.intentional && !this.terminal && !silenceDropped) this.emitter.emit("dropped");
      });
      socket.on("error", (err) => {
        if (this.intentional || this.terminal) {
          if (!ready) fail("Connection was cancelled");
          return;
        }
        if (!ready) fail(extractErrorDetail(err));
        else this.emitter.emit("error", new Error(extractErrorDetail(err)));
      });
    });
  }
  /**
   * Drops a ready socket that has heard nothing (no ping, no message) for RELAY_SILENCE_TIMEOUT_MS. It reports the
   * drop itself rather than waiting for `close`: on a stalled path that is exactly the event that may not come soon.
   */
  startLivenessWatchdog(socket, lastHeardAt, onDropped) {
    this.stopLivenessWatchdog();
    this.livenessSocket = socket;
    this.livenessTimer = setInterval(() => {
      if (this.intentional || this.terminal || this.connection !== socket) {
        this.stopLivenessWatchdog();
        return;
      }
      const silentMs = Date.now() - lastHeardAt();
      if (silentMs < RELAY_SILENCE_TIMEOUT_MS) return;
      this.stopLivenessWatchdog();
      log("warn", "Live: Relay socket silent; dropping it to reconnect", { sessionId: this.sessionId, silentMs });
      onDropped();
      this.connection = null;
      socket.terminate();
      this.emitter.emit("dropped");
    }, RELAY_LIVENESS_CHECK_MS);
  }
  /** Stops the watchdog; with `socket`, only when it is the socket being watched (a retry may own a newer one). */
  stopLivenessWatchdog(socket) {
    if (socket && socket !== this.livenessSocket) return;
    if (this.livenessTimer) clearInterval(this.livenessTimer);
    this.livenessTimer = null;
    this.livenessSocket = null;
  }
  disconnect() {
    this.stopLivenessWatchdog();
    this.generation++;
    this.intentional = true;
    this.connection?.close(1000, "User disconnected");
    this.connection = null;
  }
  removeAllListeners() {
    this.emitter.removeAllListeners();
  }
  classifyError(err) {
    return classifyConnectError(err);
  }
}
