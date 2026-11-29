import type { GameManifest } from "../src/schema";

// Supermarket Chaos — cozy store-organizing sim (Unity 2022.3 Mono, BepInEx 5).
// Mod source: games/unity/Supermarket Chaos/ (embedded HMAC-capable server, port 6090).
// Design brief with hook evidence + ranked backlog: games/unity/Supermarket Chaos/docs/event-design.md
//
// hmacRequired is true because the mod's /api/command has NO unsigned fallback — that's
// the new-server-infrastructure template's security model. The verify harness proved
// unsigned envelopes are refused, so hmacRequired:false cannot work with this mod.
// The desktop signs transparently; streamers see no difference.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "supermarket-chaos",
  gameId: "43949ae1-1593-4664-a041-0b60fd317ea6",
  name: "Supermarket Chaos",
  engine: "unity",
  steamAppId: "4800590",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Supermarket Chaos/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "effect/",
        pattern: 'RegisterRoute\\("POST", "/api/effect/([a-z-]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    // Steam install dir is "ChaosMarket"; the exe is "Supermarket Chaos.exe".
    detector: "steam:4800590",
    ipcChannels: [],
  },
  commands: [
    // ── Stock (instant) ──────────────────────────────────────────────────
    {
      code: "effect/floor-sweep",
      name: "Magic Cleanup",
      description: "Scattered products float up off the floor onto their correct shelves, paying the normal gold.",
      category: "Stock",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "5" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.placedObjectCount > before.placedObjectCount || before.props.floor === 0",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Products float up off the floor and settle onto their correct shelves.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/shelf-quake",
      name: "Shelf Quake",
      description: "Knocks products off random shelves and scatters them across the store's floor.",
      category: "Stock",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "10" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.placedObjectCount < before.placedObjectCount || before.placedObjectCount === 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Products leap off the shelves and scatter across the floor — the robot strikes again.",
        streamerSensitive: false,
      },
    },
    // ── Game Resets (the reset trio, fired in this order by verify-game) ──
    // effect/robot-rampage keeps its code (existing streamer mappings point at it); only the
    // display name joined the trio's naming.
    {
      code: "effect/robot-rampage",
      name: "Reset Game",
      description:
        "Permanently wipes the current save, resets all currencies and progression, and scatters every product across the floor as a fresh game.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason: "Destructive full-save reset; runtime verification requires an explicitly disposable save.",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing:
          "GPT-9000 returns: the entire store is reset, every product is scattered, and all progression starts over.",
        streamerSensitive: true,
      },
    },
    {
      code: "effect/reset-timer",
      name: "Reset Game Timer",
      description:
        "Freezes the store behind a Save the Store? countdown. At zero the full reset wipes the save, unless someone sends Reset Game Save first.",
      category: "Game Resets",
      fields: [
        {
          name: "seconds",
          label: "Countdown (seconds)",
          type: "number",
          defaultValue: "60",
          exampleValue: "60",
          minimum: 1,
          maximum: 600,
          step: 1,
          ui: { control: "slider", suffix: "seconds" },
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.paused === true",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing:
          "A SAVE THE STORE? countdown freezes the game; chat has until zero to save it or GPT-9000 resets everything.",
        streamerSensitive: true,
      },
    },
    {
      code: "effect/reset-save",
      name: "Reset Game Save",
      description:
        "Cancels a running reset countdown, resumes play and saves the store. With no countdown running it just saves.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.reset.phase !== 'countdown' && after.reset.paused === false && after.reset.savedCount > before.reset.savedCount",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "STORE SAVED! The countdown stops, progress is saved and play resumes.",
        streamerSensitive: false,
      },
    },
    // ── Player (instant) ─────────────────────────────────────────────────
    {
      code: "effect/drop-inventory",
      name: "Butterfingers",
      description: "Force-throws everything the player is carrying, with the game's own throw physics.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.props.inventory === 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer's whole carried stack rockets out of their hands.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/inventory-swap",
      name: "Item Swap",
      description:
        "Drops everything held, then fills the player's hands with random floor items up to their carry limit.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.props.inventory > 0 || before.props.floor === 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Held items fly away and the streamer's hands fill with random junk off the floor.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/player-jump",
      name: "Jump",
      description: "Forces the player to jump. Waits briefly for them to be grounded and reports honestly.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        // The handler's own response carries jumped:true/false, confirmed against the
        // game's jump telemetry counter — a state-diff can't see mid-air vs grounded.
        kind: "handler-ok",
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer hops on the spot — Boing!",
        streamerSensitive: false,
      },
    },
    // ── Screen (timed) ───────────────────────────────────────────────────
    {
      code: "effect/flip-screen",
      name: "Upside Down",
      description: "Flips the camera upside down for a set time.",
      category: "Screen",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'flip-screen' && e.status === 'active')",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole screen turns upside down.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/lights-off",
      name: "Lights Out",
      description:
        "Plunges the store into semi-darkness for a set time (screen-space blackout — the game's art is unlit).",
      category: "Screen",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'lights-off' && e.status === 'active')",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The store goes dark — only a dim glow in the middle of the screen.",
        streamerSensitive: false,
      },
    },
    // ── Movement (timed; fast/slow share a queue channel) ────────────────
    {
      code: "effect/fast-speed",
      name: "Super Speed",
      description: "2.2x movement speed for a set time. Queues behind slow speed if that's active.",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'fast-speed')",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer zooms around the store at double speed.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/slow-speed",
      name: "Heavy Legs",
      description: "0.45x movement speed for a set time. Queues behind fast speed if that's active.",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'slow-speed')",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer trudges around at half speed.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/icy-movement",
      name: "Icy Floors",
      description: "Slippery controls for a set time — sluggish starts and long slides.",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'icy-movement' && e.status === 'active')",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer slides around like the whole store is an ice rink.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/invert-keyboard",
      name: "Inverted Keys",
      description: "Inverts movement keys for a set time — W walks backwards, A goes right.",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'invert-keyboard' && e.status === 'active')",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Walking controls flip — W suddenly walks backwards.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/invert-mouse",
      name: "Inverted Mouse",
      description: "Inverts mouse look on both axes for a set time. Restores the player's real settings after.",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "state.effects.some((e) => e.code === 'invert-mouse' && e.status === 'active')",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Mouse look flips — up is down, left is right.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/invert-both",
      name: "Total Inversion",
      description: "Inverts keyboard AND mouse at once for a set time.",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert:
          "state.effects.some((e) => e.code === 'invert-keyboard') && state.effects.some((e) => e.code === 'invert-mouse')",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Every control inverts at once — total disorientation.",
        streamerSensitive: false,
      },
    },
    // Last on purpose: verify-game fires in order, and jumps sent while jailed wait for the release.
    {
      code: "effect/jail",
      name: "Jail",
      description:
        "Locks the streamer in a supermarket roll cage: they can look around but can't walk, jump or stock until the time is up. More Jail adds to the time left; jumps sent meanwhile wait for the release and movement effects pause.",
      category: "Player",
      fields: [
        {
          name: "seconds",
          label: "Duration",
          type: "number",
          defaultValue: "30",
          exampleValue: "10",
          minimum: 5,
          maximum: 300,
          ui: { control: "slider", suffix: "seconds" },
        },
        {
          name: "attribution",
          label: "Viewer attribution",
          type: "select",
          defaultValue: "{nickname}",
          exampleValue: "TestViewer",
          options: [
            { label: "Display name", value: "{nickname}" },
            { label: "@username", value: "@{username}" },
            { label: "Hidden", value: "hidden" },
          ],
          ui: { control: "segmented" },
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.jail.gifts > before.jail.gifts && after.jail.phase === 'jailed'",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing:
          "A galvanised roll cage slams down around the streamer, a JAILED card counts down the sentence and every extra Jail adds time.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
