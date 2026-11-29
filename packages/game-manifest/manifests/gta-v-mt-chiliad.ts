import type { Field, GameManifest, HandlerSource } from "../src/schema";
import { chaosModCatalogCommands, chaosModEntityNicknameCodes } from "./shared/chaosmod-effects";

// Every dispatchable code lives as a string literal in the kCommands table of the
// dispatcher; one handlerSource per namespace lets verify T2 diff manifest codes
// against that table.
const DISPATCHER = "games/gta/Mt-Chiliad/gamemodes/Commands/CommandDispatcher.cpp";
const dispatcherSource = (prefix: string): HandlerSource => ({
  path: DISPATCHER,
  prefix: `${prefix}/`,
  pattern: `\\{"${prefix}/([a-z0-9_]+)"`,
});

// The Suggested Chaos effects that stack/persist take a duration the viewer's
// gift sets, matching the Chaos Mode SKU's select (10–60s). ChaosMod applies
// the effect's own default when absent; here the default is the balanced value
// per effect.
const durationField = (defaultMs: string): Field => ({
  name: "duration_ms",
  type: "select",
  defaultValue: defaultMs,
  options: [
    { label: "10 Seconds", value: "10000" },
    { label: "15 Seconds", value: "15000" },
    { label: "20 Seconds", value: "20000" },
    { label: "30 Seconds", value: "30000" },
    { label: "40 Seconds", value: "40000" },
    { label: "50 Seconds", value: "50000" },
    { label: "60 Seconds", value: "60000" },
  ],
});

/**
 * GTA V: Mt Chiliad — king-of-the-hill race mod (ScriptHookV ASI, C++).
 * Replaces the retired `gta-v-king-of-the-hill` stub wholesale: new gameId, new
 * namespaced command codes, and a real in-house mod at games/gta/Mt-Chiliad/.
 *
 * The streamer races from the foot of Mount Chiliad to the summit (GPS route,
 * countdown finish, win counter); viewer gifts disrupt the climb — vehicles
 * tumbling down the mountainside, armed peds, explosions, weather, or a
 * teleport back to the bottom. Sibling SKU to `gta-v-chaos-mode`
 * (HypeMyStreamGTA.asi on 9878): each GTA SKU has a unique port + .asi so both
 * can be installed in one GTA root and the desktop attributes connections by
 * port. hmacRequired is true: the mod verifies the desktop's signed
 * {actionId, ts, params, sig} envelopes against the /init session token
 * (src/HmacSession.cpp). Ship builds are signed-only from boot; unsigned bodies
 * are accepted only in dev builds (before /init) for the manifest-first loop.
 *
 * The four race/*_win|health commands take an optional integer `amount` (the
 * mod defaults 1 for wins, 100 for health when absent). Native spawn commands
 * additionally carry the resolved `name` presentation parameter through the
 * host queue, which snapshots entity pools immediately before invoking the
 * existing (code, int) game-mode ABI.
 *
 * Categories are tiers, not namespaces: "Suggested" is the game-wide
 * shortlist streamers should map first (the race loop, both explosions,
 * five stars, heal, fling, replace vehicle - team-picked in issue #828),
 * cutting across the command namespaces. The remaining commands keep their
 * functional groups (Spawns / World / Player), and "Chaos Catalog" holds
 * ChaosMod effect: a few curated inline entries plus the generated rest
 * from manifests/shared/chaosmod-effects.ts. Chaos effect-id codes are
 * prefix-less - the host's HTTP layer forwards any allowlist miss that is
 * shaped like an effect id straight to the ChaosMod bridge, so they never
 * reach the game mode. Each timed effect takes a `duration_ms` select
 * (fling is one-shot).
 */
// Chaos effect ids declared INLINE in the commands array (with curated copy +
// tuned durations): player_fling_player and misc_replacevehicle sit in the
// game-wide "Suggested" tier, the rest in "Chaos Catalog". All are excluded
// from the appended generated catalog so each effect appears exactly once in
// the game.
const inlineChaosEffectIds = [
  "player_movementx05",
  "player_nosprint",
  "lowgravity",
  "invertgravity",
  "vehs_slippery",
  "world_blackout",
  "screen_fog",
  "player_fling_player",
  "meteorrain",
  "screen_mirrored",
  "misc_replacevehicle",
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "gta-v-mt-chiliad",
  gameId: "game-gta-v-mt-chiliad",
  name: "GTA V Legacy: Mt Chiliad",
  engine: "gta",
  mod: {
    stagingAutopublish: true,
    port: 9879,
    pathPrefix: "",
    hmacRequired: true,
    handlerSources: [
      dispatcherSource("race"),
      dispatcherSource("spawn"),
      dispatcherSource("world"),
      dispatcherSource("player"),
    ],
    sourceDir: "games/gta/Mt-Chiliad",
    buildInputs: ["games/gta/shared", "games/gta/Chaos-Mode/src", "games/gta/Chaos-Mode/signatures"],
  },
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
    sharedRuntime: "scripthookv",
  },
  engineConfig: {
    engine: "gta",
    steamAppIds: { legacy: "271590", enhanced: "3240220" },
    port: 9879,
    modPlugin: "HypeMyStreamChiliad.asi",
    // The chaos/* commands (category "Chaos") fire pinned stock ChaosMod V effects via the embedded
    // bridge (games/gta/Mt-Chiliad/src/ChaosBridge.cpp). Byte-identical pin to gta-v-chaos-mode: the
    // desktop auto-installs this release (hash-gated + refcounted; a streamer's own install is
    // respected), and the bridge sig-scans ChaosMod against games/gta/Chaos-Mode/signatures/active.json
    // (version_tag 2.2.1, chaosmod_sha256 b262b6b4…). Both SKUs MUST pin the same build — bump tag +
    // signatures together via tools/update-signatures.
    runtimes: {
      chaosModV: {
        sourceRepo: "gta-chaos-mod/ChaosModV",
        tag: "2.2.1",
        asset: "chaosmod.zip",
        sha256: "b262b6b4b40845afc02a1b0ea2760d7985ea4645bd925965138e4afef6b3bb04",
      },
    },
    antiCheat: {
      type: "launch-flag",
      flag: "-nobattleye",
      steamAppId: "271590",
      label: "BattlEye",
    },
    // Epic ships the same GTA V Legacy Win64 build as Steam — detection and epic-launcher-uri
    // launch already exist engine-side. BattlEye on Epic is a user-set opt-out (`-nobattleye` in
    // the Epic launcher's per-game launch options; the safety notice documents the exact clicks),
    // so this SKU has no anti-cheat obstacle for modding — `antiCheat: null` is deliberately the
    // ONLY wire shape here: shipped clients' bundled schemas reject anything else and would fail
    // the whole engine_config (see storeOverlaySchema's wire-format freeze note). The per-launch
    // BattlEye confirmation is renderer policy for the gta-v profile, not catalog data.
    stores: {
      epic: { antiCheat: null, launch: "epic-launcher-uri" },
    },
    ipcDirs: [],
  },
  commands: [
    // ---- Race controls (all in the "Suggested" tier - they ARE the game) ----
    {
      code: "race/start",
      name: "Start Game Mode",
      description: "Starts a race to the Mount Chiliad summit: GPS route, distance HUD, and a finish-line flag.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "A route to the Mount Chiliad summit appears and the climb-timer HUD kicks in.",
        streamerSensitive: true,
      },
    },
    {
      code: "race/end",
      name: "Stop Game Mode",
      description: "Ends the current race immediately without awarding a win.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The race HUD and summit route vanish — the current climb is called off.",
        streamerSensitive: true,
      },
    },
    {
      code: "race/add_win",
      name: "Add Win",
      description: "Adds wins to the streamer's counter (only while a race is running). Default 1.",
      category: "Suggested",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "3" }],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "The win counter ticks up with a +N celebration popup.",
        streamerSensitive: false,
      },
    },
    {
      code: "race/remove_win",
      name: "Remove Win",
      description: "Removes wins from the streamer's counter (only while a race is running). Default 1.",
      category: "Suggested",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "3" }],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The win counter drops with a -N popup.",
        streamerSensitive: false,
      },
    },
    {
      code: "race/add_time",
      name: "Add Time",
      description:
        "Adds seconds to the streamer's climb timer (only while a race is running and the round timer is enabled).",
      category: "Suggested",
      fields: [
        {
          name: "amount",
          type: "number",
          defaultValue: "30",
          exampleValue: "60",
          minimum: 1,
          maximum: 999999,
          step: 1,
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A green +Ns popup as the climb timer gains time.",
        streamerSensitive: false,
      },
    },
    {
      code: "race/remove_time",
      name: "Remove Time",
      description:
        "Removes seconds from the streamer's climb timer; hitting zero costs a win and sends them back to the start.",
      category: "Suggested",
      fields: [
        {
          name: "amount",
          type: "number",
          defaultValue: "30",
          exampleValue: "60",
          minimum: 1,
          maximum: 999999,
          step: 1,
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A red -Ns popup as the climb timer loses time; hitting zero costs a win.",
        streamerSensitive: false,
      },
    },
    {
      code: "race/add_health",
      name: "Add Max Health",
      description: "Raises the streamer's maximum health pool. Default 100.",
      category: "Suggested",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A green +N popup as the streamer's health pool grows.",
        streamerSensitive: false,
      },
    },
    {
      code: "race/remove_health",
      name: "Remove Max Health",
      description: "Lowers the streamer's maximum health pool. Default 100.",
      category: "Suggested",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A red -N popup as the streamer's health pool shrinks.",
        streamerSensitive: false,
      },
    },

    // ---- Spawns ----
    {
      code: "spawn/vehicle_taxi",
      name: "Drop a Taxi",
      description: "Drops a taxi near the streamer that tumbles down the mountainside.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A taxi drops in beside the streamer and tumbles down the slope.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/vehicle_bus",
      name: "Drop a Bus",
      description: "Drops a bus near the streamer — a big rolling obstacle on the climb.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A full-size bus crashes onto the mountainside next to the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/vehicle_firetruck",
      name: "Drop a Firetruck",
      description: "Drops a firetruck near the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A firetruck slams onto the slope beside the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/vehicle_tank",
      name: "Drop a Tank",
      description: "Drops a Rhino tank near the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A Rhino tank lands on the mountainside — an unmissable steel obstacle.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/vehicle_plane",
      name: "Drop a Jet",
      description: "Drops a Lazer fighter jet near the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A fighter jet crashes onto the climb route.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/vehicle_random",
      name: "Drop a Mystery Vehicle",
      description: "Drops a random vehicle from the surprise pool (supercars to bulldozers).",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A mystery vehicle drops in — could be a supercar, could be a bulldozer.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/ped_cop",
      name: "Send a Cop",
      description: "Spawns an armed police officer (carbine rifle) who attacks the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "An armed cop appears on the slope and opens fire on the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/ped_gang",
      name: "Send a Gangster",
      description: "Spawns a hostile gang member (pistol) who attacks the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A gangster rolls up and starts shooting at the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/ped_swat",
      name: "Send SWAT",
      description: "Spawns a SWAT operator (carbine rifle) who attacks the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A SWAT operator drops in with a carbine and hunts the streamer.",
        streamerSensitive: true,
      },
    },
    {
      code: "spawn/ped_animal",
      name: "Release the Lion",
      description: "Spawns the infamous Mount Chiliad mountain lion, hostile to the streamer.",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A mountain lion sprints at the streamer — the classic Chiliad jump-scare.",
        streamerSensitive: true,
      },
    },

    // ---- World ----
    {
      code: "world/explosion_small",
      name: "Small Explosion",
      description: "Sets off a small grenade blast near the streamer.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A grenade-sized blast pops off right next to the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/explosion_large",
      name: "Big Explosion",
      description: "Sets off a large blast near the streamer.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A huge fireball erupts beside the streamer, ragdolling anything close.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/explosion_rocket",
      name: "Rocket Blast",
      description: "Sets off a rocket explosion near the streamer.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A rocket detonates on the slope in a sharp fireball.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/airstrike",
      name: "Airstrike",
      description: "Rains five plane-rocket blasts around the streamer.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Five rocket strikes hammer the mountainside around the streamer.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/weather_rain",
      name: "Rain",
      description: "Switches the weather to rain (overrides the mode's weather lock for a while).",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "Rain sweeps over the mountain and visibility drops.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/weather_thunder",
      name: "Thunderstorm",
      description: "Switches the weather to a thunderstorm.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A thunderstorm rolls in — lightning over the summit.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/weather_fog",
      name: "Fog",
      description: "Switches the weather to thick fog.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Fog swallows the mountain — the summit disappears from view.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/weather_clear",
      name: "Clear Skies",
      description: "Clears the weather to extra sunny.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The clouds part and the whole route to the summit is visible again.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/time_day",
      name: "Daytime",
      description: "Snaps the clock to midday.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The world snaps to bright midday.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/time_night",
      name: "Nighttime",
      description: "Snaps the clock to 2 AM darkness.",
      category: "World",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The world plunges into 2 AM darkness mid-climb.",
        streamerSensitive: false,
      },
    },

    // ---- Player ----
    {
      code: "player/ragdoll",
      name: "Ragdoll",
      description: "Knocks the streamer into a ragdoll for 3 seconds.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's legs give out and they tumble down the slope for 3 seconds.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/drunk",
      name: "Drunk",
      description: "Applies a heavy drunk stagger to the streamer's movement for 30 seconds.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer staggers and weaves drunkenly for 30 seconds.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/wanted_max",
      name: "Five Stars",
      description: "Sets a full five-star wanted level on the streamer.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Five stars light up — police and military descend on the mountain.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/heal",
      name: "Heal",
      description: "Heals the streamer to their full (mode-configured) health.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer's health bar refills to full.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/strip_weapons",
      name: "Strip Weapons",
      description: "Removes all of the streamer's weapons.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every weapon vanishes from the streamer's hands.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/teleport_bottom",
      name: "Back to the Bottom",
      description: "Teleports the streamer back to the race's start point at the foot of the climb.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer is yanked off the slope and dropped back at the bottom.",
        streamerSensitive: true,
      },
    },

    // ---- Arena ----
    // ---- Curated chaos picks (raw effect ids passed through the embedded
    // bridge), with hand-tuned copy + default durations. Fling carries the
    // game-wide "Suggested" tier; the rest live in "Chaos Catalog" alongside
    // the generated entries. Excluded from the appended catalog below via
    // inlineChaosEffectIds so each effect appears exactly once. ----
    {
      code: "player_movementx05",
      name: "0.5x Movement Speed",
      description: "Halves the streamer's movement speed for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("30000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer suddenly moves at half speed mid-climb.",
        streamerSensitive: false,
      },
    },
    {
      code: "player_nosprint",
      name: "No Sprint & No Jump",
      description: "Disables sprinting and jumping for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("30000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Sprint and jump stop working — the climb slows to a crawl.",
        streamerSensitive: false,
      },
    },
    {
      code: "lowgravity",
      name: "Low Gravity",
      description: "Drops world gravity for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("15000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Gravity drops — floaty moon-jumps all over the mountainside.",
        streamerSensitive: false,
      },
    },
    {
      code: "invertgravity",
      name: "Invert Gravity",
      description: "Flips gravity upward for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("10000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Gravity flips — the streamer and everything loose falls into the sky.",
        streamerSensitive: true,
      },
    },
    {
      code: "vehs_slippery",
      name: "Slippery Vehicles",
      description: "Makes every vehicle handle like it's on ice for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("30000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every vehicle handles like it's on ice.",
        streamerSensitive: false,
      },
    },
    {
      code: "world_blackout",
      name: "Blackout",
      description: "Cuts all world lighting for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("30000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every light in the world cuts out — a pitch-black climb.",
        streamerSensitive: false,
      },
    },
    {
      code: "screen_fog",
      name: "Extreme Fog",
      description: "Blankets the screen in dense fog for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("30000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A wall of fog erases the route ahead.",
        streamerSensitive: true,
      },
    },
    {
      code: "player_fling_player",
      name: "Fling Player",
      description: "Catapults the streamer across the map (one-shot, via ChaosMod V).",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The streamer is catapulted across the map without warning.",
        streamerSensitive: true,
      },
    },
    {
      code: "meteorrain",
      name: "Meteor Shower",
      description: "Rains flaming meteors around the streamer for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("30000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Flaming meteors rain down around the streamer.",
        streamerSensitive: true,
      },
    },
    {
      code: "screen_mirrored",
      name: "Mirrored Screen",
      description: "Flips the whole screen into a mirror image for the duration (via ChaosMod V).",
      category: "Chaos Catalog",
      fields: [durationField("15000")],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The whole screen flips into a mirror image.",
        streamerSensitive: true,
      },
    },
    {
      // The viewer-name pairing contract (name field) is added by the
      // post-pass below via chaosModEntityNicknameCodes - same as the
      // generated catalog entry this inline row replaces. Name/description
      // reuse the generated copy so every locale already covers them.
      code: "misc_replacevehicle",
      name: "Replace Current Vehicle",
      description: "Replace the current vehicle and show the sender's name above the new ride",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer's ride is suddenly swapped for a random vehicle with the sender's name above it.",
        streamerSensitive: false,
      },
    },
    {
      // Round reset: stop + start in one event. Lives at the bottom of the
      // Suggested tier so the race loop reads start -> stop -> restart.
      code: "race/restart",
      name: "Restart Round",
      description: "Ends the current round and immediately starts a fresh game mode.",
      category: "Suggested",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The current round ends on the spot and a fresh game mode starts right away.",
        streamerSensitive: true,
      },
    },
    // The rest of the stock ChaosMod effect catalog as a secondary tier below
    // the SKU's own commands (the curated picks above are excluded so no code
    // appears twice). Same raw effect-id passthrough, one flat category.
    ...chaosModCatalogCommands("Chaos Catalog", inlineChaosEffectIds),
  ],
};

// Native Mt. Chiliad spawns and shared ChaosMod entity-producing effects use
// the same resolved viewer-name presentation contract. The post-pass also
// covers curated inline Chaos effects (for example meteorrain) that are not
// returned by chaosModCatalogCommands().
for (const command of manifest.commands) {
  const supportsEntityName = command.code.startsWith("spawn/") || chaosModEntityNicknameCodes.has(command.code);
  if (!supportsEntityName || command.fields.some((field) => field.name === "name")) continue;
  command.fields.push({
    name: "name",
    type: "text",
    defaultValue: "{nickname}",
    exampleValue: "Viewer123",
  });
}

export default manifest;
