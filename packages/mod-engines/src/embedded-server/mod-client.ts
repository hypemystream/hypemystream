import { createHmac, randomUUID } from "node:crypto";
import { checkBlackOps3Health, dispatchBlackOps3Event } from "../engines/call-of-duty-zombies/transport";
import type { Transport } from "../engines/types";
import { getEngineHost } from "../host";
import type { GameEngine } from "../shared/game-connection-types";
import type { IpcResult } from "../shared/game-types";

/**
 * Static transport per engine — the descriptor's transport shape, resolved here from the engine
 * on the catalog row (MOD-NORMALIZATION.md §2). Dispatch / health / connection `switch` on
 * `transport.kind` and no longer special-case engine names. The per-game port for `localhost-http`
 * is resolved from `engine_config.port` via the port-registry and passed in by callers; `pathPrefix`
 * comes from the transport here.
 *
 *   - localhost-http: local mod HTTP bridge (Unity / Minecraft / GTA / Unreal / Godot).
 *   - game-inbox:     a validated, acknowledgement-backed game-native inbox (Call of Duty Zombies).
 *   - http-relay:     cloud engines — Roblox via the API route, http_webhook via an outbound URL.
 *   - null:           keyboard runs in-process; commands go through the keyboard queue, not here.
 */
export const ENGINE_TRANSPORTS: Record<GameEngine, Transport> = {
  unity: { kind: "localhost-http", pathPrefix: "/api" },
  minecraft: { kind: "localhost-http", pathPrefix: "" },
  gta: { kind: "localhost-http", pathPrefix: "" },
  // Insomniac titles (Spider-Man Remastered): winmm proxy + HMS DLL, root-path bridge like GTA.
  insomniac: { kind: "localhost-http", pathPrefix: "" },
  // Generic UE4SS-bridged Unreal games (Palworld, Sandwich Simulator, Only Climb, …).
  unreal: { kind: "localhost-http", pathPrefix: "/api" },
  // Godot GDScript autoload bridge (Find The Needle).
  godot: { kind: "localhost-http", pathPrefix: "/api" },
  call_of_duty_zombies: { kind: "game-inbox", protocol: "cod-zombies-v2" },
  roblox: {
    kind: "http-relay",
    target: "api-route",
    route: "/api/roblox-dispatch",
    method: "POST",
    bodyTemplate: "command-envelope",
  },
  http_webhook: { kind: "http-relay", target: "outbound-url", method: "GET", bodyTemplate: "query-params" },
  keyboard: null,
  // hms-internal hosts the game in-app but keeps the outbound-webhook command contract: the host fires
  // GETs at the per-command webhook URL (127.0.0.1:<webhookPort>/<path>), received by the vendored
  // inbound server when the hosted window is open (apps/desktop/src/main/internal-game/).
  "hms-internal": { kind: "http-relay", target: "outbound-url", method: "GET", bodyTemplate: "query-params" },
  "hms-remote": { kind: "http-relay", target: "outbound-url", method: "GET", bodyTemplate: "query-params" },
};

/**
 * Fallback localhost port per engine, used only when the catalog row carries no `engine_config.port`
 * (Unity / Minecraft / GTA don't yet author one — Unreal games do, and override via the port arg).
 * This is the only port source in this module; the old combined ENGINE_CONFIG port+pathPrefix map is
 * gone (pathPrefix now lives on the transport above).
 */
const ENGINE_DEFAULT_PORT: Partial<Record<GameEngine, number>> = {
  unity: 6090,
  minecraft: 9876,
  gta: 9878,
  insomniac: 9890,
  unreal: 6092,
  godot: 6140,
};

export type ModHealthResponse = {
  modVersion: string;
  gameVersion?: string;
  mcVersion?: string;
  playerName: string;
  worldName: string;
  serverRunning: boolean;
  /**
   * Stable kebab-case identifier the mod reports so the desktop can route a single shared-port
   * probe to the right game. Optional for backward compat with mods built before the field was added.
   */
  gameSlug?: string;
  /**
   * Build provenance (issue #522, Phase 1) — where the running mod build came from, stamped by the
   * mod's build script. Lets a dev tell a local build from a staging/prod-distributed one in the
   * verify loop. All optional for backward compat with mods built before the fields were added; a
   * mod that doesn't report them is treated as `unknown` provenance.
   *   - buildOrigin: intended values "local" | "staging" | "prod".
   *   - commit:      short git sha for local builds.
   *   - buildId:     CI/release identifier for published builds.
   * Provenance is separate metadata — it is NOT part of the HMAC command signature or the
   * install-state content-hash footprint.
   */
  buildOrigin?: string;
  commit?: string;
  buildId?: string;
  /**
   * Shared C# bridge fields (games/unity/_shared/EmbeddedServer.Bridge, #1573): the process-wide
   * last recorded error (handler exception, dispatcher failure, failed HMAC check, module load
   * error), when it happened (unix ms) and how many have been recorded since the game started;
   * the bridge's own version and whether /api/init has run this session. Optional: only mods built
   * on the bridge report them, and the desktop does not act on them yet.
   */
  lastError?: string | null;
  lastErrorAt?: number;
  errorCount?: number;
  bridgeVersion?: string;
  hmacInitialized?: boolean;
  /** Lua-dispatcher liveness for queue-backed mods; optional for older builds. */
  dispatcher?: {
    heartbeatMs: number;
    tick: number;
    commandsDequeued: number;
    commandsExecuted?: number;
    duplicatesSkipped?: number;
    recentDispatchIds: string[];
    consecutiveErrors?: number;
    lastError?: string | null;
    queueDepth?: number;
    queueCapacity?: number;
    queueHighWaterMark?: number;
    commandsAccepted?: number;
    commandsRejected?: number;
  };
};

export type ModCommandResponse = {
  success: boolean;
  message: string;
  resultCode: number;
};

export type ModStatusResponse = {
  inWorld: boolean;
  playerCount: number;
  health?: number;
  maxHealth?: number;
  tps?: number;
  tickCount?: number;
  playerPosition: { x: number; y: number; z: number } | null;
  [key: string]: unknown;
};

export type ActionMapEntry = {
  actionId: string;
  commandCode: string;
};

/** Maximum age (ms) a signed envelope timestamp can be before mods should reject it */
export const REPLAY_WINDOW_MS = 30_000;
export const DISPATCHER_STALE_MS = 10_000;
const DISPATCH_ACK_TIMEOUT_MS = 3_000;
const DISPATCH_ID_PARAM = "__hmsDispatchId";

// ---------------------------------------------------------------------------
// HMAC signing
// ---------------------------------------------------------------------------

export function signEnvelope(modToken: string, actionId: string, ts: number, params: Record<string, string>): string {
  const message = `${actionId}.${ts}.${JSON.stringify(params)}`;
  return createHmac("sha256", modToken).update(message).digest("hex");
}

export function buildEnvelope(
  command: string,
  params: Record<string, string>,
  modToken: string,
  actionMap: Map<string, string>,
): { actionId: string; params: Record<string, string>; ts: number; sig: string } | null {
  const actionId = actionMap.get(command);
  if (!actionId) return null;
  const ts = Date.now();
  const sig = signEnvelope(modToken, actionId, ts, params);
  return { actionId, params, ts, sig };
}

// ---------------------------------------------------------------------------
// localhost-http transport
// ---------------------------------------------------------------------------

function localhostBaseUrl(engine: GameEngine, pathPrefix: string, port?: number): string {
  const resolvedPort = port ?? ENGINE_DEFAULT_PORT[engine];
  return `http://127.0.0.1:${resolvedPort}${pathPrefix}`;
}

/** A reachable native listener is not enough when its Lua queue consumer has stopped. */
export function isDispatcherFresh(health: ModHealthResponse, nowMs = Date.now()): boolean {
  if (!health.dispatcher) return true;
  const heartbeatMs = health.dispatcher.heartbeatMs;
  if (!Number.isFinite(heartbeatMs) || Math.abs(nowMs - heartbeatMs) > DISPATCHER_STALE_MS) return false;
  return (health.dispatcher.consecutiveErrors ?? 0) < 3;
}

/**
 * What came back on the mod's port, classified for the retry policy in `modRequest`:
 *   - json:     parsed JSON of any shape. A non-object (array / null / primitive) is passed through as the
 *               response data exactly as before #1572 — only objects are inspected for `ok` / `success`.
 *   - empty:    HTTP answered with no body at all. A mod that is still booting (listener up, handlers not
 *               yet registered) looks like this, so it stays on the unreachable/transient-retry path.
 *   - non_json: a NON-EMPTY body that is not JSON — the wrong process on the port, a crashed handler
 *               returning an HTML error page, a proxy page.
 * The body read's own `AbortError` (signal timeout) is rethrown so it reaches the outer catch and is reported
 * as a timeout, not as a non-JSON body.
 */
type ParsedBody = { kind: "json"; value: unknown } | { kind: "empty" } | { kind: "non_json" };

async function parseJsonBody(response: Response): Promise<ParsedBody> {
  let text: string;
  try {
    text = await response.text();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    return { kind: "empty" };
  }
  if (text.trim().length === 0) return { kind: "empty" };
  try {
    return { kind: "json", value: JSON.parse(text) };
  } catch {
    return { kind: "non_json" };
  }
}

const TRANSIENT_RETRY_ATTEMPTS = 3;
const TRANSIENT_RETRY_DELAY_MS = 300;

/** Retry transient failures for commands/init only (not health/status polls). */
function isRetryablePath(path: string): boolean {
  return path === "/command" || path === "/init";
}

async function modRequest<T>(
  engine: GameEngine,
  pathPrefix: string,
  path: string,
  init?: RequestInit,
  attempt = 1,
  port?: number,
): Promise<IpcResult<T>> {
  try {
    const baseUrl = localhostBaseUrl(engine, pathPrefix, port);
    // Connection reuse (desktop host): Electron's `net.fetch` runs over the session's Chromium network stack, which
    // keeps a per-origin HTTP/1.1 keep-alive socket pool. Repeated commands to the same stable
    // `127.0.0.1:<port>` origin reuse a pooled connection rather than opening a fresh TCP+handshake
    // per call — no Node-style keep-alive `Agent` to wire up here; pooling is handled by the session.
    const response = await getEngineHost().fetch(`${baseUrl}${path}`, init);
    const body = await parseJsonBody(response);
    if (body.kind !== "json") {
      // A body that is not JSON shares the transient budget with network errors: a mod that is still booting
      // can answer its first request with an empty body (or a placeholder page) and be fine 300ms later.
      // Only once the budget is spent do the two faults diverge (epic #1572 / #1323):
      //   - empty    → MOD_UNREACHABLE: indistinguishable from "nothing is really there yet".
      //   - non_json → MOD_NON_JSON: something answered on the port, but it is not the mod (wrong process,
      //                crashed handler returning HTML, a proxy page). Callers treat it like MOD_UNREACHABLE
      //                for connection state — it must never surface as "mod out of date".
      if (isRetryablePath(path) && attempt < TRANSIENT_RETRY_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, TRANSIENT_RETRY_DELAY_MS));
        return modRequest(engine, pathPrefix, path, init, attempt + 1, port);
      }
      return body.kind === "empty"
        ? {
            ok: false,
            code: "MOD_UNREACHABLE",
            message: `Mod answered HTTP ${response.status} with an empty body`,
          }
        : {
            ok: false,
            code: "MOD_NON_JSON",
            message: `Mod answered HTTP ${response.status} with a non-JSON body`,
          };
    }
    // Valid JSON that is not an object (array / null / primitive) is handed back as-is, as it always was; only
    // an object is inspected for the mod's ok / success / message fields.
    const json: Record<string, unknown> =
      typeof body.value === "object" && body.value !== null ? (body.value as Record<string, unknown>) : {};

    // Mods return either {ok:false} (newer convention) or {success:false} (HmacValidator routes).
    // Both must be surfaced as IpcResult failures so callers can log/react instead of silently
    // treating "Not initialized" or "Invalid signature" as success.
    const modFailed = json.ok === false || json.success === false;
    if (!response.ok || modFailed) {
      const baseMsg = (json.message as string) ?? (json.error as string) ?? `HTTP ${response.status}`;
      const rcSuffix = typeof json.resultCode === "number" ? ` (resultCode=${json.resultCode})` : "";
      // Tag the recoverable HMAC failures so the IPC / live-manager layers can re-run /mod-init and
      // retry the command instead of forcing the user to switch pages or restart the desktop:
      //   - "HMAC not initialized"  → the mod reset its in-memory state (every game restart).
      //   - "Invalid signature …"   → the mod holds a different token than we signed with (e.g. a
      //     game-switch / token-churn race revoked-and-reminted the token out from under us, or the
      //     stored creds were for a different game). Re-init mints + re-hands a matching token.
      //   - "Missing required fields …" → we dispatched UNSIGNED at an HMAC-initialized mod. Happens
      //     when the desktop restarts while the game keeps running: the mod still holds the previous
      //     session's token, the fresh session has no stored auth, so the first fire goes unsigned.
      //     Re-init + signed retry heals it exactly like the other two.
      const modMsg = typeof json.message === "string" ? json.message : "";
      const hmacUninit = modMsg.startsWith("HMAC not initialized");
      const hmacBadSig = modMsg.startsWith("Invalid signature");
      const hmacEnvelopeRequired = modMsg.startsWith("Missing required fields");
      const code = hmacUninit
        ? "MOD_HMAC_UNINITIALIZED"
        : hmacBadSig
          ? "MOD_HMAC_INVALID_SIG"
          : hmacEnvelopeRequired
            ? "MOD_HMAC_ENVELOPE_REQUIRED"
            : ((json.code as string) ?? "MOD_ERROR");
      return {
        ok: false,
        code,
        message: `${baseMsg}${rcSuffix}`,
      };
    }

    return { ok: true, data: body.value as T };
  } catch (err) {
    // Retry transient network failures for commands/init only (not health/status polls). A timeout
    // (AbortError, from the connect or the body read) is reported straight away: the deadline was the budget.
    const isAbortError = err instanceof Error && err.name === "AbortError";
    if (isRetryablePath(path) && !isAbortError && attempt < TRANSIENT_RETRY_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, TRANSIENT_RETRY_DELAY_MS));
      return modRequest(engine, pathPrefix, path, init, attempt + 1, port);
    }
    return {
      ok: false,
      code: "MOD_UNREACHABLE",
      message: `Could not connect to game mod: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function awaitDispatcherAck(
  engine: GameEngine,
  pathPrefix: string,
  port: number | undefined,
  dispatchId: string,
  accepted: IpcResult<ModCommandResponse>,
): Promise<IpcResult<ModCommandResponse>> {
  if (!accepted.ok) return accepted;
  const deadline = Date.now() + DISPATCH_ACK_TIMEOUT_MS;
  let sawDispatcherTelemetry = false;
  let lastDispatcherTick: number | null = null;
  let dispatcherAdvanced = false;
  let hasDispatchIdArray = false;

  while (Date.now() < deadline) {
    const health = await modRequest<ModHealthResponse>(
      engine,
      pathPrefix,
      "/health",
      { signal: AbortSignal.timeout(500) },
      1,
      port,
    );
    if (health.ok) {
      const dispatcher = health.data.dispatcher;
      // Preserve queue-accepted behavior for older mods until they adopt dequeue acknowledgements.
      if (!dispatcher) return accepted;
      sawDispatcherTelemetry = true;
      if (Array.isArray(dispatcher.recentDispatchIds)) hasDispatchIdArray = true;
      if (dispatcher.recentDispatchIds?.includes(dispatchId)) return accepted;
      if (!isDispatcherFresh(health.data)) {
        return {
          ok: false,
          code: "MOD_DISPATCHER_STALE",
          message: "The mod's HTTP bridge is reachable, but its game dispatcher is not running.",
        };
      }
      // Some native bridges acknowledge a queued command but omit its transport-only
      // dispatch ID from the status copy. A changing tick still proves the game-side
      // consumer is alive, so don't surface a false failed command in that case.
      if (lastDispatcherTick !== null && dispatcher.tick > lastDispatcherTick) dispatcherAdvanced = true;
      lastDispatcherTick = dispatcher.tick;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  // A bridge that exposes recentDispatchIds is expected to record the id when its handler
  // runs, so a missing id is a real execution failure (the mod-side handler reported
  // failure) rather than a telemetry omission. The tick-advance fallback stays in place
  // only for bridges that queue-ack without copying the id into status.
  if (!sawDispatcherTelemetry || (!hasDispatchIdArray && dispatcherAdvanced)) {
    // The command endpoint already accepted this event. If its independent
    // health probe is temporarily unavailable, report the accepted command and
    // let the normal connection poll surface a genuine bridge outage instead.
    return accepted;
  }

  return {
    ok: false,
    code: "MOD_DISPATCH_NOT_EXECUTED",
    message: "The mod accepted the command but did not dequeue it in time.",
  };
}

// ---------------------------------------------------------------------------
// http-relay transport (cloud engines: Roblox API route, http_webhook outbound URL)
// ---------------------------------------------------------------------------

async function relayOutboundUrl(
  transport: Extract<Transport, { kind: "http-relay" }>,
  webhookUrl: string | null | undefined,
  params: Record<string, string>,
): Promise<IpcResult<ModCommandResponse>> {
  if (!webhookUrl) {
    return { ok: false, code: "WEBHOOK_ERROR", message: "No webhook URL configured for this command." };
  }
  try {
    const url = new URL(webhookUrl);
    if (transport.bodyTemplate === "query-params") {
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    }
    const response = await getEngineHost().fetch(url.toString(), {
      method: transport.method,
      signal: AbortSignal.timeout(7000),
    });
    const text = await response.text();
    return { ok: true, data: { success: response.ok, message: text || "OK", resultCode: response.status } };
  } catch (err) {
    return { ok: false, code: "WEBHOOK_ERROR", message: String(err) };
  }
}

function relayApiRoute(
  transport: Extract<Transport, { kind: "http-relay" }>,
  gameId: string | undefined,
  command: string,
  params: Record<string, string>,
): Promise<IpcResult<ModCommandResponse>> {
  // Remote dispatch goes through the API — no local signing needed. The session-authed POST is the
  // host's (desktop: api-client `post`); a host without one cannot relay.
  const apiPost = getEngineHost().apiPost;
  if (!apiPost) {
    return Promise.resolve({
      ok: false,
      code: "UNSUPPORTED_TRANSPORT",
      message: "This host has no API session to relay api-route commands.",
    });
  }
  return apiPost<ModCommandResponse>(transport.route ?? "/api/roblox-dispatch", { gameId, command, params });
}

// ---------------------------------------------------------------------------
// Init handshake — sends token + action map to mod at session start
// ---------------------------------------------------------------------------

export async function initMod(
  engine: GameEngine,
  modToken: string,
  actionMap: ActionMapEntry[],
  port?: number,
): Promise<IpcResult<{ initialized: boolean }>> {
  const payload = { token: modToken, actionMap, replayWindowMs: REPLAY_WINDOW_MS };
  const transport = ENGINE_TRANSPORTS[engine];

  // Only localhost mods have a /init handshake. Cloud (http-relay) + in-process (keyboard) engines
  // have no local mod to initialize — report success so callers treat them as ready.
  if (transport?.kind !== "localhost-http") return { ok: true, data: { initialized: true } };

  // Port MUST be passed: several `unreal` games run on distinct ports (Palworld 6091, Sandwich 6092,
  // Only Climb 6093). Without it, modRequest falls back to ENGINE_DEFAULT_PORT (6092) and the /init
  // handshake only ever reaches whichever game sits on the default — every other game's mod stays
  // HMAC-uninitialized and rejects all commands.
  return modRequest<{ initialized: boolean }>(
    engine,
    transport.pathPrefix,
    "/init",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    },
    1,
    port,
  );
}

// ---------------------------------------------------------------------------
// Public API — dispatches on the engine's transport kind
// ---------------------------------------------------------------------------

export function checkModHealth(
  engine: GameEngine = "unity",
  port?: number,
  gameId?: string,
): Promise<IpcResult<ModHealthResponse>> {
  const transport = ENGINE_TRANSPORTS[engine];
  switch (transport?.kind) {
    case "localhost-http":
      // 2s cap so a stuck localhost socket (firewall, AV scan, port held by something that doesn't
      // respond) can't queue probes faster than they resolve. The poll cadence is 5s in
      // useGameConnection, so 2s leaves headroom for healthy mods.
      return modRequest<ModHealthResponse>(
        engine,
        transport.pathPrefix,
        "/health",
        { signal: AbortSignal.timeout(2000) },
        1,
        port,
      );
    case "game-inbox":
      return checkBlackOps3Health(gameId);
    default:
      // http-relay (cloud) + keyboard (in-process) have no local mod — report healthy so the
      // renderer's connection indicator doesn't show a spurious error.
      return Promise.resolve({
        ok: true,
        data: {
          modVersion: transport === null ? "local" : "cloud",
          playerName: "N/A",
          worldName: "N/A",
          serverRunning: true,
        },
      });
  }
}

export async function sendModCommand(
  command: string,
  engine: GameEngine = "unity",
  params?: Record<string, string> | null,
  gameId?: string,
  modToken?: string,
  actionMap?: Map<string, string>,
  webhookUrl?: string | null,
  port?: number,
  awaitDequeue = true,
): Promise<IpcResult<ModCommandResponse>> {
  const transport = ENGINE_TRANSPORTS[engine];
  const normalizedParams = params ?? {};

  switch (transport?.kind) {
    case "game-inbox":
      return dispatchBlackOps3Event(gameId, command, normalizedParams);

    case "http-relay":
      return transport.target === "outbound-url"
        ? relayOutboundUrl(transport, webhookUrl, normalizedParams)
        : relayApiRoute(transport, gameId, command, normalizedParams);

    case "localhost-http": {
      // Shelves and Sorcery's Timed mode posts to global Steam leaderboards; the mod rejects
      // non-Casual runs too, but checking first gives the streamer a clear Casual-only error.
      if (gameId === "game-shelves-and-sorcery" || gameId === "shelves-and-sorcery") {
        const state = await modRequest<ModStatusResponse>(
          engine,
          transport.pathPrefix,
          "/state",
          { signal: AbortSignal.timeout(2000) },
          1,
          port,
        );
        if (!state.ok) return state;
        if (state.data.eligible !== true) {
          return {
            ok: false,
            code: "MOD_MODE_RESTRICTED",
            message: "Shelves and Sorcery commands work only in Casual mode.",
          };
        }
      }
      const dispatchId = randomUUID();
      const acknowledgedParams = { ...normalizedParams, [DISPATCH_ID_PARAM]: dispatchId };
      // Unsigned fallback — used when the game does not have HMAC enabled yet.
      if (!modToken || !actionMap) {
        console.warn(`[mod-client] Sending unsigned command to ${engine} — HMAC not enabled for this game`);
        const accepted = await modRequest<ModCommandResponse>(
          engine,
          transport.pathPrefix,
          "/command",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ command, ...acknowledgedParams }),
            signal: AbortSignal.timeout(20000),
          },
          1,
          port,
        );
        if (!awaitDequeue) return accepted;
        return awaitDispatcherAck(engine, transport.pathPrefix, port, dispatchId, accepted);
      }

      // Signed path — HMAC-enabled games.
      const envelope = buildEnvelope(command, acknowledgedParams, modToken, actionMap);
      if (!envelope) return { ok: false, code: "UNKNOWN_COMMAND", message: `No action mapping for: ${command}` };
      const accepted = await modRequest<ModCommandResponse>(
        engine,
        transport.pathPrefix,
        "/command",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(envelope),
          signal: AbortSignal.timeout(20000),
        },
        1,
        port,
      );
      if (!awaitDequeue) return accepted;
      return awaitDispatcherAck(engine, transport.pathPrefix, port, dispatchId, accepted);
    }

    default:
      // transport === null → keyboard. Keyboard-engine commands are dispatched via the keyboard
      // queue, not through this path; callers (live-manager, IPC test handler) branch before
      // calling sendModCommand. If we end up here, something is mis-wired.
      return {
        ok: false,
        code: "UNSUPPORTED_ENGINE",
        message: "Keyboard-engine commands must use the keyboard dispatcher, not sendModCommand.",
      };
  }
}

export function getModStatus(engine: GameEngine = "unity", port?: number): Promise<IpcResult<ModStatusResponse>> {
  const transport = ENGINE_TRANSPORTS[engine];
  switch (transport?.kind) {
    case "localhost-http":
      return modRequest<ModStatusResponse>(engine, transport.pathPrefix, "/status", undefined, 1, port);
    default:
      // http-relay (cloud) + keyboard (in-process): no local status source.
      return Promise.resolve({ ok: true, data: { inWorld: true, playerCount: 0, playerPosition: null } });
  }
}
