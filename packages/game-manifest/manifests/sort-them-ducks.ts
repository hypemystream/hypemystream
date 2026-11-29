import type { GameManifest } from "../src/schema";

/**
 * Sort Them Ducks (Steam 4992070, Mr.Duck, Unity 6000.1.0f1 IL2CPP) — first-person
 * duck-sorting shop sim. The game ships an IL2CPP protector (GUPS Obfuscator:
 * encrypted metadata, randomized GameAssembly exports, patched UnityPlayer), so the
 * standard BepInEx/Doorstop bootstrap cannot run as-is: the mod zip carries a custom
 * loader chain (version.dll early-load proxy + patched winhttp.dll Doorstop +
 * patched BepInEx 6 core + pinned BepInEx.cfg) and a single monolithic plugin that
 * talks raw il2cpp. See games/unity/Sort Them Ducks/docs/loader.md.
 *
 * The plugin is NOT the shared EmbeddedServer scaffold: it is a self-contained
 * HTTP server (HMAC handshake matching the repo envelope) on port 6112, with the
 * main-thread tick detoured onto SteamManager.Update. The staged zip renames the
 * plugin DLL to BepInEx/plugins/EmbeddedServer/EmbeddedServer.dll — the ship /
 * promote / desktop gates all key off that relative path and file name.
 *
 * Events verified in-game 2026-09-16 (batch queue FIFO; fill-all places 100% of
 * ducks with a repack + overflow pass; empty ops drop ducks from above in front of
 * their shelves, paced like remove-ducks). /api/state exposes totalDucks /
 * correctDucks / money / scene, so add-remove and money commands carry real T4
 * state-diff asserts; bulk shelf ops and timed FX use handler-ok / visual.
 *
 * Retired (not cataloged): duck/highlight + shelf/target-glow (outline never
 * renders) and camera/upside-down + camera/spin (roll never reaches the render).
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "sort-them-ducks",
  gameId: "game-sort-them-ducks",
  name: "Sort Them Ducks",
  engine: "unity",
  steamAppId: "4992070",
  mod: {
    // stagingAutopublish flips on together with the accepted lockfile commit (the lockfile-managed
    // manifest test requires the flag set and the lock set to match exactly).
    stagingAutopublish: true,
    port: 6112,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Sort Them Ducks/src/EmbeddedServer.Plugin/Plugin.cs",
        prefix: "shelf/",
        // The plugin dispatches full codes; capture the bare subcodes for T2. The
        // retired shelf/target-glow case is deliberately out of the allowlist.
        pattern: 'case "shelf/(add-ducks|remove-ducks|fill-random|fill-all|fill-category|empty-all|empty-category)":',
      },
      {
        path: "games/unity/Sort Them Ducks/src/EmbeddedServer.Plugin/Plugin.cs",
        prefix: "duck/",
        // duck/rain is a back-compat alias of duck/drop and intentionally not a
        // separate catalog command - excluded here so T2 stays orphan-free.
        pattern: 'case "duck/(drop|drop-held|replace-held)":',
      },
      {
        path: "games/unity/Sort Them Ducks/src/EmbeddedServer.Plugin/Plugin.cs",
        prefix: "money/",
        pattern: 'case "money/(give|remove)":',
      },
      {
        path: "games/unity/Sort Them Ducks/src/EmbeddedServer.Plugin/Plugin.cs",
        prefix: "screen/",
        pattern: 'case "screen/(blank)":',
      },
      {
        path: "games/unity/Sort Them Ducks/src/EmbeddedServer.Plugin/Plugin.cs",
        prefix: "player/",
        pattern: 'case "player/(reverse-controls)":',
      },
      {
        path: "games/unity/Sort Them Ducks/src/EmbeddedServer.Plugin/Plugin.cs",
        prefix: "game/",
        pattern: 'case "game/(reset-timer|save-reset|reset)":',
      },
    ],
  },
  // Interleaved install: the zip writes loader files at the game root (version.dll,
  // winhttp.dll, doorstop_config.ini, dotnet/) and overlays patched BepInEx core
  // files, so it cannot be described as a self-contained plugin folder.
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4992070",
    ipcChannels: [],
  },
  commands: [
    // ---- Shelves ----
    {
      code: "shelf/add-ducks",
      name: "Add Ducks",
      // Adds loose floor ducks to their correct shelves (nearest ones in view first); it never
      // spawns ducks. A gift that lands mid-run tops the running batch up.
      description: "Loose ducks hop off the floor onto their shelves",
      category: "Shelves",
      // `seconds` is how long the mod paces this batch; the mod clamps it to 0.5-300.
      fields: [
        { name: "amount", type: "number", defaultValue: "1", exampleValue: "5", minimum: 1 },
        { name: "seconds", type: "number", defaultValue: "5", exampleValue: "10", minimum: 1, maximum: 300 },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        // The batch queue serializes paced add/remove runs; assert on the command's own
        // start counter (not totalDucks, which nets out against a queued remove) and give
        // the settle window enough room for T3's leftover batches to drain first.
        settleMs: 15000,
        assert: "after.addDucksFires > before.addDucksFires",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Loose ducks hop onto their shelves",
        streamerSensitive: false,
      },
    },
    {
      code: "shelf/remove-ducks",
      name: "Remove Ducks",
      description: "Shelved ducks get knocked back onto the floor",
      category: "Shelves",
      fields: [
        { name: "amount", type: "number", defaultValue: "1", exampleValue: "5", minimum: 1 },
        { name: "seconds", type: "number", defaultValue: "5", exampleValue: "10", minimum: 1, maximum: 300 },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 15000,
        assert: "after.removeDucksFires > before.removeDucksFires",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Shelved ducks tumble back onto the floor",
        streamerSensitive: false,
      },
    },
    {
      code: "shelf/fill-random",
      name: "Fill Random Shelves",
      description: "Fully stock a few random shelves",
      category: "Shelves",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A few shelves stock themselves",
        streamerSensitive: false,
      },
    },
    {
      code: "shelf/fill-all",
      name: "Fill Every Shelf",
      description: "Sort the whole shop - every duck goes to its shelf",
      category: "Shelves",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The whole shop sorts itself in seconds",
        streamerSensitive: false,
      },
    },
    {
      code: "shelf/fill-category",
      name: "Fill One Category",
      description: "Sort one random unfinished category",
      category: "Shelves",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "One category sorts itself",
        streamerSensitive: false,
      },
    },
    {
      code: "shelf/empty-all",
      name: "Empty Every Shelf",
      description: "Knock every duck off its shelf into the aisles",
      category: "Shelves",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Every shelf dumps into the aisles",
        streamerSensitive: false,
      },
    },
    {
      code: "shelf/empty-category",
      name: "Empty One Category",
      description: "Clear one random fully-stocked category",
      category: "Shelves",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "One category clears itself",
        streamerSensitive: false,
      },
    },

    // ---- Ducks ----
    {
      code: "duck/drop",
      name: "Drop Loose Ducks",
      description: "Sweep up every loose duck and rain it down again",
      category: "Ducks",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Loose ducks rain from above again",
        streamerSensitive: false,
      },
    },
    {
      code: "duck/drop-held",
      name: "Drop Carried Ducks",
      description: "Instantly drop every duck the streamer is holding",
      category: "Ducks",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "Streamer drops everything they're holding",
        streamerSensitive: false,
      },
    },
    {
      code: "duck/replace-held",
      name: "Swap Carried Ducks",
      description: "Replace the streamer's carried ducks with random ones off the floor",
      category: "Ducks",
      fields: [{ name: "count", type: "number", defaultValue: "5", exampleValue: "3", minimum: 1 }],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Streamer's hands swap to random ducks",
        streamerSensitive: false,
      },
    },

    // ---- Economy ----
    {
      code: "money/give",
      name: "Give Money",
      description: "Add money to the shop till",
      category: "Economy",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250", minimum: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "after.money > before.money",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A cash boost hits the till",
        streamerSensitive: false,
      },
    },
    {
      code: "money/remove",
      name: "Take Money",
      description: "Remove money from the shop till",
      category: "Economy",
      fields: [{ name: "amount", type: "number", defaultValue: "100", exampleValue: "250", minimum: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "after.money < before.money",
      },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "Cash vanishes from the till",
        streamerSensitive: false,
      },
    },

    // ---- Screen / controls ----
    {
      code: "screen/blank",
      name: "Blank Screen",
      description: "Black out the screen for a few seconds",
      category: "Screen",
      fields: [{ name: "seconds", type: "number", defaultValue: "15", exampleValue: "30", minimum: 1, maximum: 120 }],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The whole screen goes black for the effect duration, then restores to gameplay",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Screen blacks out mid-sort",
        streamerSensitive: true,
      },
    },
    {
      code: "player/reverse-controls",
      name: "Reverse Controls",
      description: "Flip the streamer's WASD movement for a few seconds",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "W/A/S/D movement is inverted while the effect is active, then restores",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Movement keys flip for a few seconds",
        streamerSensitive: true,
      },
    },

    // ---- Game resets ----
    // Native fresh-run reset: gameplay -> main menu, the game's own Reset Progress
    // (deletes duckgame_save.json), then Start again. The countdown is mod-owned and
    // runs on unscaled wall time; the mod-owned pause is captured/restored exactly.
    {
      code: "game/reset-timer",
      name: "Reset Game Timer",
      description: "Start a 60-second Save Me countdown; the run resets to a clean new game if nobody saves it.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.resetCountdownActive === true && after.resetCountdownRemaining > 0 && Number(after.resetTimerStartCount) > Number(before.resetTimerStartCount)",
      },
      design: {
        intent: "social",
        intensity: "high",
        viewerFacing: "A big Save Me? countdown gives chat 60 seconds to rescue the run.",
        streamerSensitive: true,
      },
    },
    {
      code: "game/save-reset",
      name: "Save Reset",
      description: "Save progress and cancel an active reset countdown.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.resetCountdownActive === false && after.resetSavedMessageVisible === true && Number(after.resetSaveCount) > Number(before.resetSaveCount)",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The countdown stops and the run is saved - back to sorting.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/reset",
      name: "Reset Game",
      description: "Immediately erase all run progress and start a clean new game.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason: "Destructive by design; runtime verification must use a disposable duckgame_save.json slot.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The run is immediately wiped and a clean new game begins.",
        streamerSensitive: true,
      },
    },
  ],
};

export default manifest;
