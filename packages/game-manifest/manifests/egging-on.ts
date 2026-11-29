import type { GameManifest } from "../src/schema";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "egging-on",
  gameId: "714b81e6-978e-4b4e-9962-131726991a5f",
  name: "Egging On",
  engine: "unity",
  steamAppId: "2897610",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: false,
    handlerSources: [
      {
        path: "games/unity/Egging On/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "player/",
        pattern: 'RegisterPost\\("/api/player/([a-z_]+)"',
      },
      {
        path: "games/unity/Egging On/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "controls/",
        pattern: 'RegisterPost\\("/api/controls/([a-z_]+)"',
      },
      {
        path: "games/unity/Egging On/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "camera/",
        // wide_angle is a pure alias route to high_fov; the manifest only exposes the 3 canonical
        // camera commands, so allowlist them to keep T2 orphan-free (see issue #538 / #536 readiness).
        pattern: 'RegisterPost\\("/api/camera/(high_fov|low_fov|upside_down)"',
      },
      {
        path: "games/unity/Egging On/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "physics/",
        pattern: 'RegisterPost\\("/api/physics/([a-z_]+)"',
      },
      {
        path: "games/unity/Egging On/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "egg/",
        pattern: 'RegisterPost\\("/api/egg/([a-z_]+)"',
      },
      {
        path: "games/unity/Egging On/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "world/",
        pattern: 'RegisterPost\\("/api/world/([a-z_]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:2897610",
    ipcChannels: ["egging-on:status"],
  },
  commands: [
    {
      code: "player/jump",
      name: "Jump",
      description: "Launch the egg upward with a controllable impulse.",
      category: "Player",
      fields: [{ name: "strength", type: "number", defaultValue: "4.5", exampleValue: "8" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime jump was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg springs upward immediately.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/yeet",
      name: "Yeet",
      description: "Blast the egg sideways with a selectable force.",
      category: "Player",
      fields: [
        {
          name: "force",
          type: "select",
          defaultValue: "8",
          options: [
            { label: "Gentle", value: "5" },
            { label: "Medium", value: "8" },
            { label: "Wild", value: "12" },
            { label: "Maximum", value: "18" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime yeet was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The egg is blasted sideways with a small upward pop.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/move_left",
      name: "Left Movement",
      description: "Push the egg left with a selectable strength.",
      category: "Player",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "5",
          options: [
            { label: "Nudge", value: "3" },
            { label: "Push", value: "5" },
            { label: "Shove", value: "8" },
            { label: "Launch", value: "12" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime move_left was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg is shoved left from the player's current view.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/move_right",
      name: "Right Movement",
      description: "Push the egg right with a selectable strength.",
      category: "Player",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "5",
          options: [
            { label: "Nudge", value: "3" },
            { label: "Push", value: "5" },
            { label: "Shove", value: "8" },
            { label: "Launch", value: "12" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime move_right was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg is shoved right from the player's current view.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/move_forward",
      name: "Forward Movement",
      description: "Push the egg forward with a selectable strength.",
      category: "Player",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "5",
          options: [
            { label: "Nudge", value: "3" },
            { label: "Push", value: "5" },
            { label: "Shove", value: "8" },
            { label: "Launch", value: "12" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime move_forward was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg is shoved forward from the player's current view.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/move_backward",
      name: "Backward Movement",
      description: "Push the egg backward with a selectable strength.",
      category: "Player",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "5",
          options: [
            { label: "Nudge", value: "3" },
            { label: "Push", value: "5" },
            { label: "Shove", value: "8" },
            { label: "Launch", value: "12" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime move_backward was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg is shoved backward from the player's current view.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/freeze",
      name: "Freeze Egg",
      description: "Freeze the egg in place for a timed duration, even while airborne.",
      category: "Player",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.freezeEggActive === true && after.rigidbodyKinematic === true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The egg locks in place mid-motion while a countdown appears on screen.",
        streamerSensitive: true,
      },
    },
    {
      code: "controls/reverse",
      name: "Reverse Controls",
      description: "Reverse the egg's movement controls for a timed duration.",
      category: "Player",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime reverse controls were verified manually via /api/command.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "Movement controls are reversed and a countdown appears on screen.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/heavy",
      name: "Heavy Egg",
      description: "Make the egg heavy and sluggish for a timed duration.",
      category: "Player",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime heavy egg was verified manually via /api/command.",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The egg becomes heavy and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/high_fov",
      name: "High Field Of View",
      description: "Temporarily widen the game camera field of view.",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime high FOV was verified manually via /api/command.",
      },
      design: {
        intent: "cosmetic",
        intensity: "medium",
        viewerFacing: "The camera shifts into a wide-angle view and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/low_fov",
      name: "Low Field Of View",
      description: "Temporarily narrow the game camera field of view.",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime low FOV was verified manually via /api/command.",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The camera narrows in and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "camera/upside_down",
      name: "Upside Down",
      description: "Flip the game screen upside down for a timed duration.",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime upside-down camera was verified manually via /api/command.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The screen flips upside down and a countdown appears on screen.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/fast",
      name: "Fast Egg",
      description: "Make the egg faster and more responsive for a timed duration.",
      category: "Physics",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime fast egg was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg accelerates and rolls faster while a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "physics/high_jump",
      name: "High Jump",
      description: "Boost jump height for a timed duration.",
      category: "Physics",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime high jump was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg gets a temporary high-jump boost and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "physics/double_jump",
      name: "Double Jump",
      description: "Temporarily grant the retro eggshell's native mid-air double jump.",
      category: "Physics",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.doubleJumpActive === true && after.eggControllerType === 'VoxelEggController'",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The egg gains the retro shell's native double jump while a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "physics/big_egg",
      name: "Big Egg",
      description: "Change the egg size for a timed duration.",
      category: "Physics",
      fields: [
        {
          name: "size",
          type: "select",
          defaultValue: "big",
          options: [
            { label: "Small", value: "small" },
            { label: "Medium", value: "medium" },
            { label: "Big", value: "big" },
            { label: "Huge", value: "huge" },
          ],
        },
        { name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime egg sizing was verified manually via /api/command.",
      },
      design: {
        intent: "cosmetic",
        intensity: "medium",
        viewerFacing: "The egg changes size temporarily and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "physics/high_gravity",
      name: "High Gravity",
      description: "Increase gravity for a timed duration.",
      category: "Physics",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime high gravity was verified manually via /api/command.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The egg is pulled down harder while a countdown appears on screen.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/low_gravity",
      name: "Low Gravity",
      description: "Lower gravity for a timed duration.",
      category: "Physics",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime low gravity was verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The egg floats more lightly while a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "physics/zero_gravity",
      name: "Zero Gravity",
      description: "Turn off gravity so the egg floats upward for a timed duration, then eases safely back down.",
      category: "Physics",
      fields: [
        {
          name: "speed",
          type: "select",
          defaultValue: "medium",
          options: [
            { label: "Float", value: "float" },
            { label: "Slow", value: "slow" },
            { label: "Medium", value: "medium" },
            { label: "Fast", value: "fast" },
          ],
        },
        { name: "seconds", type: "number", defaultValue: "8", exampleValue: "12" },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime zero gravity and the soft landing were verified manually via /api/command.",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing:
          "The egg floats upward at the chosen speed with a countdown, then eases back down without cracking.",
        streamerSensitive: false,
      },
    },
    {
      code: "controls/disable_jump",
      name: "Disable Jump",
      description: "Disable the player's jump input for a timed duration.",
      category: "Player",
      fields: [{ name: "seconds", type: "number", defaultValue: "10", exampleValue: "20" }],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime jump disable was verified manually via /api/command.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The egg cannot jump and a countdown appears on screen.",
        streamerSensitive: true,
      },
    },
    {
      code: "egg/damage",
      name: "Damage Egg",
      description: "Add visible crack damage to the egg.",
      category: "Egg",
      fields: [
        {
          name: "strength",
          type: "select",
          defaultValue: "1",
          options: [
            { label: "Light", value: "0.7" },
            { label: "Medium", value: "1" },
            { label: "Heavy", value: "1.8" },
          ],
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime egg damage was verified manually via /api/command.",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The egg takes crack damage.",
        streamerSensitive: true,
      },
    },
    {
      code: "egg/break",
      name: "Break Egg",
      description: "Break the egg into its cracked yolk state.",
      category: "Egg",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime egg break was verified manually via /api/command.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The egg shell breaks and the player must recover.",
        streamerSensitive: true,
      },
    },
    {
      code: "egg/repair",
      name: "Repair Egg",
      description: "Repair the egg from its broken state.",
      category: "Egg",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime egg repair was verified manually via /api/command.",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The egg begins rebuilding back into its intact shell.",
        streamerSensitive: false,
      },
    },
    {
      code: "egg/color",
      name: "Egg Color",
      description: "Tint the egg a chosen color for a timed duration.",
      category: "Egg",
      fields: [
        {
          name: "color",
          type: "select",
          defaultValue: "red",
          options: [
            { label: "Red", value: "red" },
            { label: "Orange", value: "orange" },
            { label: "Yellow", value: "yellow" },
            { label: "Green", value: "green" },
            { label: "Blue", value: "blue" },
            { label: "Purple", value: "purple" },
            { label: "Pink", value: "pink" },
            { label: "Random", value: "random" },
          ],
        },
        { name: "seconds", type: "number", defaultValue: "20", exampleValue: "30" },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime egg color was verified manually via /api/command.",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The egg's shell tints to the chosen color and a countdown appears on screen.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/clear_shells",
      name: "Clear Broken Eggshells",
      description: "Remove all broken eggshell debris from the level.",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "The handler invokes the game's native Boot.ClearShards action; live runtime cleanup still requires visual verification.",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "All broken eggshell debris disappears from the level.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/delete_save",
      name: "Delete Save",
      description: "Permanently erase the active save's progress and restart from the title screen.",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason: "Destructive command: automated runtime verification must not erase the tester's active save.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "All run progress is erased and the game returns to the title screen.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/next_checkpoint",
      name: "Move To Next Checkpoint",
      description: "Move the egg to the next progress checkpoint.",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime checkpoint movement was verified manually via /api/command.",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The egg is moved forward to the next checkpoint.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/previous_checkpoint",
      name: "Move To Previous Checkpoint",
      description: "Move the egg back to the previous progress checkpoint.",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime previous-checkpoint movement was verified manually via /api/command.",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The egg is moved back to the previous checkpoint.",
        streamerSensitive: true,
      },
    },
    {
      code: "world/send_to_start",
      name: "Send Back To Start",
      description: "Send the egg back to the bottom starting checkpoint.",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason:
          "Egging On currently uses the unsigned Unity localhost command path; runtime send-to-start was verified manually via /api/command.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The egg is sent back to the bottom.",
        streamerSensitive: true,
      },
    },
    // Last on purpose: verify-game fires in order, and anything that moves the egg waits while it is in jail.
    {
      code: "player/jail",
      name: "Jail",
      description:
        "Locks the egg in a giant striped egg cup behind bars: it can wobble and hop but can't roll, jump or crack until the time is up. More Jail adds to the time left, and pushes, jumps and checkpoint moves sent meanwhile wait for the release.",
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
        settleMs: 1500,
        assert: "after.jailGifts > before.jailGifts && after.jailPhase !== 'none'",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing:
          "A giant striped egg cup pops up under the egg, iron bars slam down over it and a JAILED! sign counts down the sentence.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
