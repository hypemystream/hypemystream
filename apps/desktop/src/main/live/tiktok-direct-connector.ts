import { EventEmitter } from "node:events";
import { LIVE_CAPABILITIES } from "../../shared/game-types";
import { log } from "../log-collector";
import {
  chatPayload,
  classifyDirectConnectError,
  firstSighting,
  giftPayload,
  isOlderThan,
  likePayload,
  socialPayload,
  viewersPayload,
} from "./tiktok-direct-payloads";

/** Reconnects pace themselves: every attempt asks the sign server again, and its free limits are small. */
export const DIRECT_RECONNECT_POLICY = {
  maxAttempts: 8,
  delaysMs: [3000, 5000, 10000, 15000, 30000],
  maxElapsedMs: 180000,
  jitterMs: 1000,
};
export const DIRECT_CONNECT_TIMEOUT_MS = 45000;
/** Chat older than this when the connection opens is TikTok's backlog of recent messages, not new chat. */
const CHAT_BACKLOG_MS = 10000;

/**
 * tiktok-live-connector keeps its Euler Stream settings in a global `SignConfig` and caches the API client built
 * from it, so a changed (or removed) key only applies once that cache is dropped.
 */
export function applySignApiKey(signConfig, signApiKey) {
  const next = signApiKey || process.env.SIGN_API_KEY || undefined;
  if (signConfig.apiKey === next && signConfig.cachedInstance) return;
  signConfig.apiKey = next;
  signConfig.cachedInstance = undefined;
}

async function createTikTokConnection(handle, { signApiKey }) {
  const { SignConfig, TikTokLiveConnection } = await import("tiktok-live-connector");
  applySignApiKey(SignConfig, signApiKey);
  return new TikTokLiveConnection(handle, {
    // The backlog of older chat is not replayed; gift messages carry their own gift (name, diamonds, picture).
    processInitialData: false,
    fetchRoomInfoOnConnect: true,
    enableExtendedGiftInfo: false,
    webClientOptions: { timeout: { request: 15000 } },
    wsClientOptions: { handshakeTimeout: 15000 },
  });
}

/**
 * TikTok LIVE straight from this PC (no HypeMyStream cloud relay), via tiktok-live-connector and the streamer's own
 * Euler Stream sign key. Emits the events and payloads of TikTokLiveConnector: gift, like, chat, follow, share,
 * end, fatal, dropped, error; plus join and viewers, which the app may listen to.
 */
export class TikTokDirectConnector {
  platform = "tiktok";
  capabilities = LIVE_CAPABILITIES.tiktok;
  reconnectPolicy = DIRECT_RECONNECT_POLICY;
  emitter = new EventEmitter();
  connection = null;
  intentional = false;
  terminal = false;
  ready = false;
  generation = 0;

  constructor(handle, sessionId, options = {}) {
    this.handle = typeof handle === "string" ? handle.trim().replace(/^@+/, "") : "";
    this.sessionId = sessionId;
    this.signApiKey = options.signApiKey || null;
    this.createConnection = options.createConnection ?? createTikTokConnection;
    this.connectTimeoutMs = options.connectTimeoutMs ?? DIRECT_CONNECT_TIMEOUT_MS;
  }

  on(event, handler) {
    this.emitter.on(event, handler);
  }

  async connect() {
    if (!this.handle) throw new Error("Add your TikTok username first");
    const generation = ++this.generation;
    this.intentional = false;
    this.terminal = false;
    this.ready = false;
    const cancelled = () => this.intentional || generation !== this.generation;
    const connection = await this.createConnection(this.handle, { signApiKey: this.signApiKey });
    if (cancelled()) {
      this.release(connection);
      throw new Error("Connection was cancelled");
    }
    this.connection = connection;
    const connectedFrom = Date.now();
    this.wire(connection, connectedFrom);
    let timer = null;
    const pending = Promise.resolve().then(() => connection.connect());
    try {
      await Promise.race([
        pending,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Connecting to TikTok timed out")), this.connectTimeoutMs);
        }),
      ]);
    } catch (err) {
      if (this.connection === connection) this.connection = null;
      this.release(connection);
      // A connect that outlived the timeout must not stay open in the background once it does get through.
      pending.then(
        () => this.release(connection),
        () => {},
      );
      log("warn", "Live: TikTok direct connect failed", {
        sessionId: this.sessionId,
        error: err instanceof Error ? `${err.name}: ${err.message}`.slice(0, 500) : String(err),
        signKey: Boolean(this.signApiKey),
      });
      throw err;
    } finally {
      clearTimeout(timer);
    }
    if (cancelled() || this.connection !== connection) {
      this.release(connection);
      throw new Error("Connection was cancelled");
    }
    this.ready = true;
    log("info", "Live: Connected to TikTok LIVE directly", {
      sessionId: this.sessionId,
      roomId: connection.roomId ? String(connection.roomId) : null,
      signKey: Boolean(this.signApiKey),
    });
  }

  wire(connection, connectedFrom) {
    const active = () => this.connection === connection && !this.intentional && !this.terminal;
    const forward = (event, toPayload) => (message) => {
      if (!active()) return;
      try {
        const payload = toPayload(message);
        if (payload) this.emitter.emit(event, payload);
      } catch (err) {
        log("warn", "Live: Could not read a TikTok message", {
          event,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    };
    connection.on("gift", forward("gift", giftPayload));
    connection.on("like", forward("like", likePayload));
    connection.on(
      "chat",
      forward("chat", (m) => {
        if (isOlderThan(m, connectedFrom - CHAT_BACKLOG_MS)) return null;
        if (!firstSighting(this.handle.toLowerCase(), m)) return null;
        return chatPayload(m);
      }),
    );
    connection.on("follow", forward("follow", socialPayload));
    connection.on("share", forward("share", socialPayload));
    connection.on(
      "member",
      forward("join", (m) => {
        const payload = socialPayload(m);
        return payload.user ? payload : null;
      }),
    );
    connection.on("roomUser", forward("viewers", viewersPayload));
    connection.on("streamEnd", () => {
      if (!active()) return;
      this.terminal = true;
      log("info", "Live: TikTok LIVE ended", { sessionId: this.sessionId });
      this.emitter.emit("end");
    });
    connection.on("disconnected", (info) => {
      if (this.connection !== connection) return;
      this.connection = null;
      log("info", "Live: TikTok connection closed", {
        sessionId: this.sessionId,
        code: info?.code ?? null,
        intentional: this.intentional,
        terminal: this.terminal,
        ready: this.ready,
      });
      if (this.ready && !this.intentional && !this.terminal) this.emitter.emit("dropped");
    });
    connection.on("error", (event) => {
      const info = typeof event?.info === "string" ? event.info : "TikTok connection error";
      const exception = event?.exception ?? event;
      const detail = exception instanceof Error ? exception.message : String(exception ?? "");
      log("warn", "Live: TikTok connection error", { info, error: detail.slice(0, 500) });
      // Undecodable single messages are logged only; a failing socket is worth telling the streamer about.
      if (this.ready && active() && /websocket error/i.test(info)) {
        this.emitter.emit("error", new Error(detail || info));
      }
    });
  }

  release(connection) {
    Promise.resolve()
      .then(() => connection.disconnect())
      .catch(() => {})
      .finally(() => connection.removeAllListeners?.());
  }

  disconnect() {
    this.generation++;
    this.intentional = true;
    const connection = this.connection;
    this.connection = null;
    if (connection) this.release(connection);
  }

  removeAllListeners() {
    this.emitter.removeAllListeners();
  }

  classifyError(err) {
    return classifyDirectConnectError(err, { handle: this.handle, hasSignKey: Boolean(this.signApiKey) });
  }
}
