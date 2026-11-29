import { getEngineHost } from "../host";
import type { Game } from "../shared/game-types";
import type { EngineDescriptor, EngineHandler } from "./types";

/**
 * No-physical engines (MOD-NORMALIZATION.md §2): Roblox, http_webhook, and keyboard install nothing
 * on the customer's disk, so their handlers are almost pure descriptors — no `detect`/`inspect`/
 * `installMod`/`uninstall` (their absence is exactly "no physical install", NOT "healthy"). The only
 * extra capability is an OPTIONAL `probeLiveness`: reachability is a separate signal, and its absence
 * means *unknown*, never ok. (This removes the old contradiction where a synthetic probe reported
 * green while computeConnected immediately reported red.)
 */

const robloxDescriptor: EngineDescriptor = {
  engine: "roblox",
  // Cloud engine reached through the API route; per-game params resolved at dispatch from engine_config.
  transport: {
    kind: "http-relay",
    target: "api-route",
    route: "/api/roblox-dispatch",
    method: "POST",
    bodyTemplate: "command-envelope",
  },
};

const httpWebhookDescriptor: EngineDescriptor = {
  engine: "http_webhook",
  // Outbound webhook: the URL is per-game (per-command), resolved at dispatch — not baked in here.
  transport: { kind: "http-relay", target: "outbound-url", method: "GET", bodyTemplate: "query-params" },
};

const keyboardDescriptor: EngineDescriptor = {
  engine: "keyboard",
  // Not a transport — keyboard commands run in-process via the keyboard dispatcher queue.
  transport: null,
};

/**
 * Roblox: liveness = whether the user's account is linked + the experience has recently
 * heartbeated. We don't have that signal here (it lives in the API + ipc-bindings push), so this
 * handler intentionally omits `probeLiveness` — absence ⇒ unknown, which the renderer treats as a
 * neutral state rather than green/red.
 */
export const robloxHandler: EngineHandler = {
  descriptor: robloxDescriptor,
};

/**
 * http_webhook: liveness = a cheap HEAD against the configured origin. The origin is per-game and
 * lives on the live config, not on the catalog row, so the standing webhook-watcher owns continuous
 * probing. A one-shot probe isn't meaningful without the origin, so this handler is a pure descriptor.
 */
export const httpWebhookHandler: EngineHandler = {
  descriptor: httpWebhookDescriptor,
};

/** Keyboard: nothing on disk, no transport, no reachability concept — a pure descriptor. */
export const keyboardHandler: EngineHandler = {
  descriptor: keyboardDescriptor,
};

/**
 * A reusable HEAD probe for any no-physical engine that DOES carry a probeable URL on its
 * engine_config (none today). Kept here so wiring a future cloud engine's liveness is a one-liner.
 */
export async function headReachable(url: string): Promise<{ reachable: boolean }> {
  try {
    const res = await getEngineHost().fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) });
    return { reachable: res.ok };
  } catch {
    return { reachable: false };
  }
}

/** Narrow helper kept for symmetry with other handlers; no-physical games never resolve a path. */
export function noPhysicalInstallPath(_game: Game): null {
  return null;
}
