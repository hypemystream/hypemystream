import type { GameManifest } from "../src/schema";

// hmacRequired is true because the mod's /api/command has NO unsigned fallback — it's the
// Mono Template - New Server Infrastructure plugin, which refuses unsigned envelopes until
// /api/init runs. Timed effects share the Egging On overlay design: an on-screen panel shows
// each active effect with a countdown plus any queued segments ("queued - waiting to start").
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "marble-trap",
  gameId: "9fa0bc5e-0dea-49cb-847c-bb9d22303876",
  name: "Marble Trap",
  engine: "unity",
  steamAppId: "1145560",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Marble Trap/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "marble/",
        pattern: 'RegisterPost\\("/api/marble/([a-z_]+)"',
      },
      {
        path: "games/unity/Marble Trap/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "time/",
        pattern: 'RegisterPost\\("/api/time/([a-z_]+)"',
      },
      {
        path: "games/unity/Marble Trap/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "gravity/",
        pattern: 'RegisterPost\\("/api/gravity/([a-z_]+)"',
      },
      {
        path: "games/unity/Marble Trap/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "camera/",
        pattern: 'RegisterPost\\("/api/camera/([a-z_]+)"',
      },
      {
        path: "games/unity/Marble Trap/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "controls/",
        pattern: 'RegisterPost\\("/api/controls/([a-z_]+)"',
      },
      {
        path: "games/unity/Marble Trap/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "level/",
        pattern: 'RegisterPost\\("/api/level/([a-z_]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:1145560",
    ipcChannels: ["marble-trap:status"],
  },
  commands: [
    {
      code: "marble/push",
      name: "Shove",
      description: "Shove the marble in a random direction with a selectable force.",
      category: "Marble",
      fields: [
        {
          name: "force",
          type: "select",
          defaultValue: "14",
          options: [
            { label: "Nudge", value: "8" },
            { label: "Shove", value: "14" },
            { label: "Wild", value: "22" },
            { label: "Maximum", value: "32" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.velocity > before.velocity || after.velocity > 1",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The marble suddenly gets shoved mid-roll and the streamer fights to recover.",
        streamerSensitive: false,
      },
    },
    {
      code: "marble/launch",
      name: "Launch",
      description: "Pop the marble straight up like it hit a booster.",
      category: "Marble",
      fields: [
        {
          name: "force",
          type: "select",
          defaultValue: "12",
          options: [
            { label: "Hop", value: "8" },
            { label: "Boost", value: "12" },
            { label: "Sky High", value: "20" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.position.y > before.position.y || after.velocity > 1",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The marble pops straight up off the track.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/upside_down",
      name: "Upside Down",
      description: "Flip the whole game view upside down for a timed duration.",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.upsideDown.active === true",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The screen flips upside down and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/spin",
      name: "Spinning Screen",
      description: "Continuously spin the whole game view for a timed duration.",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.screenSpin.active === true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The entire game view continuously rotates while a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/reverse",
      name: "Reverse Controls",
      description: "Reverse WASD movement controls for a timed duration.",
      category: "Controls",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.reverseControls.active === true",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Movement controls reverse; W rolls backward and A/D swap while a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "marble/cube",
      name: "Cube Mode",
      description: "Turn the marble into a cube for a timed duration — cubes don't roll.",
      category: "Marble",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.cube.active === true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The marble snaps into a cube and just sits there — cubes don't roll.",
        streamerSensitive: false,
      },
    },
    {
      code: "marble/flat_disk",
      name: "Flat Disk",
      description: "Squash the marble into a thin disk with matching physics for a timed duration.",
      category: "Marble",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.flatDisk.active === true",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The marble squashes into a thin disk and tumbles unpredictably across the course.",
        streamerSensitive: false,
      },
    },
    {
      code: "level/restart",
      name: "Restart Level",
      description: "Restart the current level (or Daily/Weekly run) from the start.",
      category: "Level",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3500,
        // The level timer resets to ~0 on restart; the before-snapshot always has a few
        // seconds accumulated by the time this command runs in the T3/T4 sequence.
        assert: "after.levelTime < before.levelTime",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The level fades out and restarts from the beginning, timer wiped.",
        streamerSensitive: true,
      },
    },
    {
      code: "level/next",
      name: "Next Level",
      description: "Jump the streamer to the next level (wraps after 144) — no completion credit is granted.",
      category: "Level",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        // A level transition is ~2.2s of fade + load; settle past it before snapshotting.
        settleMs: 3500,
        assert: "after.level !== before.level",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The level fades out and the streamer lands at the start of the next one.",
        streamerSensitive: true,
      },
    },
    {
      code: "level/previous",
      name: "Previous Level",
      description: "Send the streamer back to the previous level (wraps below 1) — no progress is lost.",
      category: "Level",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3500,
        assert: "after.level !== before.level",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The level fades out and the streamer is dumped back into the previous one.",
        streamerSensitive: true,
      },
    },
    {
      code: "level/reset_all",
      name: "Reset All Progress",
      description:
        "The nuclear option: re-lock every level back to the fresh-game baseline, send the streamer to level one, and flash PROGRESS RESET on screen. Best times and stars are kept.",
      category: "Level",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 4000,
        // Fresh-game baseline = level 1 + the four world-start levels unlocked.
        assert: "after.level === 1 && after.unlockedCount >= 0 && after.unlockedCount <= 5",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing:
          "PROGRESS RESET flashes on screen and the streamer is dumped back to level one with every level re-locked.",
        streamerSensitive: true,
      },
    },
    {
      code: "time/slowmo",
      name: "Slow Motion",
      description: "Slow the whole game to about a third speed for a timed duration — the level timer keeps hurting.",
      category: "Time",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.timeScale < 1",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The whole game drops into bullet-time and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "gravity/moon",
      name: "Moon Gravity",
      description: "Lower gravity so the marble floats dreamily for a timed duration.",
      category: "Physics",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.gravityY > -5",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The marble floats over gaps in low gravity and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "marble/giant",
      name: "Giant Marble",
      description: "Balloon the marble to double size for a timed duration.",
      category: "Marble",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 600,
        // Size effects share one timeline: if the opposite size effect is still active
        // (e.g. fired moments earlier by T3's probe), this trigger queues instead — both
        // outcomes prove the handler worked.
        assert: "after.scale > 1.5 || after.size.queued >= 1",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The marble balloons to double size and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "marble/tiny",
      name: "Tiny Marble",
      description: "Shrink the marble to pea size for a timed duration.",
      category: "Marble",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 600,
        // Queues behind an active giant (shared size timeline) — see marble/giant.
        assert: "after.scale < 0.7 || after.size.queued >= 1",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The marble shrinks to pea size and gaps become chasms; a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "marble/colors",
      name: "Marble Colors",
      description:
        "Tint the marble a chosen color (or random per part) for a timed duration. Re-triggering repaints — random rolls fresh colors every time.",
      category: "Marble",
      fields: [
        {
          name: "color",
          type: "select",
          defaultValue: "random",
          options: [
            { label: "Random", value: "random" },
            { label: "Red", value: "red" },
            { label: "Orange", value: "orange" },
            { label: "Yellow", value: "yellow" },
            { label: "Green", value: "green" },
            { label: "Blue", value: "blue" },
            { label: "Purple", value: "purple" },
            { label: "Pink", value: "pink" },
          ],
        },
        { name: "seconds", type: "number", defaultValue: "12", exampleValue: "30" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert: "after.colors.active === true",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The marble instantly re-skins in random colors and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
