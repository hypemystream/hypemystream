import type { GameManifest } from "../src/schema";

/**
 * Blind Box Shop Simulator (Steam 4284570, Unity 6000.3.17f1 IL2CPP) — blind box
 * store sim set in Akihabara. BepInEx 6 EmbeddedServer mod (Waterpark scaffold),
 * HMAC-signed HTTP on the Unity-family shared port 6090.
 *
 * Hooks confirmed from the BepInEx interop decomp (see
 * games/unity/Blind Box Shop Simulator/docs/event-design.md §2). Batch 1
 * (22 commands) fully verified in-game 2026-07-18: T3 22/22, T4 20/20,
 * jail-HUD countdown + stacking confirmed visually. Batch 2 (+6: money
 * jackpot/bankrupt, lights/disco, level/down, unbox/dramatic, and streamer
 * gundam_hat) hand-verified live the same day via hot-reload.
 * Batch 3 (+3 crowd: customer/stampede, customer/cheer, customer/party) from
 * the Customer.RunAway/SetCheer/SetPary hooks, also live-verified.
 * Batch 4 (+6 spectacle/parity effects: player/jailbreak, player/ragdoll,
 * camera/upside_down, camera/fisheye, customer/bobblehead, box/rain) was
 * live-verified 2026-08-10 through the local hot-reload loop. 37 commands
 * total after removing unsafe or unreliable commands;
 * see per-command comments for observed values.
 * Notable hook notes: shop/open + shop/close write StoreStatus.IsOpen
 * directly (Supermarket Simulator precedent); time/speedup + time/slowdown
 * set Time.timeScale with a Tick-driven restore to 1x; unbox/turbo is a
 * timed OpenBlindBoxAnimationHandler.OpenSpeed multiplier (1s Tick re-sweep
 * catches handlers spawned mid-effect); npc/labubu + npc/starman force the
 * daily gates and retry once; streamer/force_unbox drives
 * StreamerDesk.StartBlindBox with the manager's product-id list and needs a
 * hired desk streamer + queued products (legible failure otherwise).
 *
 * staff/hire + staff/fire run on the save-load primitives (roster append +
 * SpawnEmployee(data, isLoad) / FireEmployee(id)) — no UI prime needed.
 * EmployeeIDs are 1-based slot indices (0 crashes, >16 overflows the
 * spawn-position array); a hire needs ≥1 existing employee as the
 * appearance template (AppData can't be built from scratch).
 *
 * State-diff asserts reference the mod's /api/state snapshot (money / scene /
 * inWorld). The mod sets Application.runInBackground=true on first Tick so
 * commands land while the game is alt-tabbed.
 *
 * Note: the Steam install FOLDER is "Blind Box Store Simulator" ("Store");
 * the storefront title and this slug use "Shop".
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "blind-box-shop-simulator",
  gameId: "game-blind-box-shop-simulator",
  name: "Blind Box Shop Simulator",
  engine: "unity",
  steamAppId: "4284570",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "money/",
        // balance is a dev/diag verb (cached read), not a viewer-facing command —
        // allowlist add|remove to keep T2 orphan-free (egging-on precedent).
        pattern: 'case "(add|remove|jackpot|bankrupt)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "lights/",
        pattern: 'case "(blackout|disco)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "customer/",
        pattern: 'case "(spawn|rush|annoying-train|bobblehead|stampede|cheer|party)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "shoplifter/",
        pattern: 'case "(spawn|reform)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "weather/",
        pattern: 'case "(change)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "npc/",
        pattern: 'case "(labubu|starman)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "level/",
        pattern: 'case "(up|down)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "staff/",
        pattern: '(?:case |code == )"(hire|fire|bobblehead)"',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "player/",
        pattern: 'case "(jail|jailbreak|ragdoll)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "camera/",
        pattern: 'code (?:==|!=) "(fisheye|upside_down)"',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "shop/",
        pattern: 'case "(rename|open|close)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "time/",
        pattern: 'case "(speedup|slowdown)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "unbox/",
        pattern: 'case "(turbo|dramatic)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "streamer/",
        pattern: 'case "(force_unbox|gundam_hat)":',
      },
      {
        path: "games/unity/Blind Box Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "box/",
        pattern: 'code != "(rain)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4284570",
    ipcChannels: ["blind-box-shop-simulator:status"],
  },
  commands: [
    // ---- Economy ----
    // MoneyManager.MoneyTransition(±amount, CHECKOUT_INCOME/SUPPLY_COSTS, true)
    // via the MyBox Singleton<MoneyManager>.Instance, dispatched on the main
    // thread. Verified in-game 2026-06-12 (2000→2600→2300).
    {
      code: "money/add",
      name: "Add Money",
      description: "Credit cash to the shop's balance",
      category: "Economy",
      // exampleValue is what verify-game's T4 fires; it must dwarf concurrent gameplay
      // spending (a stock order is a few hundred) or live-session runs flake.
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "5000" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Money writes apply instantly (direct set_Money) and the mod refreshes its
        // state cache in the same dispatcher action; 2500ms covers the 1s Tick cadence.
        settleMs: 2500,
        assert: "after.money > before.money",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Cha-ching — the shop's money counter visibly jumps.",
        streamerSensitive: false,
      },
    },
    {
      code: "money/remove",
      name: "Remove Money",
      description: "Deduct cash from the shop's balance",
      category: "Economy",
      // exampleValue is what verify-game's T4 fires; it must dwarf concurrent gameplay
      // spending (a stock order is a few hundred) or live-session runs flake.
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "5000" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Money writes apply instantly (direct set_Money) and the mod refreshes its
        // state cache in the same dispatcher action; 2500ms covers the 1s Tick cadence.
        settleMs: 2500,
        assert: "after.money < before.money",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The shop's money counter drops.",
        streamerSensitive: false,
      },
    },
    // Waterpark-parity gift-tier drama pair. Bankrupt computes the delta from
    // the live balance inside the dispatcher (wipes to exactly 0) and is
    // streamerSensitive — an autosave game has no undo.
    {
      code: "money/jackpot",
      name: "Jackpot",
      description: "The register explodes with a giant cash windfall",
      category: "Economy",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.money > before.money",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "JACKPOT — the shop's balance rockets by $999,999.",
        streamerSensitive: false,
      },
    },
    {
      code: "money/bankrupt",
      name: "Bankrupt",
      description: "Wipe the shop's balance to zero",
      category: "Economy",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        // typeof guards: an unavailable balance is null in /api/state, and null <= 0 is true in JS.
        assert:
          'typeof before.money === "number" && typeof after.money === "number" && (after.money < before.money || before.money <= 0)',
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The shop goes BANKRUPT — the balance slams to zero.",
        streamerSensitive: true,
      },
    },

    // ---- Shop ----
    // StoreLightManager.TurnOn=false with a Tick-driven timed restore; the mod
    // restores on module shutdown too, so a reload can't strand the shop dark.
    {
      code: "lights/blackout",
      name: "Blackout",
      description: "Plunge the shop into darkness for a few seconds",
      category: "Shop",
      fields: [{ name: "duration", type: "number", defaultValue: "10", exampleValue: "10" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.lightsOn === false",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The shop goes pitch dark, then the lights snap back on.",
        streamerSensitive: false,
      },
    },
    // Tick-driven StoreLightManager flicker (0.25s flips); expiry and module
    // shutdown both restore lights ON.
    {
      code: "lights/disco",
      name: "Disco Mode",
      description: "The shop lights strobe like a party for a while",
      category: "Shop",
      fields: [{ name: "duration", type: "number", defaultValue: "15", exampleValue: "10" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.discoActive === true",
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The shop lights strobe on and off like a nightclub.",
        streamerSensitive: false,
      },
    },

    // ---- Customers ----
    // CustomerManager.SpawnCustomer() / BusSpawnCustomer(), counted via
    // ActiveCustomers. Spawns stack (verified 14→17, 17→25 in-game).
    {
      code: "customer/spawn",
      name: "Send Customers",
      description: "Send customer(s) to the shop door, with the viewer's name over their head",
      category: "Customers",
      fields: [
        { name: "count", type: "number", defaultValue: "1", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "BoxFan99" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.customers > before.customers",
      },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "A customer walks into the shop to browse the blind boxes.",
        streamerSensitive: false,
      },
    },
    {
      code: "customer/rush",
      name: "Bus Rush",
      description: "A bus unloads a crowd of customers at once",
      category: "Customers",
      fields: [
        { name: "count", type: "number", defaultValue: "8", exampleValue: "8" },
        { name: "buses", type: "number", defaultValue: "1", exampleValue: "6" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "BusFan99" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.customers > before.customers",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A bus pulls up and a crowd floods the shop.",
        streamerSensitive: false,
      },
    },
    {
      code: "customer/annoying-train",
      name: "Hype Bus",
      description:
        "Send a viewer-branded train of buses past the shop, dropping off the selected number of customers per bus",
      category: "Customers",
      fields: [
        { name: "buses", type: "number", defaultValue: "10", exampleValue: "10" },
        {
          name: "customers",
          label: "Customers per bus",
          type: "number",
          defaultValue: "1",
          exampleValue: "1",
          minimum: 1,
          maximum: 20,
          step: 1,
        },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "TrainConductor" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 7500,
        assert: "after.customers > before.customers",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing:
          "A viewer-branded train of buses rolls past, dropping off the selected number of customers per bus.",
        streamerSensitive: false,
      },
    },
    {
      code: "customer/bobblehead",
      name: "Bobblehead Customers",
      description: "Shrink every customer's body and give them an enormous head for a few seconds",
      category: "Customers",
      fields: [{ name: "duration", type: "number", defaultValue: "15", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 1000, assert: "after.bobbleheadActive === true" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Every shopper becomes a tiny-bodied bobblehead until the timer runs out.",
        streamerSensitive: false,
      },
    },
    // Store-wide crowd moments over ActiveCustomers (opus-report hooks):
    // Customer.RunAway(false, null) / SetCheer() / SetPary(). crowdFx is the
    // mod-side success counter (fires only when ≥1 customer was hit).
    // Verified live 2026-07-18: cheer hit 11, stampede hit 10.
    {
      code: "customer/stampede",
      name: "Stampede",
      description: "Every customer panics and bolts for the exit",
      category: "Customers",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.crowdFx > before.crowdFx",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The whole shop panics — every customer bolts for the door.",
        streamerSensitive: false,
      },
    },
    {
      code: "customer/cheer",
      name: "Crowd Cheer",
      description: "Every customer in the shop cheers in sync",
      category: "Customers",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.crowdFx > before.crowdFx",
      },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "The whole shop erupts in synchronized cheering.",
        streamerSensitive: false,
      },
    },
    {
      code: "customer/party",
      name: "Crowd Party",
      description: "Every customer in the shop starts partying",
      category: "Customers",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.crowdFx > before.crowdFx",
      },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "The whole shop breaks into a spontaneous dance party.",
        streamerSensitive: false,
      },
    },
    {
      code: "shoplifter/spawn",
      name: "Send Shoplifter",
      description: "A shoplifter sneaks in and tries to steal stock",
      category: "Customers",
      fields: [
        { name: "count", type: "number", defaultValue: "1", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "SneakyFan99" },
      ],
      enabled: true,
      // Handler forces EnableShopliftersSetting open before spawning; spawns
      // stack (verified 1→2 with one already in the shop).
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.shoplifters > before.shoplifters",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A shoplifter sneaks in — an alert pops and the streamer has to catch them.",
        streamerSensitive: false,
      },
    },
    // CustomerManager.TurnShopliftersToCustomers() — flips every active
    // shoplifter into a paying customer. Only legible with shoplifters
    // on-screen (brief §3 row 6), so it pairs with shoplifter/spawn.
    // The game's Shoplifters list does NOT shrink on reform (converted
    // lifters stay listed until they leave — verified in-game 2026-07-16),
    // so the assert diffs the mod's shopliftersReformed counter, which only
    // bumps when ≥1 shoplifter was present at invoke.
    {
      code: "shoplifter/reform",
      name: "Reform Shoplifters",
      description: "Every shoplifter in the shop turns into a paying customer",
      category: "Customers",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.shopliftersReformed > before.shopliftersReformed",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Every shoplifter suddenly reforms and becomes a paying customer.",
        streamerSensitive: false,
      },
    },

    {
      code: "box/rain",
      name: "Blind Box Rain",
      description: "Rain bright spinning blind boxes around the streamer",
      category: "Mess",
      fields: [{ name: "amount", type: "number", defaultValue: "20", exampleValue: "8" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.boxRainSpawns > before.boxRainSpawns && after.boxRainActive > 0",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Bright mystery boxes tumble from the sky and bounce around the streamer.",
        streamerSensitive: false,
      },
    },
    // ---- World ----
    // DayCycleManager.ChangeWeather(WeatherType) with a target from a different
    // visual group: clear/grey -> LightRain/HeavyRain/Storm, wet -> Sunny. The
    // random ChangeWeather() roll is Sunny-weighted and mostly flipped Sunny <->
    // HighTemperature, which look identical (bench 2026-11-12); it stays as fallback.
    {
      code: "weather/change",
      name: "Change Weather",
      description: "Roll the weather over Akihabara to something new",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.weather !== before.weather",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The sky visibly shifts — clear skies turn to rain or a storm, rain clears to sun.",
        streamerSensitive: false,
      },
    },

    // ---- Special NPCs ----
    // CustomerGenerator.SpawnSpecialCustomerLBB() / SpawnSpecialNPCStarman().
    // Daily gates (CustomerManager.TodayCheckLBBSpawn, DayCycleManager.
    // StarmanEffectDay) are force-cleared and the spawn retried once if the
    // first call returns null. No LBB/Starman list exists to count, so the
    // assert diffs the mod's own specialNpcSpawns success counter.
    {
      code: "npc/labubu",
      name: "Mega Thief",
      description: "Send a giant thief to raid the shop; unlock the baseball bat to drive it away",
      category: "NPCs",
      fields: [{ name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "LootGoblin99" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.specialNpcSpawns > before.specialNpcSpawns",
      },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "A giant thief raids the shop until the streamer drives it away with the unlocked baseball bat.",
        streamerSensitive: false,
      },
    },
    {
      code: "npc/starman",
      name: "Starman Gift",
      description: "A starman descends and gifts the shop a blind box",
      category: "NPCs",
      fields: [{ name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "StarFan99" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.specialNpcSpawns > before.specialNpcSpawns",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A starman descends from the sky and gifts the shop a blind box.",
        streamerSensitive: false,
      },
    },

    // ---- Staff ----
    // Save-load primitives: roster append + SpawnEmployee(data, isLoad:true);
    // FireEmployee(id). Free hires, viewer-named, EmployeeType enum per role.
    {
      code: "staff/hire",
      name: "Hire Staff",
      description: "Hire a staff member for free, named after the viewer",
      category: "Staff",
      fields: [
        {
          name: "role",
          type: "select",
          defaultValue: "cashier",
          exampleValue: "cashier",
          options: [
            { label: "Cashier", value: "cashier" },
            { label: "Restocker", value: "restocker" },
            { label: "Security Guard", value: "guard" },
            { label: "Assistant", value: "assistant" },
            { label: "Display Restocker", value: "display" },
          ],
        },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "BoxFan99" },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A new staff member with the viewer's name walks in and gets to work.",
        streamerSensitive: false,
      },
    },
    {
      code: "staff/bobblehead",
      name: "Staff Bobbleheads",
      description: "Turn every staff member into a bobblehead branded with the viewer's name",
      category: "Staff",
      fields: [
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "LuckyDuck" },
        { name: "duration", type: "number", defaultValue: "15", exampleValue: "8" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert:
          "after.staffBobbleheadActivations > before.staffBobbleheadActivations && after.staffBobbleheadActive === true",
      },
      design: {
        intent: "social",
        intensity: "medium",
        viewerFacing: "Every staff member becomes a bobblehead with the viewer's name floating overhead.",
        streamerSensitive: false,
      },
    },
    {
      code: "staff/fire",
      name: "Fire Staff",
      description: "Fire the newest staff member (optionally of a specific role)",
      category: "Staff",
      fields: [
        {
          // Generic hires carry EmployeeType.None until assigned to a workstation,
          // so role-filtered fire can't see them — "Any" / "Unassigned" cover that.
          name: "role",
          type: "select",
          defaultValue: "any",
          exampleValue: "any",
          options: [
            { label: "Any (newest)", value: "any" },
            { label: "Unassigned", value: "unassigned" },
            { label: "Cashier", value: "cashier" },
            { label: "Restocker", value: "restocker" },
            { label: "Security Guard", value: "guard" },
            { label: "Assistant", value: "assistant" },
            { label: "Display Restocker", value: "display" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A staff member is fired on the spot and walks out.",
        streamerSensitive: true,
      },
    },

    // CustomizationManager.ChangeShopName(name, isFinalChoice: true). The game
    // uppercases the sign, so the assert compares uppercased.
    {
      code: "shop/rename",
      name: "Rename Shop",
      description: "Change the shop sign to a viewer-chosen name",
      category: "Shop",
      fields: [{ name: "name", type: "text", defaultValue: "Blind Box Shop", exampleValue: "{nickname} Mart" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.shopName === String(params.name).toUpperCase()",
      },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "The shop sign changes to the viewer's chosen name.",
        streamerSensitive: true,
      },
    },

    // StoreStatus.IsOpen set directly (Supermarket Simulator precedent). The asserts pair
    // the resulting state with shopStatusWrites (a counter the handler bumps on every real
    // write): the absolute state survives T3's settle-free open+close probes, while the
    // write-delta proves THIS fire's handler actually ran — without it, "after.isOpen ===
    // true" passes green even when the store was already open and the write silently no-op'd.
    // Overwriting open<->close is intentional (community tension = better viewing), so the
    // handler stays permissive; only the verification is tightened.
    {
      code: "shop/open",
      name: "Open Store",
      description: "Flip the shop's OPEN sign on so customers can come in",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.isOpen === true && after.shopStatusWrites > before.shopStatusWrites",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The shop's OPEN sign lights up and customers start coming in.",
        streamerSensitive: false,
      },
    },
    {
      code: "shop/close",
      name: "Close Store",
      description: "Flip the shop to CLOSED — customers stop coming until it reopens",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.isOpen === false && after.shopStatusWrites > before.shopStatusWrites",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The CLOSED sign drops mid-shift and customers file out.",
        streamerSensitive: true,
      },
    },

    // ---- Player ----
    // Floating jail pen outside/above the shop (door + 15u); Tick releases and
    // returns the player to where they were grabbed. Reload-safe.
    {
      code: "player/jail",
      name: "Jail the Streamer",
      description: "Lock the streamer in a floating jail above the shop for a few seconds",
      category: "Player",
      fields: [{ name: "duration", type: "number", defaultValue: "15", exampleValue: "5" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.jailed === true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer is yoinked into a floating jail cell above the shop until the timer runs out.",
        streamerSensitive: true,
      },
    },

    {
      code: "player/jailbreak",
      name: "Jailbreak",
      description: "Free the streamer from an active jail sentence immediately",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 1000, assert: "before.jailed === true && after.jailed === false" },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The floating cell vanishes and the streamer snaps back to the shop entrance.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/ragdoll",
      name: "Ragdoll the Streamer",
      description: "Knock the streamer sideways and disable controls for a few seconds",
      category: "Player",
      fields: [{ name: "duration", type: "number", defaultValue: "4", exampleValue: "5" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert:
          "after.playerRagdollActive === true && after.playerRagdollActivations > before.playerRagdollActivations",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer's view drops and rolls sideways as their controls briefly lock.",
        streamerSensitive: true,
      },
    },
    {
      code: "camera/upside_down",
      name: "Upside Down",
      description: "Flip the streamer's entire view upside down for a few seconds",
      category: "Player",
      fields: [{ name: "duration", type: "number", defaultValue: "15", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 1000, assert: "after.upsideDownActive === true" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The whole shop flips upside down until the timer expires.",
        streamerSensitive: true,
      },
    },
    {
      code: "camera/fisheye",
      name: "Fisheye Lens",
      description: "Stretch the streamer's view into an ultra-wide fisheye lens",
      category: "Player",
      fields: [{ name: "duration", type: "number", defaultValue: "15", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 1000, assert: "after.fisheyeActive === true" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The shop stretches into a warped ultra-wide lens until the timer expires.",
        streamerSensitive: true,
      },
    },
    // ---- Progression ----
    // StoreLevelManager.AddPoint tops up past NextLevelRequirement per level
    // (threshold is exclusive — verified in-game). Stops early at MaxLevel.
    {
      code: "level/up",
      name: "Level Up Store",
      description: "Instantly level the store up",
      category: "Progression",
      fields: [{ name: "levels", type: "number", defaultValue: "1", exampleValue: "1" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        // At the level cap the command correctly no-ops (isMaxLevel), and near it
        // the game recomputes/clamps levels — points movement still proves the fire.
        assert: "after.level > before.level || after.isMaxLevel === true || after.levelPoints !== before.levelPoints",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Level-up fanfare — the store jumps to the next level.",
        streamerSensitive: false,
      },
    },
    // StoreLevelManager.RemovePoint(min(current, requested)); 0 = drain all
    // current points. Verified in-game 2026-07-18: draining to underflow
    // DEMOTES the store a level and the points bar recomputes to the lower
    // level's progress (22→21, points 1→660) — so the assert accepts either
    // a points drop or a level drop.
    {
      code: "level/down",
      name: "Drain Store XP",
      description: "The store's XP bar plunges — drain enough and the store demotes a level",
      category: "Progression",
      fields: [{ name: "points", type: "number", defaultValue: "0", exampleValue: "25" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.levelPoints < before.levelPoints || after.level < before.level || before.levelPoints === 0",
      },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The store's XP bar suddenly plunges.",
        streamerSensitive: false,
      },
    },

    // ---- Time ----
    // UnityEngine Time.timeScale with a Tick-driven restore to 1x. The restore
    // deadline is on unscaledTime, so it expires on wall-clock no matter the active
    // scale. Asserts use an absolute band (not a delta) because T3 fires both time
    // commands with no settle — the before scale may already be off 1x — and the
    // exampleValue duration (10s) outlasts settleMs so the effect is still live at T4.
    {
      code: "time/speedup",
      name: "Speed Up Time",
      description: "Run the whole shop at double speed for a few seconds",
      category: "Time",
      fields: [{ name: "duration", type: "number", defaultValue: "30", exampleValue: "10" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.timeScale >= 1.5",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Everything in the shop suddenly runs at fast-forward.",
        streamerSensitive: false,
      },
    },
    {
      code: "time/slowdown",
      name: "Slow Down Time",
      description: "Drop the whole shop into slow motion for a few seconds",
      category: "Time",
      fields: [{ name: "duration", type: "number", defaultValue: "30", exampleValue: "10" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.timeScale <= 0.5",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole shop eases into dramatic slow motion.",
        streamerSensitive: false,
      },
    },
    // StreamerDeskManager.StreamerDeskBlindBox() → List<int> of product IDs,
    // then StreamerDesk.StartBlindBox(list) on a desk with a hired streamer
    // drives the full grab/tear/reveal animation (spike resolved via ilspycmd,
    // see the brief §5). Needs a desk + hired streamer + ordered products; the
    // handler logs each missing precondition instead of failing silently.
    {
      code: "streamer/force_unbox",
      name: "Force Streamer Unbox",
      description: "The in-game streamer rips open a blind box live at their desk",
      category: "Unboxing",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.forceUnboxStarts > before.forceUnboxStarts",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The in-game streamer rips open a blind box live at their desk.",
        streamerSensitive: false,
      },
    },
    {
      code: "unbox/turbo",
      name: "Turbo Unbox",
      description: "Every blind box opens at comedic turbo speed for a while",
      category: "Unboxing",
      fields: [
        { name: "duration", type: "number", defaultValue: "30", exampleValue: "15" },
        { name: "multiplier", type: "number", defaultValue: "5", exampleValue: "5" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.unboxTurboActive === true && after.unboxSpeedMult > 1",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "Every unboxing runs at comedic turbo speed for a while.",
        streamerSensitive: false,
      },
    },
    // Same OpenSpeed machinery below 1x — agonizing slow-motion reveals.
    {
      code: "unbox/dramatic",
      name: "Dramatic Unbox",
      description: "Every blind box opens in agonizing slow motion for a while",
      category: "Unboxing",
      fields: [
        { name: "duration", type: "number", defaultValue: "30", exampleValue: "15" },
        { name: "multiplier", type: "number", defaultValue: "0.3", exampleValue: "0.3" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.unboxTurboActive === true && after.unboxSpeedMult < 1",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "Every unboxing crawls in dramatic slow motion.",
        streamerSensitive: false,
      },
    },
    // Streamer.SetGundamHat(bool), timed removal. Pure comedy cosmetic.
    {
      code: "streamer/gundam_hat",
      name: "Gundam Hat",
      description: "Slap a gundam hat on the desk streamer for a while",
      category: "Unboxing",
      fields: [{ name: "duration", type: "number", defaultValue: "60", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.gundamHatActive === true",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The desk streamer suddenly sports a gundam hat.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
