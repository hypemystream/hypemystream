import type { GameManifest } from "../src/schema";

const MOD_PATH = "games/unity/Driving Is Hard/src/EmbeddedServer.Mod/EffectModule.cs";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "driving-is-hard",
  gameId: "game-driving-is-hard",
  name: "Driving Is Hard",
  engine: "unity",
  steamAppId: "3175860",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: MOD_PATH,
        prefix: "checkpoint/",
        pattern: 'RegisterCommand\\("checkpoint\\/(back|forward|respawn)"',
      },
      {
        path: MOD_PATH,
        prefix: "car/",
        pattern: 'RegisterCommand\\("car\\/(jump|boost|boost-backward|move-left|move-right)"',
      },
      {
        path: MOD_PATH,
        prefix: "wheels/",
        pattern: 'RegisterCommand\\("wheels\\/(lock|pop-tire)"',
      },
      {
        path: MOD_PATH,
        prefix: "controls/",
        pattern: 'RegisterCommand\\("controls\\/(freeze|invert-keyboard|invert-mouse|invert-both)"',
      },
      {
        path: MOD_PATH,
        prefix: "chaos/",
        pattern: 'RegisterCommand\\("chaos\\/(launch|flip)"',
      },
      {
        path: MOD_PATH,
        prefix: "gravity/",
        pattern: 'RegisterCommand\\("gravity\\/(sticky)"',
      },
      {
        path: MOD_PATH,
        prefix: "camera/",
        pattern: 'RegisterCommand\\("camera\\/(upside-down|screen-spin)"',
      },
      {
        path: MOD_PATH,
        prefix: "game/",
        pattern: 'RegisterCommand\\("game\\/(reset-run|reset-timer|reset-save)"',
      },
      {
        path: MOD_PATH,
        prefix: "cosmetics/",
        pattern: 'RegisterCommand\\("cosmetics\\/(random-vehicle|random-outfit)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:3175860",
    ipcChannels: ["driving-is-hard:status"],
  },
  commands: [
    {
      code: "checkpoint/back",
      name: "Back One Checkpoint",
      description: "Move back one checkpoint and keep it as the active respawn point.",
      category: "Checkpoint",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert:
          "after.checkpointMoves > before.checkpointMoves && after.lastCheckpointTarget < before.physicalCheckpointIndex",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The bathtub snaps back exactly one checkpoint.",
        streamerSensitive: true,
      },
    },
    {
      code: "checkpoint/forward",
      name: "Forward One Checkpoint",
      description: "Advance the bathtub one checkpoint, including checkpoints not reached through play.",
      category: "Checkpoint",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        // The preceding back command keeps sequential verification away from
        // the final-checkpoint boundary while this command advances one step.
        assert:
          "after.checkpointMoves > before.checkpointMoves && after.lastCheckpointTarget > before.physicalCheckpointIndex",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The bathtub advances one checkpoint, even if the streamer has not reached it yet.",
        streamerSensitive: true,
      },
    },
    {
      code: "checkpoint/respawn",
      name: "Respawn",
      description: "Return the bathtub to the active checkpoint selected by play or checkpoint events.",
      category: "Checkpoint",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.respawnCount > before.respawnCount",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The bathtub snaps back to the streamer's current checkpoint.",
        streamerSensitive: true,
      },
    },
    {
      code: "car/jump",
      name: "Jump",
      description: "Make the bathtub perform its native jump.",
      category: "Car",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.jumpCount > before.jumpCount",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The bathtub performs its native jump immediately.",
        streamerSensitive: false,
      },
    },
    {
      code: "car/boost",
      name: "Forward Boost",
      description: "Surge the bathtub forward in its current facing direction.",
      category: "Car",
      fields: [{ name: "strength", type: "number", defaultValue: "5", exampleValue: "2" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.boostCount > before.boostCount",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The bathtub surges forward in its current facing direction.",
        streamerSensitive: false,
      },
    },
    {
      code: "car/boost-backward",
      name: "Backwards Boost",
      description:
        "Replace forward momentum with a guaranteed backward blast relative to the bathtub's facing direction.",
      category: "Car",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "5",
          options: [
            { label: "Gentle", value: "2" },
            { label: "Medium", value: "5" },
            { label: "Strong", value: "8" },
            { label: "Maximum", value: "12" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.backwardBoostCount > before.backwardBoostCount",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The bathtub is blasted backward in its local direction.",
        streamerSensitive: false,
      },
    },
    {
      code: "car/move-left",
      name: "Move Car Left",
      description: "Shove the bathtub left with selectable strength.",
      category: "Car",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "3",
          options: [
            { label: "Gentle", value: "1" },
            { label: "Medium", value: "3" },
            { label: "Strong", value: "6" },
            { label: "Maximum", value: "10" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.leftMoveCount > before.leftMoveCount",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The bathtub is shoved left relative to where it faces.",
        streamerSensitive: false,
      },
    },
    {
      code: "car/move-right",
      name: "Move Car Right",
      description: "Shove the bathtub right with selectable strength.",
      category: "Car",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "3",
          options: [
            { label: "Gentle", value: "1" },
            { label: "Medium", value: "3" },
            { label: "Strong", value: "6" },
            { label: "Maximum", value: "10" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.rightMoveCount > before.rightMoveCount",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The bathtub is shoved right relative to where it faces.",
        streamerSensitive: false,
      },
    },
    {
      code: "wheels/lock",
      name: "Lock Wheels",
      description: "Pause all wheel force briefly. Repeated triggers add their durations.",
      category: "Car",
      fields: [{ name: "duration", type: "number", defaultValue: "3", exampleValue: "1", maximum: 120 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.wheelLockCount > before.wheelLockCount",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The wheels stop driving briefly and the bathtub coasts or slides.",
        streamerSensitive: false,
      },
    },
    {
      code: "wheels/pop-tire",
      name: "Brake Random Wheel",
      description:
        "Temporarily remove drive force from one random wheel. Repeated triggers extend that wheel's brake time.",
      category: "Car",
      fields: [{ name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.popTireCount > before.popTireCount && after.lastPoppedWheelIndex >= 0",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "One random wheel is braked and makes the bathtub handle unevenly.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/freeze",
      name: "Freeze Controls",
      description: "Stop the bathtub responding temporarily. Repeated triggers add their durations.",
      category: "Controls",
      fields: [{ name: "duration", type: "number", defaultValue: "2", exampleValue: "1", maximum: 120 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.freezeCount > before.freezeCount",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The bathtub stops responding for a brief beat.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/invert-keyboard",
      name: "Invert Keyboard Controls",
      description: "Reverse keyboard steering and throttle temporarily. Repeated triggers add their durations.",
      category: "Controls",
      fields: [{ name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.keyboardInvertCount > before.keyboardInvertCount",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "Keyboard steering and throttle work in the opposite direction temporarily.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/invert-mouse",
      name: "Invert Mouse",
      description: "Reverse mouse camera movement temporarily. Repeated triggers add their durations.",
      category: "Controls",
      fields: [{ name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.mouseInvertCount > before.mouseInvertCount",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "Mouse camera movement works in the opposite direction temporarily.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/invert-both",
      name: "Invert Keyboard + Mouse",
      description:
        "Reverse keyboard driving and mouse camera movement together. Repeated triggers add time to both timelines.",
      category: "Controls",
      fields: [{ name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.bothInvertCount > before.bothInvertCount && after.keyboardInvertActive && after.mouseInvertActive",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "Keyboard driving and mouse camera movement both reverse temporarily.",
        streamerSensitive: false,
      },
    },
    {
      code: "chaos/launch",
      name: "Rocket Boost",
      description: "Yeet the bathtub straight upward with variable rocket strength.",
      category: "Chaos",
      fields: [{ name: "strength", type: "number", defaultValue: "8", minimum: 3, maximum: 20, step: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.launchCount > before.launchCount",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The whole bathtub rockets straight upward.",
        streamerSensitive: true,
      },
    },
    {
      code: "gravity/sticky",
      name: "Sticky Gravity",
      description: "Pull the bathtub hard toward the ground temporarily. Repeated triggers add their durations.",
      category: "Chaos",
      fields: [
        { name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 },
        { name: "strength", type: "number", defaultValue: "20", minimum: 5, maximum: 40, step: 5 },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.stickyGravityCount > before.stickyGravityCount",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The bathtub is pulled heavily toward every surface below it.",
        streamerSensitive: false,
      },
    },
    {
      code: "chaos/flip",
      name: "Flip",
      description: "Reliably flip the bathtub with the game's three-pulse native flip sequence.",
      category: "Chaos",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.flipCount > before.flipCount",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The bathtub visibly rolls from the native flip action.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/upside-down",
      name: "Upside Down Game",
      description: "Rotate the view upside down. It stacks with itself and queues behind Screen Spin.",
      category: "Camera",
      fields: [{ name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.upsideDownCount > before.upsideDownCount",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The entire game view flips upside down temporarily.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/screen-spin",
      name: "Screen Spin",
      description: "Continuously rotate the view. It stacks with itself and queues behind Upside Down.",
      category: "Camera",
      fields: [
        { name: "duration", type: "number", defaultValue: "5", minimum: 1, maximum: 120, step: 1 },
        {
          name: "speed",
          type: "select",
          defaultValue: "180",
          options: [
            { label: "Slow", value: "45" },
            { label: "Medium", value: "90" },
            { label: "Fast", value: "180" },
            { label: "Wild", value: "360" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.screenSpinCount > before.screenSpinCount",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The entire game view continuously spins around the bathtub.",
        streamerSensitive: false,
      },
    },
    {
      code: "cosmetics/random-vehicle",
      name: "Random Vehicle Design",
      description:
        "Randomize the body, wheels, spoiler, exhaust and parachute using the full cosmetic catalog, including locked designs.",
      category: "Cosmetics",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert:
          "after.randomVehicleDesignCount > before.randomVehicleDesignCount && after.lastRandomVehicleDesignError === ''",
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The bathtub gets a completely random design, including normally locked parts.",
        streamerSensitive: false,
      },
    },
    {
      code: "cosmetics/random-outfit",
      name: "Random Player Outfit",
      description:
        "Randomize the driver's outfit and head accessory using the full cosmetic catalog, including locked items.",
      category: "Cosmetics",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert:
          "after.randomPlayerOutfitCount > before.randomPlayerOutfitCount && after.lastRandomPlayerOutfitError === ''",
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The driver gets a random outfit and head accessory, including normally locked items.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/reset-run",
      name: "Reset Run",
      description: "Clear checkpoint knowledge and restart from the beginning like a fresh run.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.resetRunCount > before.resetRunCount",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The run restarts from the beginning with checkpoint knowledge cleared.",
        streamerSensitive: true,
      },
    },
    {
      code: "game/reset-timer",
      name: "Reset Game Timer",
      description:
        "Shows a big SAVE THE RUN? countdown. At zero the run restarts from the beginning, unless someone sends Reset Game Save first.",
      category: "Game Resets",
      fields: [
        {
          name: "seconds",
          label: "Countdown (seconds)",
          type: "number",
          defaultValue: "60",
          exampleValue: "60",
          minimum: 10,
          maximum: 600,
          step: 1,
          ui: { control: "slider", suffix: "seconds" },
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.resetCountdownActive === true && after.resetSecondsRemaining > 0",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing:
          "A SAVE THE RUN? countdown fills the top of the screen; chat has until zero to save it or the tub goes down the drain.",
        streamerSensitive: true,
      },
    },
    {
      code: "game/reset-save",
      name: "Reset Game Save",
      description:
        "Cancels a running reset countdown and saves checkpoint progress. With no countdown running it just saves.",
      category: "Game Resets",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.resetCountdownActive === false && after.resetSaveCount > before.resetSaveCount",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "RUN SAVED! The countdown stops and the climb carries on.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
