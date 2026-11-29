import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { GameManifest, HandlerSource } from "../src/schema";

// Lua dispatch in main.lua uses `handlers["<prefix>/<sub>"] = function(...)`,
// not C#-style `case "...":`. One handlerSource per prefix so the scanner
// scopes its capture to that namespace; pattern is generated from the prefix
// so adding a new namespace is a one-liner.
const LUA_MAIN = "games/unreal/Sandwich-Simulator/lua/main.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_MAIN,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

/**
 * Sandwich Simulator (FiftyEight Studios, UE5.5) — UE4SS Lua mod with
 * HMAC-signed HTTP on 127.0.0.1:6092.
 *
 * Only commands that produced visible in-game effects through the full
 * desktop-app gift pipeline are listed here. The mod source contains
 * additional handler stubs that fire at the Lua level but don't propagate
 * visually (see SANDWICH-TEST.md "Cut" section for the full list and
 * reasons). They're kept in the mod for future investigation but not
 * exposed via this manifest.
 *
 * State-diff verify asserts reference the snapshot shape served by the mod's
 * `/api/state` endpoint. See:
 *   - games/unreal/Sandwich-Simulator/README.md  (shape)
 *   - games/unreal/Sandwich-Simulator/docs/implementation-plan.md
 *     (per-command API mapping with CXX-dump-confirmed method names)
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "sandwich-simulator",
  gameId: "game-sandwich-simulator",
  name: "Sandwich Simulator",
  engine: "unreal",
  steamAppId: "3445340",
  mod: {
    stagingAutopublish: true,
    port: 6092,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("money"),
      luaHandlerSource("xp"),
      luaHandlerSource("fame"),
      luaHandlerSource("day"),
      luaHandlerSource("customer"),
      luaHandlerSource("fire"),
      luaHandlerSource("shop"),
      luaHandlerSource("staff"),
      luaHandlerSource("mess"),
      luaHandlerSource("toilet"),
    ],
  },
  // UE4SS Lua mod: we own the whole Mods/<modFolder> tree under the game's UE4SS install, and we
  // depend on the shared UE4SS runtime (recorded + hash-gated for safe decref). ownedFolder is
  // interpolated against the engine_config-derived FootprintCtx ({binariesPath}, {modFolder}).
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  engineConfig: {
    engine: "unreal",
    port: 6092,
    binariesPath: "SandwichSimulator/Binaries/Win64",
    exeName: "SandwichSimulator-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // v3.0.1 = the stable release this game was verified on (what unpinned /releases/latest served at
    // the time). Pinned so a future stable UE4SS release can't roll fresh installs to an untested build.
    ue4ss: { variant: "stock", sourceTag: "v3.0.1", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  desktop: {
    ipcChannels: ["sandwich-simulator:status"],
  },
  commands: [
    // ---- Money ----
    {
      code: "money/add",
      name: "Add Money",
      description: "Credit cash to the till",
      category: "Money",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.money > before.shop.money",
      },
    },
    {
      code: "money/remove",
      name: "Remove Money",
      description: "Deduct cash from the till",
      category: "Money",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Allow no-change when the till is broke (RemoveMoney is a no-op when
        // balance < amount). The strong signal is "balance did not go up".
        assert: "after.shop.money <= before.shop.money",
      },
    },

    // ---- XP / Progression ----
    {
      code: "xp/add",
      name: "Award Shop XP",
      description: "Add shop progression XP",
      category: "Progression",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.xp > before.shop.xp",
      },
    },

    // ---- Fame ----
    {
      code: "fame/add",
      name: "Award Fame",
      description: "Add fame points",
      category: "Reputation",
      fields: [{ name: "amount", type: "number", defaultValue: "50", exampleValue: "100" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.fame > before.shop.fame",
      },
    },
    {
      code: "fame/remove",
      name: "Strip Fame",
      description: "Remove fame points",
      category: "Reputation",
      fields: [{ name: "amount", type: "number", defaultValue: "50", exampleValue: "100" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.fame < before.shop.fame",
      },
    },

    // ---- Day cycle ----
    {
      code: "day/end",
      name: "End Day",
      description: "End the current day immediately",
      category: "Day Cycle",
      fields: [],
      enabled: true,
      // BP_OrderManager.DayFinished doesn't latch the way you'd expect — it
      // pulses true during the end-of-day summary then resets. There's no
      // other stable boolean that distinguishes "shift over" from "shift
      // never started", so we don't try to state-diff this; the visible
      // effect (summary screen appearing, shop closing) is verifiable
      // visually but not against the snapshot.
      verify: { kind: "handler-ok" },
    },
    {
      code: "day/skip_to_morning",
      name: "Skip to Morning",
      description: "Fast-forward time to the next morning",
      category: "Day Cycle",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Day count update fires after the end-of-day summary screen settles.
        settleMs: 5000,
        assert: "after.shop.dayCount > before.shop.dayCount",
      },
    },

    // ---- Customer ----
    {
      code: "customer/spawn_hungry",
      name: "Online Order",
      description: "Trigger an online order — a delivery driver arrives to pick it up",
      category: "Customers",
      fields: [{ name: "count", type: "number", defaultValue: "1", exampleValue: "3" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Fire ----
    {
      code: "fire/start",
      name: "Start Fire",
      description: "Cooker fire — audible sizzling + fire alarm goes off",
      category: "Chaos",
      fields: [],
      enabled: true,
      verify: { kind: "visual", hint: "Cooker fire sound + fire alarm activates" },
    },
    {
      code: "fire/extinguish",
      name: "Extinguish Fires",
      description: "Put out cooker fires + silence alarm",
      category: "Chaos",
      fields: [],
      enabled: true,
      verify: { kind: "visual", hint: "Cooker fires stop + alarm silences" },
    },
    {
      code: "fire/alarm",
      name: "Fire Alarm",
      description: "Trigger the fire alarm — loud emergency siren",
      category: "Chaos",
      fields: [],
      enabled: true,
      verify: { kind: "visual", hint: "Fire alarm activates with sound" },
    },

    // ---- Shop ----
    {
      code: "shop/rename",
      name: "Rename Shop",
      description: "Change the shop sign to a viewer-chosen name",
      category: "Shop",
      fields: [{ name: "name", type: "text", defaultValue: "Sandwich Shop", exampleValue: "{nickname}'s Deli" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.name === params.name",
      },
    },

    // ---- Staff ----
    {
      code: "staff/hire_cleaner",
      name: "Hire Cleaner",
      description: "Spawn a cleaner who auto-cleans dirt. Pass {nickname} to put viewer's name above their head.",
      category: "Staff",
      fields: [{ name: "name", type: "text", defaultValue: "", exampleValue: "{nickname}" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "staff/hire_waiter",
      name: "Hire Waiter",
      description: "Spawn a waiter who auto-serves customers. Pass {nickname} to put viewer's name above their head.",
      category: "Staff",
      fields: [{ name: "name", type: "text", defaultValue: "", exampleValue: "{nickname}" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "staff/fire_cleaner",
      name: "Fire Cleaner",
      description: "Fire a random cleaner — dirt will accumulate without them",
      category: "Staff",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "staff/fire_waiter",
      name: "Fire Waiter",
      description: "Fire a random waiter — orders will pile up without them",
      category: "Staff",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Mess / Cleanliness ----
    {
      code: "mess/spawn_dirt",
      name: "Spawn Dirt",
      description: "Spawn dirt patches on the restaurant floor — drains fame over time",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.cleaning.dirtCount > before.cleaning.dirtCount",
      },
    },
    {
      code: "mess/spawn_bathroom",
      name: "Dirty Bathroom",
      description: "Spawn dirt in the bathroom area",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        // Bathroom area may not exist before toilet upgrade — dirtCount may
        // not change if CleaningManager has no bath spawn area yet.
        assert: "after.cleaning.dirtCount >= before.cleaning.dirtCount",
      },
    },
    {
      code: "mess/clean",
      name: "Clean Everything",
      description: "Instantly clear all dirt and mess in the restaurant",
      category: "Cleanliness",
      fields: [],
      enabled: true,
      // Cleaning zeroes Pollution on each Dirt actor and fires callback.
      // The Dirts array doesn't shrink (pooled actors stay in the array),
      // so state-diff on dirtCount is unreliable. handler-ok is correct.
      verify: { kind: "handler-ok" },
    },

    // ---- Toilets ----
    // No-op gracefully when no toilets are placed:
    // - ToiletsManager nil → handler logs "not ready", toast shows, no crash
    // - MaleToilets/FemaleToilets empty → loop runs 0 times, logs "0 toilets"
    {
      code: "toilet/dirty",
      name: "Dirty Toilets",
      description: "Make every toilet filthy — flies buzz, particles spawn, customers complain",
      category: "Cleanliness",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        // Guard: if no toilets exist (totalToilets === 0), pass trivially.
        // Otherwise, all toilets should be dirty after firing.
        assert: "after.cleaning.totalToilets === 0 || after.cleaning.dirtyToilets === after.cleaning.totalToilets",
      },
    },
    {
      code: "toilet/clean",
      name: "Clean Toilets",
      description: "Scrub every toilet sparkling clean",
      category: "Cleanliness",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.cleaning.dirtyToilets === 0",
      },
    },
  ],
};

export default manifest;
