import type { GameManifest } from "../src/schema";

/**
 * Tuk Tuk Race (Epic Games Launcher, Unity 2021.3.13f1 IL2CPP) — arcade tuk-tuk
 * racing by INORK Game. BepInEx 6 EmbeddedServer mod (Blind Box scaffold),
 * HMAC-signed HTTP on its own port 6099 (not the shared Unity 6090 — see mod.port note).
 *
 * EPIC-LAUNCHER DELIVERY SPIKE — the first game distributed via the Epic Games
 * Launcher instead of Steam (no steamAppId). THE DETECTION KEY IS THIS
 * MANIFEST'S `name`: the desktop's unity handler normalizes it against each
 * `.item` manifest's DisplayName (apps/desktop/src/main/epic/library.ts).
 * `desktop.detector` is documentation, not configuration — nothing parses it
 * (true of `steam:<appid>` too, where the live key is the steam_app_id
 * column); the AppName is banked here for a future `epic_app_name` seam. If
 * Epic ever renames the catalog entry, auto-detect degrades to the manual
 * folder pick — install stays path-based and launch resolves Epic by install
 * path, not by name. Epic install dirs are user-writable
 * (no WindowsApps-style ACL lock), so install/uninstall behaves exactly like
 * Steam; launch goes through `com.epicgames.launcher://` (the game requires
 * launcher auth — a bare exe start is refused).
 *
 * The command surface is deliberately engine-level only (Time.timeScale): the
 * spike proves delivery + detection, not this game's design. Run /game-pitch
 * to ground a real MVP set before adding gameplay commands. Plugin hosting
 * gotcha: this game needs BasePlugin.AddComponent<ServerBehaviour>() — the
 * manual new GameObject + AddComponent pattern used by other Unity games
 * never gets its lifecycle scheduled here (see
 * memory feedback-il2cpp-baseplugin-addcomponent).
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "tuk-tuk-race",
  gameId: "game-tuk-tuk-race",
  name: "Tuk Tuk Race",
  engine: "unity",
  mod: {
    // Unique port (next free after seven-days-to-die's 6098), NOT Unity's shared 6090: a second
    // modded Unity game running at the same time collides on a shared port (hit live during the
    // spike's e2e verify when another game answered 6090).
    port: 6099,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Tuk Tuk Race/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "time/",
        pattern: String.raw`RegisterCommand\("time/(slow|fast)"`,
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    // Epic Games Launcher catalog AppName — documentation only (nothing parses `detector`;
    // detection keys on `name` above). Format is checked by the registry detector test.
    detector: "epic:1e68b898d67a471388123d939456bde2",
    ipcChannels: ["tuk-tuk-race:status"],
  },
  commands: [
    // ---- Time ----
    // Both write Time.timeScale on the main-thread dispatcher with a Tick-driven
    // restore to 1x (Blind Box time/speedup precedent). exampleValue keeps the
    // effect window comfortably wider than verify-game's settle poll.
    {
      code: "time/slow",
      name: "Slow Motion",
      description: "Everything crawls — the race runs in slow motion for a few seconds",
      category: "Time",
      fields: [{ name: "seconds", type: "number", defaultValue: "8", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.timeScale < before.timeScale",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Slow-mo! The whole race crawls in dramatic slow motion.",
        streamerSensitive: false,
      },
    },
    {
      code: "time/fast",
      name: "Fast Forward",
      description: "Everything speeds up — the race runs at 1.75x for a few seconds",
      category: "Time",
      fields: [{ name: "seconds", type: "number", defaultValue: "8", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.timeScale > before.timeScale",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Fast forward — the race lurches into overdrive.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
