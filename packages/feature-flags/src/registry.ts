import { isoDateToUtcMs } from "./iso-date";

/**
 * The feature-flag registry — the single typed contract for every flag key.
 *
 * A flag is a rollout switch for code that has already shipped: which code path is live, for whom, and
 * from which app version. It is NOT access control (that is entitlements — "who is allowed"), not a
 * user preference (settings), not dev tooling (`import.meta.env.DEV`), and not deployment config (env
 * vars). Canonical doc: docs/feature-flags.md; agent quick-ref: docs/feature-flags-quickref.md.
 *
 * Definitions live here, in code. Rollout RULES live in the `feature_flags` table and are edited on the
 * admin Flags page. Adding a flag is a new entry here — NOT a database migration. The API (which
 * evaluates) and the desktop (which reads resolved values) both import this file, so `FlagKey` and the
 * value type of every flag are checked end to end.
 *
 * Registry rules (the shape rules are unit-tested in `check.test.ts`; the rest is by review):
 *   - keys are `area.name`: lowercase, `[a-z0-9]` words joined by `.` or `-`;
 *   - APPEND variants, never reorder them, and never rename a key while it has rules — the key is the
 *     bucketing hash salt and the variant order defines the ranges a weighted split hands out, so
 *     either change reshuffles every user. A variant may be removed only once no stored rule (split
 *     or serve, in any environment) references it;
 *   - every flag has an `owner` and a `removeBy` date. `removeBy` is the owner's rough estimate of
 *     when the flag stops being needed, for developers only: nothing fails, changes or touches a flag
 *     when it passes. A flag is temporary: ramp it, reach 100%, then delete the entry and the dead branch.
 */
export type FlagDefinitionBase = {
  /** One sentence on what the flag switches. Shown on the admin Flags page. */
  description: string;
  /** Who answers for this flag. */
  owner: string;
  /** `YYYY-MM-DD` (UTC). A rough estimate of when the flag is no longer needed. Informational only. */
  removeBy: string;
};

export type BooleanFlagDefinition = FlagDefinitionBase & { kind: "boolean"; default: boolean };

export type VariantFlagDefinition = FlagDefinitionBase & {
  kind: "variant";
  /** Stable, ordered. Append only — see the registry rules above. */
  variants: readonly string[];
  default: string;
};

export type FlagDefinition = BooleanFlagDefinition | VariantFlagDefinition;

export const FLAGS = {
  "live.tiktok-upstream": {
    kind: "variant",
    variants: ["env", "euler", "hms"],
    default: "env",
    description:
      "Which upstream the API relays TikTok LIVE from for this user. `env` = the TIKTOK_LIVE_PROVIDER process default.",
    owner: "james",
    removeBy: "2026-12-31",
  },
  "live.euler-enterprise-api": {
    kind: "boolean",
    default: false,
    description:
      "API: this user's Euler live relay connection asks for Euler's Enterprise Sign API infrastructure (features.useEnterpriseApi=true). Same host and API key; only applies when the user's upstream is euler. Needs the Enterprise Server Access add-on on the Euler account. Sticky per connection, the next ticket follows a flip.",
    owner: "bob",
    removeBy: "2027-02-28",
  },
  "live.tiktok-transport": {
    kind: "variant",
    variants: ["relay", "local"],
    default: "relay",
    description: "Desktop TikTok transport: the API relay or local capture (PR #1229). Gate with minAppVersion.",
    owner: "james",
    removeBy: "2026-12-31",
  },
  "gifts.regional-catalog": {
    kind: "boolean",
    default: false,
    description:
      "Serve the country-scoped gift catalog + region setup to this user (Gift System v2). Replaces the GIFT_V2_DESKTOP/DISPATCH env toggles.",
    owner: "james",
    removeBy: "2026-12-31",
  },
  "gifts.events-reporting": {
    kind: "boolean",
    default: false,
    description:
      "Desktop gift analytics: on = one record per completed combo to /gift-events (gift_events); off = the legacy per-frame /gift post (session_events).",
    owner: "james",
    removeBy: "2027-01-31",
  },
  "gifts.catalog-cache": {
    kind: "boolean",
    default: false,
    description:
      "API: serve the regional gift catalog from the per-market in-process cache (issue #1404) and read only catalog_state->aliases for mapping projection; off = the original uncached reads.",
    owner: "james",
    removeBy: "2026-12-31",
  },
  "gifts.catalog-fold-user-reads": {
    kind: "boolean",
    default: false,
    description:
      "API: on the cached gift catalog path (needs gifts.catalog-cache), fold the users read and the five mapping-ref reads into one embedded users select, and reuse it for the banner build's language + trigger mappings (issue #1458). Off = the separate reads.",
    owner: "james",
    removeBy: "2026-12-31",
  },
  "gifts.removal-notice-on-open": {
    kind: "boolean",
    default: false,
    description:
      "Desktop: show the 'removed by TikTok' gift notice once per game page / Soundboard / Jumpscare / Webhooks view when it is opened, and leave giftCatalogChanges (the app-start modal) out of /api/me. Every rule needs minAppVersion = the first desktop release with the notice, or older desktops lose both notices.",
    owner: "bob",
    removeBy: "2027-03-31",
  },
  "lucky.widgets": {
    kind: "boolean",
    default: false,
    description:
      "Lucky Wheel + Lucky Cards: the desktop pages and dashboard cards, and the live trigger → queued play → fire lanes for every trigger type. Off = hidden and no plays.",
    owner: "bob",
    removeBy: "2027-03-31",
  },
  "mappings.random-events": {
    kind: "boolean",
    default: false,
    description:
      'Gift events with a random event pool: the "🎲 Random" slot and "Make it random" button in the gift event window, and the live pick of N events per fire. Off = the slot is hidden and a saved pool fires its first event only.',
    owner: "bob",
    removeBy: "2027-04-30",
  },
  "minecraft.local-server-v2": {
    kind: "boolean",
    default: false,
    description:
      "Desktop: the rebuilt local Minecraft server — Paper latest-stable + portable Java + ViaVersion/ViaBackwards + RCON delivery, the Quiet setup sheet / readiness / Server Control, the Play page server strip, and the legacy→v2 migration offer. Off = today's stack and legacy modals. Servers already migrated to stack v2 keep RCON regardless. Every rule needs minAppVersion = the first desktop release with the v2 stack.",
    owner: "bob",
    removeBy: "2027-02-28",
  },
  "minecraft.remote-minigames": {
    kind: "boolean",
    default: false,
    description:
      "API + desktop: Minecraft remote games (HMS-hosted minigames joined by personal address). Off refuses new addresses, joins and gifts; it is also the kill switch.",
    owner: "bob",
    removeBy: "2027-05-31",
  },
  "presence.heartbeat-fast-path": {
    kind: "boolean",
    default: false,
    description:
      "API: serve a steady-state presence heartbeat with one conditional user_presence UPDATE from a per-process memo instead of read + write + session read (issue #1288). Off = the full path.",
    owner: "james",
    removeBy: "2026-12-31",
  },
  "realtime.gateway-overlay": {
    kind: "boolean",
    default: false,
    description:
      "RFC #1289 PR-3: this owner's OBS overlay pages connect to the realtime gateway (?transport=gw, routed by Caddy) instead of the api. Evaluated per overlay owner at page render and by /api/realtime/transport; sticky per connection.",
    owner: "james",
    removeBy: "2027-01-31",
  },
  "realtime.gateway-banner": {
    kind: "boolean",
    default: false,
    description:
      "RFC #1289 PR-4: this owner's OBS banner overlay pages connect to the realtime gateway (?transport=gw, routed by Caddy) instead of the api. Evaluated per banner overlay owner at page render and by /api/realtime/transport?kind=banner; sticky per connection.",
    owner: "james",
    removeBy: "2027-01-31",
  },
  "realtime.gateway-relay": {
    kind: "boolean",
    default: false,
    description:
      "RFC #1289 PR-5: this user's desktop live relay (/ws/live) connects to the realtime gateway. Evaluated per user at the live-relay-ticket route, which mints a gw1. ticket that Caddy (staging only) routes to the gateway; sticky per connection, the next ticket follows a flip.",
    owner: "james",
    removeBy: "2027-01-31",
  },
  "db.trigger-mappings-direct": {
    kind: "boolean",
    default: false,
    description:
      "API (RFC #1566 spike, staging only): serve this user's trigger-mapping reads/writes from drizzle over the Supabase transaction pooler (DATABASE_POOLER_URL) instead of PostgREST. Evaluated per call in the UserTriggerMappingProvider selector; a process without DATABASE_POOLER_URL (production) ignores it.",
    owner: "james",
    removeBy: "2027-01-31",
  },
  "payments.pricing": {
    kind: "boolean",
    default: false,
    description:
      "Pricing is live for this user: upgrade surfaces render and checkout is allowed. Off = launch-dark (existing subscriptions stay visible). Also requires the payments rail to be configured on the server.",
    owner: "james",
    removeBy: "2027-03-31",
  },
  "desktop.quiet-launcher": {
    kind: "boolean",
    default: false,
    description:
      "Desktop shows the Quiet Launcher redesign: dark theme, top tabs, a large resizable window, the live game pinned in the top bar with live stream totals, and the redesigned pages. Builds from the one that retired the classic shell (#1982) no longer read it and are Quiet-only; kept, with its rule, so older builds that still read it keep receiving true. Delete both once no such build is in use.",
    owner: "bob",
    removeBy: "2027-03-31",
  },
} as const satisfies Record<string, FlagDefinition>;

export type FlagKey = keyof typeof FLAGS;

type FlagDefinitions = typeof FLAGS;

/** The value type a flag resolves to: `boolean` for boolean flags, the union of its variants otherwise. */
export type FlagValueOf<K extends FlagKey> = FlagDefinitions[K] extends { kind: "boolean" }
  ? boolean
  : FlagDefinitions[K] extends { variants: readonly (infer V)[] }
    ? V
    : never;

export const FLAG_KEY_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

export function isFlagKey(key: string): key is FlagKey {
  return Object.prototype.hasOwnProperty.call(FLAGS, key);
}

export function getFlagDefinition(key: string): FlagDefinition | undefined {
  return isFlagKey(key) ? FLAGS[key] : undefined;
}

export function listFlagDefinitions(): Array<{ key: FlagKey; definition: FlagDefinition }> {
  return (Object.keys(FLAGS) as FlagKey[]).map((key) => ({ key, definition: FLAGS[key] }));
}

/**
 * True once `removeBy` (a UTC calendar date) is strictly before today's UTC date. Display only: the
 * admin Flags page shows it as a badge, and nothing else reads it. A malformed `removeBy` is never
 * "expired" here.
 */
export function isFlagExpired(definition: FlagDefinition, now: Date = new Date()): boolean {
  const removeByMs = isoDateToUtcMs(definition.removeBy);
  if (removeByMs === null) return false;
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return removeByMs < todayMs;
}
