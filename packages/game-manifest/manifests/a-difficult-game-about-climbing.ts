import type { GameManifest } from "../src/schema";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "a-difficult-game-about-climbing",
  gameId: "54e6bac6-d6da-4908-a9f8-39d2e433154e",
  name: "A Difficult Game About Climbing",
  engine: "unity",
  steamAppId: "2497920",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: false,
    handlerSources: [
      {
        // All 18 effects register as RegisterTimed/RegisterInstant("effect/<id>", ...) in EffectModule.cs.
        // (The bare `case "<id>":` lines in Chaos/EffectExecutor.cs are the internal executor switch, not
        // the wire dispatch keys, so we anchor on the Register* calls instead.)
        path: "games/unity/A Difficult Game About Climbing/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "effect/",
        pattern: 'Register(?:Timed|Instant)\\("effect\\/([a-z0-9_]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  commands: [
    // ---- Body ----
    {
      code: "effect/spin_player",
      name: "Spin Player",
      description: "Spins the climber body",
      category: "Body",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Camera ----
    {
      code: "effect/camera_flip",
      name: "Camera Flip",
      description: "Upside-down camera and input",
      category: "Camera",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/camera_spin",
      name: "Camera Spin",
      description: "Spins camera continuously",
      category: "Camera",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Controls ----
    {
      code: "effect/disable_left_arm",
      name: "Disable Left Arm",
      description: "Left arm stops responding",
      category: "Controls",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/disable_right_arm",
      name: "Disable Right Arm",
      description: "Right arm stops responding",
      category: "Controls",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/fast_mouse",
      name: "Fast Mouse",
      description: "Mouse speed triples",
      category: "Controls",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/invert_controls",
      name: "Invert Controls",
      description: "Mouse axes invert",
      category: "Controls",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/slow_mouse",
      name: "Slow Mouse",
      description: "Mouse speed slows",
      category: "Controls",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Gravity ----
    {
      code: "effect/anti_gravity",
      name: "Anti-Gravity",
      description: "Float with no downward pull",
      category: "Gravity",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/reverse_gravity",
      name: "Reverse Gravity",
      description: "Gentle upward pull",
      category: "Gravity",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Grip & Pull ----
    {
      code: "effect/boost_pull",
      name: "Boost Pull",
      description: "Arms pull harder",
      category: "Grip & Pull",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/slippery_hands",
      name: "Slippery Hands",
      description: "Grip friction drops",
      category: "Grip & Pull",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/super_grip",
      name: "Super Grip",
      description: "Grip friction boosts",
      category: "Grip & Pull",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Instant Chaos ----
    {
      code: "effect/force_release",
      name: "Butter Fingers",
      description: "Both hands let go",
      category: "Instant Chaos",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/teleport_down",
      name: "Teleport Down",
      description: "Drops player downward",
      category: "Instant Chaos",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "effect/yeet",
      name: "Yeet",
      description: "Random launch impulse",
      category: "Instant Chaos",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Time ----
    {
      code: "effect/slow_motion",
      name: "Slow Motion",
      description: "World runs at 10% speed",
      category: "Time",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Visual ----
    {
      code: "effect/fog_blindness",
      name: "Screen Darkness",
      description: "Darkens the whole screen",
      category: "Visual",
      fields: [{ name: "time", type: "number", defaultValue: "10", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
  ],
};

export default manifest;
