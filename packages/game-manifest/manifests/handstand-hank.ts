import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Field, GameManifest, HandlerSource } from "../src/schema";

// Lua dispatch in hh_handlers.lua uses `M.handlers["<prefix>/<sub>"] = function(params)`,
// so one handlerSource per prefix keeps the scanner scoped to that namespace.
const LUA_HANDLERS = "games/unreal/Handstand-Hank/lua/hh_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  // Hyphen at the end of the class so codes like invert-look / upside-down / boulder-rain match.
  pattern: `handlers\\["${prefix}/([a-z_-]+)"\\]`,
});

/** All timed effects default to 15 seconds; the streamer can tune from the app. */
const duration = (exampleValue = "30"): Field => ({
  name: "duration",
  type: "number",
  defaultValue: "15",
  exampleValue,
});

/** Friendly choice field. Values are numeric strings so the Lua handlers parse them directly. */
const choice = (name: string, defaultValue: string, options: Array<{ label: string; value: string }>): Field => ({
  name,
  type: "select",
  defaultValue,
  exampleValue: defaultValue,
  options,
  ui: { control: "select" },
});

/**
 * Handstand Hank (Michael Fischer / Loden Games, UE 5.4, app 3308150) — UE4SS Lua mod with
 * HMAC-signed HTTP on 127.0.0.1:6100.
 *
 * Only commands that produced a live state change through the signed HTTP path are listed here;
 * each `verify` assert references the mod's `/api/state` snapshot shape (see
 * games/unreal/Handstand-Hank/docs/event-design.md and dev/fire.ts).
 *
 * Known-good dev verbs (not gifts, not exposed): `__reload`, `__continue`, `__newgame`,
 * `__reset`, `diag/where`, `diag/nearest`, `diag/respawns`, `diag/sensitivity`.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "handstand-hank",
  gameId: "game-handstand-hank",
  name: "Handstand Hank",
  engine: "unreal",
  steamAppId: "3308150",
  mod: {
    stagingAutopublish: true,
    port: 6100,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("jump"),
      luaHandlerSource("controls"),
      luaHandlerSource("camera"),
      luaHandlerSource("screen"),
      luaHandlerSource("player"),
      luaHandlerSource("physics"),
      luaHandlerSource("time"),
      luaHandlerSource("world"),
      luaHandlerSource("audio"),
      luaHandlerSource("game"),
      luaHandlerSource("checkpoint"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  engineConfig: {
    engine: "unreal",
    port: 6100,
    binariesPath: "HandstandHank/Binaries/Win64",
    exeName: "HandstandHank-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // `experimental-latest` is REQUIRED, not a preference (same trap as hogwarts-legacy.ts): the mod
    // was verified on v3.0.1-1101, an experimental-channel build. Stable `v3.0.1` (Feb 2024) predates
    // UE 5.4 support, which UE4SS added in the experimental channel only — so a customer whose
    // fresh install pulled the stable tag got a runtime that never attaches, the 6100 bridge never
    // bound, and every command failed with ERR_CONNECTION_REFUSED. Dev machines never hit this
    // because ensureRuntime keeps a pre-existing UE4SS and skips the download.
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  desktop: {
    ipcChannels: ["handstand-hank:status"],
  },
  commands: [
    // ---- Jump ----
    {
      code: "jump/boost",
      name: "Jump Boost",
      description: "Hank's jumps launch higher for a while",
      category: "Movement",
      fields: [
        choice("multiplier", "2", [
          { label: "High", value: "1.6" },
          { label: "Double", value: "2" },
          { label: "Super", value: "3" },
          { label: "Ultra", value: "5" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        // A repeat while a jump effect is live extends it; an opposing gift queues instead.
        assert: "after.player.jumpMultiplier > before.player.jumpMultiplier || after.queues.total > 0",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Hank launches a double-height jump on the next press.",
        streamerSensitive: false,
      },
    },
    {
      code: "jump/short",
      name: "Tiny Jumps",
      description: "Hank's jumps barely clear a curb for a while",
      category: "Movement",
      fields: [
        choice("multiplier", "0.45", [
          { label: "Small Hop", value: "0.7" },
          { label: "Tiny", value: "0.45" },
          { label: "Ant", value: "0.25" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.player.jumpMultiplier < before.player.jumpMultiplier || after.queues.total > 0",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Hank's hops barely clear a curb.",
        streamerSensitive: false,
      },
    },

    // ---- Controls ----
    {
      code: "controls/invert-look",
      name: "Invert Look",
      description: "Mouse and controller look axes flip for a short beat",
      category: "Controls",
      fields: [duration("20")],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.invV === true && after.player.invH === true" },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The camera flips upside down for a few seconds.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/sensitivity",
      name: "Wild Camera",
      description: "Look sensitivity spikes (or crawls) for a short beat",
      category: "Controls",
      fields: [
        choice("sensitivity", "300", [
          { label: "High", value: "200" },
          { label: "Wild", value: "300" },
          { label: "Low", value: "40" },
          { label: "Crawl", value: "10" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.player.mouseSensitivity !== before.player.mouseSensitivity",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The camera whips around wildly at the slightest movement.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/freeze",
      name: "Freeze",
      description: "Hank stops responding to input for a short beat",
      category: "Controls",
      fields: [duration("5")],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 400, assert: "after.player.canMove === false" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Hank freezes mid-run for a beat.",
        streamerSensitive: false,
      },
    },

    // ---- Camera ----
    {
      code: "camera/fov",
      name: "Warped View",
      description: "The view stretches wide or narrow for a few seconds",
      category: "Camera",
      fields: [
        choice("fov", "110", [
          { label: "Wide", value: "110" },
          { label: "Ultra Wide", value: "135" },
          { label: "Narrow", value: "60" },
          { label: "Pinhole", value: "40" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.fov !== before.player.fov" },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The whole view stretches into a fisheye.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/distance",
      name: "Camera Zoom",
      description: "The camera snaps far out (or right up close)",
      category: "Camera",
      fields: [
        choice("distance", "900", [
          { label: "Close", value: "200" },
          { label: "Far", value: "900" },
          { label: "Orbit", value: "2000" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.armLength !== before.player.armLength" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The camera yanks way out until Hank is tiny.",
        streamerSensitive: true,
      },
    },
    {
      code: "camera/shake",
      name: "Screen Shake",
      description: "Heavy screen shake for a few seconds",
      category: "Camera",
      fields: [
        choice("scale", "2.5", [
          { label: "Light", value: "1.5" },
          { label: "Medium", value: "2.5" },
          { label: "Strong", value: "4" },
        ]),
        duration("8"),
      ],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "typeof after.world.shake === 'object'" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The screen shakes hard while Hank keeps climbing.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/upside-down",
      name: "Upside Down",
      description: "The whole view flips upside down for a few seconds",
      category: "Camera",
      fields: [duration("8")],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.roll !== before.player.roll" },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The entire view flips upside down while Hank keeps climbing.",
        streamerSensitive: true,
      },
    },
    {
      code: "screen/dark",
      name: "Lights Out",
      description: "The screen fades to near-black for a few seconds",
      category: "Screen",
      fields: [
        choice("darkness", "0.85", [
          { label: "Dim", value: "0.6" },
          { label: "Dark", value: "0.85" },
          { label: "Blackout", value: "0.98" },
        ]),
        duration("8"),
      ],
      enabled: true,
      verify: { kind: "visual", hint: "Screen fades dark for the configured duration, then restores" },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The world goes dark and Hank climbs by memory.",
        streamerSensitive: true,
      },
    },

    // ---- Player ----
    {
      code: "player/speed",
      name: "Speed Up",
      description: "Hank moves faster for a while",
      category: "Movement",
      fields: [
        choice("multiplier", "1.6", [
          { label: "Quick", value: "1.3" },
          { label: "Fast", value: "1.6" },
          { label: "Sprint", value: "2" },
          { label: "Blur", value: "3" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.maxWalkSpeed > before.player.maxWalkSpeed" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Hank sprints across the platforms.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/tiny",
      name: "Tiny Hank",
      description: "Hank shrinks down to almost nothing for a while",
      category: "Body",
      fields: [
        choice("scale", "0.25", [
          { label: "Small", value: "0.45" },
          { label: "Tiny", value: "0.25" },
          { label: "Ant", value: "0.12" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.player.scale.x < before.player.scale.x || after.queues.total > 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Hank suddenly shrinks to the size of a mouse.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/giant",
      name: "Giant Hank",
      description: "Hank grows huge for a while",
      category: "Body",
      fields: [
        choice("scale", "2", [
          { label: "Big", value: "1.5" },
          { label: "Giant", value: "2" },
          { label: "Colossal", value: "3" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.player.scale.x > before.player.scale.x || after.queues.total > 0",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Hank towers over the whole mountain.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/gravity",
      name: "Gravity",
      description: "Gravity turns floaty or crushing for a few seconds",
      category: "Physics",
      fields: [
        choice("multiplier", "0.25", [
          { label: "Floaty", value: "0.5" },
          { label: "Moon", value: "0.25" },
          { label: "Zero-G", value: "0.1" },
          { label: "Heavy", value: "1.6" },
          { label: "Crushing", value: "2.4" },
        ]),
        duration(),
      ],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.cmcGravity !== before.player.cmcGravity" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Gravity turns floaty and every jump hangs in the air.",
        streamerSensitive: false,
      },
    },
    {
      code: "physics/launch",
      name: "Launch",
      description: "Hank is flung sharply upward",
      category: "Physics",
      fields: [
        choice("force", "1400", [
          { label: "Hop", value: "700" },
          { label: "Launch", value: "1400" },
          { label: "Yeet", value: "2500" },
          { label: "Orbit", value: "4000" },
        ]),
      ],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 400, assert: "after.player.z > before.player.z" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Hank is flung high into the air.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/shove-left",
      name: "Shove Left",
      description: "Hank is shoved hard to his left",
      category: "Physics",
      fields: [
        choice("force", "800", [
          { label: "Light", value: "300" },
          { label: "Medium", value: "800" },
          { label: "Strong", value: "1600" },
          { label: "Max", value: "3000" },
        ]),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert:
          "after.player.velocity.x !== before.player.velocity.x || after.player.velocity.y !== before.player.velocity.y",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Hank is shoved sideways off the path.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/shove-right",
      name: "Shove Right",
      description: "Hank is shoved hard to his right",
      category: "Physics",
      fields: [
        choice("force", "800", [
          { label: "Light", value: "300" },
          { label: "Medium", value: "800" },
          { label: "Strong", value: "1600" },
          { label: "Max", value: "3000" },
        ]),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 400,
        assert:
          "after.player.velocity.x !== before.player.velocity.x || after.player.velocity.y !== before.player.velocity.y",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Hank is shoved sideways off the path.",
        streamerSensitive: true,
      },
    },

    // ---- Time ----
    {
      code: "time/slow",
      name: "Slow Motion",
      description: "The whole climb drops into slow motion briefly",
      category: "Time",
      fields: [
        choice("scale", "0.35", [
          { label: "Slow", value: "0.6" },
          { label: "Slo-Mo", value: "0.35" },
          { label: "Bullet Time", value: "0.15" },
        ]),
        duration("8"),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.timeDilation < before.timeDilation || after.queues.total > 0",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Everything slips into slow motion for a beat.",
        streamerSensitive: false,
      },
    },
    {
      code: "time/hyper",
      name: "Fast Forward",
      description: "The whole climb speeds up frantically",
      category: "Time",
      fields: [
        choice("scale", "2", [
          { label: "Fast", value: "1.5" },
          { label: "Faster", value: "2" },
          { label: "Ludicrous", value: "3" },
        ]),
        duration("8"),
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.timeDilation > before.timeDilation || after.queues.total > 0",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The whole world speeds up and Hank scrambles.",
        streamerSensitive: true,
      },
    },

    // ---- World ----
    {
      code: "world/boulder-rain",
      name: "Boulder Rain",
      description: "The game's own boulder spawner dumps rocks down the course",
      category: "Hazards",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.world.boulders !== undefined && after.world.boulders.spawned > 0",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Rocks rain down the mountain around Hank.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/wind",
      name: "Gale",
      description: "A gale shoves Hank sideways for a few seconds",
      category: "Hazards",
      fields: [duration("8")],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.windToAdd.x !== before.player.windToAdd.x" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A gale shoves Hank sideways off the path.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/ice",
      name: "Ice Rink",
      description: "Hank's feet turn to ice for a few seconds",
      category: "Hazards",
      fields: [duration("8")],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.onIce === true" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every surface turns to ice under Hank.",
        streamerSensitive: true,
      },
    },

    // ---- Audio ----
    {
      code: "audio/music",
      name: "Next Track",
      description: "Skip to the next background music track",
      category: "Audio",
      fields: [],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "after.player.currentTrack !== before.player.currentTrack" },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The background track switches.",
        streamerSensitive: false,
      },
    },
    {
      code: "audio/whoosh",
      name: "Whoosh",
      description: "A wind whoosh plays",
      category: "Audio",
      fields: [],
      enabled: true,
      verify: { kind: "state-diff", settleMs: 500, assert: "typeof after.world.whoosh === 'object'" },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "A wind whoosh punctuates the climb.",
        streamerSensitive: false,
      },
    },

    // ---- Game ----
    {
      code: "game/timer",
      name: "Reset Game Timer",
      description: "Freeze Hank and count down to a full game reset unless someone saves him",
      category: "Game",
      fields: [{ name: "seconds", type: "number", defaultValue: "60", exampleValue: "30" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 800,
        assert: "after.saveMe !== undefined && after.saveMe.locked === true",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "SAVE ME? counts down in huge text while Hank is frozen.",
        streamerSensitive: true,
      },
    },
    {
      code: "game/save",
      name: "Reset Game Save",
      description: "Cancel the countdown, save the run and let Hank play on",
      category: "Game",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 800,
        assert: "after.saveMe === undefined || after.saveMe.locked ~= true",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "GAME SAVED! flashes up and Hank is released.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/reset",
      name: "Reset Game",
      description: "Wipe checkpoints and saves and start a fresh run",
      category: "Game",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        // MovePlayerToTownSquare runs the game's own respawn path, which bumps the counter to 1.
        assert: "after.player.highestRespawnPoint === 0 && after.player.respawnCounter <= 1",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The run is wiped and Hank restarts from the very beginning.",
        streamerSensitive: true,
      },
    },

    // ---- Checkpoints ----
    {
      code: "checkpoint/respawn",
      name: "Back to Checkpoint",
      description: "Snap Hank back to the checkpoint he earned",
      category: "Checkpoints",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 800,
        assert: "after.player.respawnCounter > before.player.respawnCounter",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Hank snaps back to the last checkpoint.",
        streamerSensitive: true,
      },
    },
    {
      code: "checkpoint/back",
      name: "Checkpoint Back",
      description: "Send Hank one checkpoint down the mountain",
      category: "Checkpoints",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 800,
        assert: "after.player.respawnCounter > before.player.respawnCounter",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Hank is thrown back one checkpoint down the mountain.",
        streamerSensitive: true,
      },
    },
    {
      code: "checkpoint/forward",
      name: "Checkpoint Forward",
      description: "Move Hank one checkpoint up the mountain (R respawns him there until he earns another)",
      category: "Checkpoints",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 800,
        assert: "after.player.respawnCounter > before.player.respawnCounter",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "Hank is lifted one checkpoint up the mountain — and that is where he respawns now.",
        streamerSensitive: true,
      },
    },
  ],
};

export default manifest;
