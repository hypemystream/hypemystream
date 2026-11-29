import type { GameManifest } from "../src/schema";

/**
 * Wheel World (Steam 1497460 / Xbox Store 9NGCFDHR2MV3, Unity 2022.3.59f1 IL2CPP).
 * Five-command validation slice live-probed against Xbox build 1.849.44424.0 on 2026-07-24.
 * The Xbox AppsFolder launch bypasses local Doorstop injection; direct launch of the executable
 * registered in MicrosoftGame.config preserves Xbox Live and loads the colocated BepInEx runtime.
 */
const MOD_PATH = "games/unity/Wheel World/src/EmbeddedServer.Mod/EffectModule.cs";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "wheel-world",
  gameId: "game-wheel-world",
  name: "Wheel World",
  engine: "unity",
  steamAppId: "1497460",
  mod: {
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: MOD_PATH,
        prefix: "bike/",
        pattern: 'RegisterCommand\\("bike\\/(turbo|bunny_hop|bell_storm)"',
      },
      {
        path: MOD_PATH,
        prefix: "player/",
        pattern: 'RegisterCommand\\("player\\/(wipeout)"',
      },
      {
        path: MOD_PATH,
        prefix: "world/",
        pattern: 'RegisterCommand\\("world\\/(slow_motion)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:1497460",
    ipcChannels: ["wheel-world:status"],
  },
  commands: [
    {
      code: "bike/turbo",
      name: "Turbo",
      description: "Give the mounted bike a strong forward surge.",
      category: "Bike",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.turboCount > before.turboCount",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The bike surges forward in its current direction.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/wipeout",
      name: "Wipeout",
      description: "Throw the rider off the bike with a recoverable bail.",
      category: "Rider",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 250,
        assert: "after.wipeoutCount > before.wipeoutCount",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The rider is launched into a dramatic wipeout.",
        streamerSensitive: true,
      },
    },
    {
      code: "bike/bunny_hop",
      name: "Bunny Hop",
      description: "Make the mounted bike perform its native bunny hop.",
      category: "Bike",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.bunnyHopCount > before.bunnyHopCount",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The bike pops into a quick bunny hop.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/slow_motion",
      name: "Slow Motion",
      description: "Slow the world to 35% speed for five seconds, then restore it automatically.",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 250,
        assert: "after.slowMotionCount > before.slowMotionCount && after.slowMotionActive",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The whole ride drops into cinematic slow motion for five seconds.",
        streamerSensitive: false,
      },
    },
    {
      code: "bike/bell_storm",
      name: "Bell Storm",
      description: "Ring the rider's bike bell ten times in a rapid burst.",
      category: "Bike",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 250,
        assert: "after.bellStormCount > before.bellStormCount && after.bellsRemaining > 0",
      },
      design: {
        intent: "social",
        intensity: "low",
        viewerFacing: "The bike bell fires off a rapid ten-ring chorus.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
