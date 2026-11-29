/**
 * @hms/domain-events — the stable fault-flow vocabulary for the gift → mapping → command dispatch seam
 * (epic #1572, slice 1).
 *
 * The desktop emits these events from ONE place (`apps/desktop/src/main/telemetry/domain-events.ts`) as the
 * live manager turns a gift into mappings into `sendModCommand` calls. The api derives its Prometheus
 * counters from the same vocabulary (`apps/api/lib/analytics/metrics-registry.ts`):
 *
 *   gift_events_total{platform}            ← gift.received
 *   gift_unresolved_total{platform,reason} ← mapping.unresolved
 *   command_dispatch_total{engine,status}  ← mod.ack / mod.error, folded into the command-execution row
 *
 * Pure types + tiny classifiers only: no transport, no I/O, no framework. Every label-bearing field is a
 * closed vocabulary so metric cardinality stays bounded (never a game id, user id or command code).
 */

import type { LivePlatform } from "@hms/api-contract";

export const DOMAIN_EVENT_KINDS = [
  "gift.received",
  "mapping.resolved",
  "mapping.unresolved",
  "command.dispatched",
  "mod.ack",
  "mod.error",
] as const;
export type DomainEventKind = (typeof DOMAIN_EVENT_KINDS)[number];

/**
 * Streaming platforms a live session can connect to — the one definition, owned by `@hms/api-contract`
 * (the api's `lib/auth/types.ts` re-exports the same constant), re-exported here so the event vocabulary
 * and the api's label enum cannot drift.
 */
export { LIVE_PLATFORMS, type LivePlatform } from "@hms/api-contract";

/**
 * Why a received gift produced no command:
 *   - no_mapping:       no mapping on this platform targets the gift (or the wildcard).
 *   - locked:           every candidate mapping is entitlement-locked.
 *   - disabled:         every candidate mapping is switched off by the streamer.
 *   - command_missing:  the mapping points at a command id that is not in the session's command set.
 *   - command_disabled: the mapping's command exists but is disabled in the catalog.
 */
export const GIFT_UNRESOLVED_REASONS = [
  "no_mapping",
  "locked",
  "disabled",
  "command_missing",
  "command_disabled",
] as const;
export type GiftUnresolvedReason = (typeof GIFT_UNRESOLVED_REASONS)[number];

/**
 * Outcome of one command dispatch as seen from the desktop:
 *   - dispatched:  the mod answered JSON and accepted (and, where the bridge supports it, dequeued) it.
 *   - failed:      the mod answered JSON but rejected it, or the dispatch threw.
 *   - non_json:    an HTTP listener answered on the mod's port, but the body was not JSON (wrong process
 *                  on the port, a crashed handler returning HTML, a proxy page).
 *   - unreachable: nothing answered — the game or its bridge is not running.
 */
export const COMMAND_DISPATCH_STATUSES = ["dispatched", "failed", "non_json", "unreachable"] as const;
export type CommandDispatchStatus = (typeof COMMAND_DISPATCH_STATUSES)[number];

/** `IpcResult` error codes the mod client uses for the two transport-level failure classes. */
export const MOD_UNREACHABLE_CODE = "MOD_UNREACHABLE";
export const MOD_NON_JSON_CODE = "MOD_NON_JSON";

/** Map a mod-client failure code onto the bounded dispatch status. Anything else is a mod-side rejection. */
export function classifyModFailure(code: string | null | undefined): Exclude<CommandDispatchStatus, "dispatched"> {
  if (code === MOD_UNREACHABLE_CODE) return "unreachable";
  if (code === MOD_NON_JSON_CODE) return "non_json";
  return "failed";
}

/** The enabled/locked flags of every mapping that targets a gift (or the wildcard) on the session platform. */
export type MappingCandidate = { enabled: boolean; locked?: boolean | null };

/**
 * Explain an empty match for a gift from the mappings that *would* have matched had they been live.
 * Precedence: no candidates → no_mapping; any locked → locked (the streamer cannot fix it by toggling);
 * otherwise disabled.
 */
export function classifyUnresolvedGift(candidates: ReadonlyArray<MappingCandidate>): GiftUnresolvedReason {
  if (candidates.length === 0) return "no_mapping";
  if (candidates.some((c) => c.locked)) return "locked";
  return "disabled";
}

type Base<K extends DomainEventKind> = {
  kind: K;
  /** Epoch milliseconds at emit time. */
  at: number;
};

export type GiftReceivedEvent = Base<"gift.received"> & {
  platform: LivePlatform;
  /** Newly observed gift units in this frame (a streak frame can carry several). */
  units: number;
};

export type MappingResolvedEvent = Base<"mapping.resolved"> & {
  platform: LivePlatform;
  /** How many mappings matched (each fires `recurrence` × units commands). */
  mappings: number;
};

export type MappingUnresolvedEvent = Base<"mapping.unresolved"> & {
  platform: LivePlatform;
  reason: GiftUnresolvedReason;
};

export type CommandDispatchedEvent = Base<"command.dispatched"> & {
  engine: string;
  commandCode: string;
};

export type ModAckEvent = Base<"mod.ack"> & {
  engine: string;
  commandCode: string;
};

export type ModErrorEvent = Base<"mod.error"> & {
  engine: string;
  commandCode: string;
  status: Exclude<CommandDispatchStatus, "dispatched">;
  /** The mod-client `IpcResult` code (MOD_UNREACHABLE, MOD_NON_JSON, MOD_HMAC_INVALID_SIG, …). */
  code: string;
  message: string;
};

export type DomainEvent =
  | GiftReceivedEvent
  | MappingResolvedEvent
  | MappingUnresolvedEvent
  | CommandDispatchedEvent
  | ModAckEvent
  | ModErrorEvent;

/**
 * The subset of events that travel desktop → api on their own row, in the same batch as the
 * command-execution rows (`POST /api/command-executions`). `mapping.resolved`, `command.dispatched`,
 * `mod.ack` and `mod.error` do not need a row: every command already produces one execution row, which
 * carries `engine` + `dispatchStatus` (see `CommandDispatchStatus`), so the api derives their counters
 * from that row instead of doubling the traffic.
 */
export type DomainEventReport =
  | { kind: "gift.received"; platform: LivePlatform }
  | { kind: "mapping.unresolved"; platform: LivePlatform; reason: GiftUnresolvedReason };

/** Narrow an emitted event to its wire row, or null when the event does not travel on its own. */
export function toDomainEventReport(event: DomainEvent): DomainEventReport | null {
  switch (event.kind) {
    case "gift.received":
      return { kind: "gift.received", platform: event.platform };
    case "mapping.unresolved":
      return { kind: "mapping.unresolved", platform: event.platform, reason: event.reason };
    default:
      return null;
  }
}
