import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { GameManifest, HandlerSource } from "../src/schema";

// Lua dispatch in main.lua uses `handlers["<prefix>/<sub>"] = function(...)`.
// One handlerSource per prefix so the T2 scanner scopes its capture to that
// namespace. Add a namespace here as each command group lands in the mod.
// Command handlers live in wh_handlers.lua (hot-swappable); main.lua is the
// stable bridge. T2 scans the file that holds the handlers["prefix/..."] literals.
const LUA_HANDLERS = "games/unreal/Wrap-House-Simulator/lua/wh_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

/**
 * Wrap House Simulator (Steam 3533100, UE5.5) — Turkish döner/dürüm wrap-shop
 * sim. UE4SS Lua mod with HMAC-signed HTTP on 127.0.0.1:6094.
 *
 * Hooks confirmed from a live UE4SS CXX class dump (see
 * games/unreal/Wrap-House-Simulator/docs/event-design.md §2) — NOT from the
 * Sandwich analogy. Unlike Sandwich this game has no OrderManager / cleaning /
 * fire / equipment / staff systems; commands grow as each handler is verified.
 *
 * Commands are added as each handler is verified in-game. Verified + shipped (10):
 * money/add, money/remove, customer/spawn, customer/surge, customer/walkout,
 * day/end, xp/add, shop/rename, staff/hire, staff/fire. doner/overcook exists in
 * wh_handlers.lua but is deferred — the hook fires (StartCooking/AddCookedPercentage)
 * but needs a döner block on the spit to be visible (see the brief).
 *
 * staff/hire needs the streamer to open the in-game hire computer menu ONCE per
 * session (to instantiate the WBP_StaffBar widgets we harvest the NPC tag from);
 * after that it hires screen-closed. See feedback_ue4ss_gameplaytag_harvest.
 *
 * State-diff asserts reference the snapshot served by the mod's /api/state
 * (shop.money / shop.xp / shop.level / shop.day / shop.name).
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "wrap-house-simulator",
  gameId: "game-wrap-house-simulator",
  name: "Wrap House Simulator",
  engine: "unreal",
  steamAppId: "3533100",
  mod: {
    port: 6094,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("money"),
      luaHandlerSource("customer"),
      luaHandlerSource("day"),
      luaHandlerSource("xp"),
      luaHandlerSource("shop"),
      luaHandlerSource("staff"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  engineConfig: {
    engine: "unreal",
    port: 6094,
    binariesPath: "WrapHouseSimulator/Binaries/Win64",
    exeName: "WrapHouseSimulator-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // v3.0.1 = the stable release this game was verified on (what unpinned /releases/latest served at
    // the time). Pinned so a future stable UE4SS release can't roll fresh installs to an untested build.
    ue4ss: { variant: "stock", sourceTag: "v3.0.1", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  desktop: {
    ipcChannels: ["wrap-house-simulator:status"],
  },
  commands: [
    // ---- Economy ----
    // BP_WrapHouseGameState_C::AddMoney(double) + .CurrentMoney. money/remove
    // fires AddMoney with a negative delta (verified to deduct, not clamp).
    {
      code: "money/add",
      name: "Add Money",
      description: "Credit cash to the till",
      category: "Economy",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.money > before.shop.money",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Green flash + a floating number; the till balance jumps up.",
        streamerSensitive: false,
      },
    },
    {
      code: "money/remove",
      name: "Remove Money",
      description: "Deduct cash from the till",
      category: "Economy",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.shop.money < before.shop.money",
      },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The till balance drops.",
        streamerSensitive: false,
      },
    },

    // ---- Customers ----
    // BP_WrapHouseGameState_C::RequestCustomerSpawn() per count. Verified in-game:
    // customers visibly walk in (tested at count=3 and count=20). No clean
    // customer-count state field, so handler-ok rather than state-diff.
    {
      code: "customer/spawn",
      name: "Spawn Customer",
      description: "Send customer(s) into the shop to place an order",
      category: "Customers",
      fields: [{ name: "count", type: "number", defaultValue: "1", exampleValue: "3" }],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A new customer walks into the shop to order (more = a rush).",
        streamerSensitive: false,
      },
    },
    {
      code: "customer/surge",
      name: "Customer Surge",
      description: "Flood the counter with a rush of customers for a window",
      category: "Customers",
      fields: [{ name: "seconds", type: "number", defaultValue: "30", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        // Surge drops the spawn-time base to an absolute floor (~3) vs the ~35
        // baseline. A repeat fire within the 30s restore window won't *decrease*
        // it further, so accept either a decrease OR "already at the surge floor".
        assert:
          "after.shop.customerSpawnTimeBase < before.shop.customerSpawnTimeBase || after.shop.customerSpawnTimeBase <= 5",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A rush of customers floods the counter.",
        streamerSensitive: true,
      },
    },

    // ---- Day cycle ----
    {
      code: "day/end",
      name: "End the Day",
      description: "End the current day immediately — rolls over to the next",
      category: "Day Cycle",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 4000,
        assert: "after.shop.day > before.shop.day",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The shift ends early — day-end summary pops and the next day begins.",
        streamerSensitive: true,
      },
    },

    // ---- Progression ----
    {
      code: "xp/add",
      name: "Award Shop XP",
      description: "Add shop XP toward the next level",
      category: "Progression",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "500" }],
      enabled: true,
      verify: { kind: "state-diff", assert: "after.shop.xp > before.shop.xp" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Shop XP jumps toward the next level.",
        streamerSensitive: false,
      },
    },

    // ---- Shop sign ----
    {
      code: "shop/rename",
      name: "Rename Shop",
      description: "Change the shop sign to a viewer-chosen name",
      category: "Shop",
      fields: [{ name: "name", type: "text", defaultValue: "Wrap House", exampleValue: "{nickname}'s Kebab" }],
      enabled: true,
      verify: { kind: "state-diff", assert: "after.shop.name === params.name" },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "The shop sign changes to the viewer's chosen text.",
        streamerSensitive: true,
      },
    },

    // ---- Customer walkout (chaos) ----
    {
      code: "customer/walkout",
      name: "Mass Walkout",
      description: "Every customer's patience runs out — they all storm out at once",
      category: "Customers",
      fields: [],
      enabled: true,
      // "They left" has no clean state field to diff; handler-ok.
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Every customer loses patience and storms out of the shop.",
        streamerSensitive: true,
      },
    },

    // ---- Staff ----
    // Hires + spawns a working employee via the PlayerController SERVER_BuyNPC RPC,
    // free. The role's gameplay tag is harvested from the hire-UI widgets, so the
    // streamer must open the hire computer menu ONCE per session to prime it (the
    // handler logs a hint if not primed). Game caps owned staff at 3. handler-ok:
    // can't state-diff in a verify run (cache won't be primed, and it caps).
    {
      code: "staff/hire",
      name: "Hire Staff",
      description: "Hire and spawn a new employee (server, cashier, or busser). Requires the hire menu opened once.",
      category: "Staff",
      fields: [
        {
          name: "role",
          type: "select",
          defaultValue: "busser",
          exampleValue: "server",
          options: [
            { label: "Server", value: "server" },
            { label: "Cashier", value: "cashier" },
            { label: "Busser", value: "busser" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A new staff member is hired and gets to work in the shop.",
        streamerSensitive: false,
      },
    },
    {
      code: "staff/fire",
      name: "Fire Staff",
      description: "Fire an employee (server, cashier, or busser) — they walk out",
      category: "Staff",
      fields: [
        {
          name: "role",
          type: "select",
          defaultValue: "busser",
          exampleValue: "server",
          options: [
            { label: "Server", value: "server" },
            { label: "Cashier", value: "cashier" },
            { label: "Busser", value: "busser" },
          ],
        },
      ],
      enabled: true,
      // Reads the tag from OwnedNPCTags (no prime needed), fires via SERVER_FireEmployee.
      // handler-ok: a verify run owns no staff, so there's nothing to state-diff.
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A staff member is fired and walks out, leaving the shop short-handed.",
        streamerSensitive: true,
      },
    },
  ],
};

export default manifest;
