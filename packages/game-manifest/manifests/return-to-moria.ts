import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Design, Field, GameManifest, HandlerSource, Verify } from "../src/schema";

// Handlers live in the HOT-SWAPPABLE moria_handlers.lua (main.lua is the stable bridge + /api/state
// snapshot). handlerSources must point at the file holding the `handlers["..."]` literals.
const LUA_HANDLERS = "games/unreal/Return-to-Moria/lua/moria_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

type SliderFieldOptions = {
  name: string;
  label: string;
  defaultValue: number;
  minimum: number;
  maximum: number;
  step: number;
  suffix?: string;
};

const sliderField = ({ name, label, defaultValue, minimum, maximum, step, suffix }: SliderFieldOptions): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step,
  ui: { control: "slider", ...(suffix ? { suffix } : {}) },
});
const durationField = (defaultSeconds: number, minimum: number, maximum: number, step = 1): Field =>
  sliderField({
    name: "duration",
    label: "Duration (seconds)",
    defaultValue: defaultSeconds,
    minimum,
    maximum,
    step,
    suffix: "seconds",
  });

const attributionField: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  options: [
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
    { label: "Hidden", value: "hidden" },
  ],
  ui: { control: "segmented" },
};

const effectCommand = ({
  code,
  name,
  description,
  category,
  fields = [],
  verify,
  design,
  enabled = true,
}: {
  code: string;
  name: string;
  description: string;
  category: string;
  fields?: Field[];
  verify: Verify;
  design: Design;
  enabled?: boolean;
}): Command => ({
  code,
  name,
  description,
  category,
  fields: [...fields, attributionField],
  enabled,
  verify,
  design,
});

/**
 * The Lord of the Rings: Return to Moria (Free Range Games, UE4) — UE4SS Lua mod with
 * HMAC-signed HTTP on 127.0.0.1:6103.
 *
 * The experimental channel is required: stable v3.0.1 corrupts the trademark character in
 * Steam's install path while loading Lua scripts. Experimental build 1021 (commit 1c1a1497) was
 * proven through the ordinary Unicode path on 2026-08-11, so customers need no ASCII junction.
 *
 * Thirty-four live-proven commands are public. Drums in the Deep remains disabled.
 * The blocked FOV experiments remain documented in games/unreal/Return-to-Moria/docs/event-design.md
 * and intentionally absent from the manifest.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "return-to-moria",
  gameId: "game-return-to-moria",
  name: "Return to Moria",
  engine: "unreal",
  steamAppId: "2933130",
  mod: {
    stagingAutopublish: true,
    port: 6103,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("player"),
      luaHandlerSource("horde"),
      luaHandlerSource("physics"),
      luaHandlerSource("time"),
      luaHandlerSource("camera"),
      luaHandlerSource("screen"),
      luaHandlerSource("emotes"),
      luaHandlerSource("allies"),
      luaHandlerSource("enemies"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    ipcChannels: ["return-to-moria:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6103,
    binariesPath: "Moria/Binaries/Win64",
    exeName: "Moria-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: [
    {
      code: "player/launch",
      name: "Launch",
      description: "Pop the dwarf into the air with a bounded upward force.",
      category: "Chaos",
      fields: [
        sliderField({ name: "force", label: "Force", defaultValue: 600, minimum: 250, maximum: 1000, step: 50 }),
        attributionField,
      ],
      enabled: true,
      // Visually proven in-world at force 500 through the full reload/fire loop (2026-07-22).
      // Position isn't in the /api/state snapshot yet; exposing pawn Z would let this graduate
      // to state-diff.
      verify: { kind: "visual", hint: "The dwarf is popped upward and must recover" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The dwarf is popped upward and must recover.",
        streamerSensitive: true,
      },
    },
    effectCommand({
      code: "player/heal",
      name: "Heal",
      description: "Restore the dwarf's health.",
      category: "Helpful",
      fields: [sliderField({ name: "amount", label: "Amount", defaultValue: 100, minimum: 1, maximum: 100, step: 5 })],
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The health bar visibly refills.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "player/second_breakfast",
      name: "Second Breakfast",
      description: "Refill health, stamina, energy, and food all at once.",
      category: "Helpful",
      fields: [sliderField({ name: "amount", label: "Amount", defaultValue: 100, minimum: 1, maximum: 100, step: 5 })],
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Every survival meter refills at once.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "emotes/celebrate",
      name: "Celebrate",
      description: "Make the dwarf celebrate.",
      category: "Emotes",
      verify: { kind: "visual", hint: "The dwarf visibly performs the Celebrate emote" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The dwarf stops to celebrate.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "emotes/greet",
      name: "Greet",
      description: "Make the dwarf greet everyone nearby.",
      category: "Emotes",
      verify: { kind: "visual", hint: "The dwarf visibly performs the Greet emote" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The dwarf stops to greet everyone nearby.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "emotes/dance",
      name: "Dance",
      description: "Make the dwarf perform a dance.",
      category: "Emotes",
      verify: { kind: "visual", hint: "The dwarf visibly performs the Dance emote" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The dwarf breaks into a dance.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "emotes/wildcard",
      name: "Wildcard",
      description: "Trigger the dwarf's wildcard emote.",
      category: "Emotes",
      verify: { kind: "visual", hint: "The dwarf visibly performs the Wildcard emote" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The dwarf performs their wildcard emote.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "player/ghost",
      name: "Ghost Mode",
      description: "Make enemies ignore the dwarf for a short time.",
      category: "Helpful",
      fields: [durationField(8, 3, 30)],
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The Shadow passes over and enemies ignore the streamer.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "horde/drums",
      name: "Drums in the Deep",
      description: "Sound the drums and summon a horde.",
      category: "Chaos",
      enabled: false,
      verify: {
        kind: "state-diff",
        assert: "after.world.hordeActive === true && before.world.hordeActive !== true",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Drums sound in the deep and a horde attacks.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/warp",
      name: "Warp",
      description: "Yank the dwarf in a random direction.",
      category: "Chaos",
      fields: [
        sliderField({
          name: "distance",
          label: "Distance (metres)",
          defaultValue: 10,
          minimum: 5,
          maximum: 20,
          step: 1,
          suffix: "metres",
        }),
      ],
      verify: {
        kind: "state-diff",
        assert:
          "after.position.x !== before.position.x || after.position.y !== before.position.y || after.position.z !== before.position.z",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The dwarf is yanked several metres in a random direction.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/speed_boost",
      name: "Speed Boost",
      description: "Make the dwarf run faster while the rest of Moria stays normal.",
      category: "Movement",
      fields: [durationField(30, 5, 60)],
      verify: { kind: "state-diff", assert: "after.player.moveSpeedScale > before.player.moveSpeedScale" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The dwarf sprints like the wind.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "player/slow",
      name: "Heavy Boots",
      description: "Make every step feel like a trudge.",
      category: "Movement",
      fields: [durationField(20, 5, 60)],
      verify: { kind: "state-diff", assert: "after.player.moveSpeedScale < before.player.moveSpeedScale" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Heavy boots turn every step into a trudge.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "player/super_jump",
      name: "Super Jump",
      description: "Launch into powerful high jumps, then fall at normal speed.",
      category: "Movement",
      fields: [
        durationField(20, 5, 60),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 2,
          minimum: 1.2,
          maximum: 4,
          step: 0.1,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.movement.jumpZVelocity > before.movement.jumpZVelocity" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The dwarf bounds through Moria in enormous leaps.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "physics/low_gravity",
      name: "Moon Gravity",
      description: "Float through the air and fall slowly; jump power stays normal.",
      category: "Physics",
      fields: [
        durationField(20, 5, 60),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 0.5,
          minimum: 0.25,
          maximum: 0.8,
          step: 0.05,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.movement.gravityScale < before.movement.gravityScale" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Falls become floaty and every leap drifts.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "physics/high_gravity",
      name: "High Gravity",
      description: "Make the dwarf slam down hard.",
      category: "Physics",
      fields: [
        durationField(15, 5, 60),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 2.25,
          minimum: 1.1,
          maximum: 5,
          step: 0.05,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.movement.gravityScale > before.movement.gravityScale" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The dwarf and every jump slam down hard.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "physics/reverse_gravity",
      name: "Reverse Gravity",
      description: "Send the dwarf floating toward the ceiling with inverted jumps.",
      category: "Physics",
      fields: [
        durationField(5, 2, 30),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 1,
          minimum: 0.25,
          maximum: 2,
          step: 0.05,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.movement.gravityScale < 0" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The dwarf falls toward the ceiling and jumps farther upward.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/shove",
      name: "Shove",
      description: "Shove the dwarf sideways in the middle of a task.",
      category: "Chaos",
      fields: [
        sliderField({ name: "force", label: "Force", defaultValue: 600, minimum: 250, maximum: 1200, step: 50 }),
      ],
      verify: {
        kind: "state-diff",
        assert:
          "after.position.x !== before.position.x || after.position.y !== before.position.y || after.position.z !== before.position.z",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The dwarf is shoved sideways in the middle of a task.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/freeze",
      name: "Freeze",
      description: "Turn the dwarf stone-stiff and unable to move.",
      category: "Movement",
      fields: [durationField(6, 1, 20)],
      verify: {
        kind: "state-diff",
        settleMs: 100,
        assert:
          "after.inputDisabled === true && after.moveInputIgnored === true && after.lookInputIgnored === true && before.moveInputIgnored !== true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The dwarf turns stone-stiff and cannot move.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "time/slow_motion",
      name: "Slow Motion",
      description: "Drop the whole world into dramatic slow motion.",
      category: "Time",
      fields: [
        durationField(6, 2, 15),
        sliderField({
          name: "scale",
          label: "Time scale",
          defaultValue: 0.35,
          minimum: 0.15,
          maximum: 0.8,
          step: 0.05,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.world.timeDilation < before.world.timeDilation" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole world drops into dramatic slow motion.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "time/hyper",
      name: "Fast Forward",
      description: "Speed up the dwarf, enemies, animations, and physics together.",
      category: "Time",
      fields: [
        durationField(8, 2, 15),
        sliderField({
          name: "scale",
          label: "Time scale",
          defaultValue: 1.6,
          minimum: 1.1,
          maximum: 2,
          step: 0.05,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.world.timeDilation > before.world.timeDilation" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole world runs at frantic double speed.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "camera/upside_down",
      name: "Upside Down",
      description: "Roll the whole view upside down.",
      category: "Camera",
      fields: [durationField(8, 3, 20)],
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The whole view rolls upside down.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "camera/drunk",
      name: "Drunk Camera",
      description: "Sway the camera like the dwarf drank too much mead.",
      category: "Camera",
      fields: [
        durationField(8, 3, 20),
        sliderField({
          name: "intensity",
          label: "Intensity",
          defaultValue: 1,
          minimum: 0.5,
          maximum: 3,
          step: 0.1,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The camera sways like the dwarf drank too much mead.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "camera/spin",
      name: "Camera Spin",
      description: "Whip the view around in dizzying circles.",
      category: "Camera",
      fields: [
        durationField(3, 1, 8),
        sliderField({
          name: "intensity",
          label: "Intensity",
          defaultValue: 1,
          minimum: 0.5,
          maximum: 3,
          step: 0.1,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The view whips around in dizzying circles.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "screen/blackout",
      name: "Blackout",
      description: "Put out the torches and plunge the view into darkness.",
      category: "Camera",
      fields: [
        durationField(5, 2, 10),
        sliderField({
          name: "opacity",
          label: "Opacity",
          defaultValue: 0.96,
          minimum: 0.5,
          maximum: 1,
          step: 0.01,
        }),
      ],
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The torches go out and the view falls into near-total darkness.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/shrink",
      name: "Shrink",
      description: "Make the dwarf truly tiny for a short time.",
      category: "Size",
      fields: [
        durationField(20, 5, 60),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 0.4,
          minimum: 0.1,
          maximum: 0.9,
          step: 0.1,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.scale < before.scale" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer becomes a truly tiny dwarf.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/grow",
      name: "Grow",
      description: "Make the dwarf the size of a troll for a short time.",
      category: "Size",
      fields: [
        durationField(20, 5, 60),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 2,
          minimum: 1.1,
          maximum: 4,
          step: 0.1,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "state-diff", assert: "after.scale > before.scale" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The dwarf grows to the size of a troll.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/bobblehead",
      name: "Bobblehead",
      description: "Give the dwarf an enormous head for a short time.",
      category: "Size",
      fields: [
        durationField(20, 5, 45),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 2,
          minimum: 1.25,
          maximum: 2.5,
          step: 0.05,
          suffix: "\u00d7",
        }),
      ],
      verify: { kind: "visual", hint: "The dwarf's head, hair, beard, and hat visibly enlarge" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The dwarf becomes a walking bobblehead.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "player/trip",
      name: "Trip",
      description: "Make the dwarf ragdoll and tumble.",
      category: "Chaos",
      verify: { kind: "visual", hint: "The dwarf visibly ragdolls, then recovers after about 1.5 seconds" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The dwarf suddenly trips and tumbles to the ground.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "allies/bodyguard",
      name: "Temporary Bodyguard",
      description: "Summon combat-ready tamed trolls to follow and protect the streamer.",
      category: "Helpful",
      fields: [
        durationField(30, 10, 90),
        sliderField({ name: "count", label: "Count", defaultValue: 1, minimum: 1, maximum: 3, step: 1 }),
      ],
      verify: { kind: "visual", hint: "Tamed troll bodyguards follow, fight nearby hostiles, and depart on timeout" },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "Tamed trolls arrive and defend the streamer.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "enemies/rat_attack",
      name: "Rat Pack",
      description: "Spawn a pack of rats near the dwarf.",
      category: "Chaos",
      fields: [sliderField({ name: "count", label: "Count", defaultValue: 1, minimum: 1, maximum: 10, step: 1 })],
      verify: { kind: "visual", hint: "The requested number of rats visibly spawn near the dwarf" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A pack of rats scurries into the streamer's path.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "enemies/goblin_ambush",
      name: "Goblin Ambush",
      description: "Spawn three goblins near the dwarf temporarily.",
      category: "Chaos",
      fields: [durationField(15, 10, 60)],
      verify: { kind: "visual", hint: "Three goblins spawn near the dwarf and despawn when the timer expires" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Three goblins arrive to ambush the streamer.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "enemies/troll_trouble",
      name: "Troll Trouble",
      description: "Spawn a troll near the dwarf temporarily.",
      category: "Chaos",
      fields: [durationField(15, 10, 60)],
      verify: { kind: "visual", hint: "A troll spawns near the dwarf and despawns when the timer expires" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A troll arrives to ruin the streamer's plans.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "enemies/shrink",
      name: "Small Enemies",
      description: "Shrink nearby enemies for a short time.",
      category: "Size",
      fields: [
        durationField(20, 5, 45),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 0.5,
          minimum: 0.25,
          maximum: 0.75,
          step: 0.05,
          suffix: "\u00d7",
        }),
        sliderField({
          name: "radius",
          label: "Radius",
          defaultValue: 25,
          minimum: 8,
          maximum: 40,
          step: 1,
          suffix: "metres",
        }),
      ],
      verify: { kind: "visual", hint: "Nearby hostile creatures visibly shrink for the configured duration" },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Nearby enemies become comically small.",
        streamerSensitive: false,
      },
    }),
    effectCommand({
      code: "enemies/grow",
      name: "Giant Enemies",
      description: "Grow nearby enemies for a short time.",
      category: "Size",
      fields: [
        durationField(20, 5, 45),
        sliderField({
          name: "multiplier",
          label: "Multiplier",
          defaultValue: 1.75,
          minimum: 1.25,
          maximum: 2.5,
          step: 0.05,
          suffix: "\u00d7",
        }),
        sliderField({
          name: "radius",
          label: "Radius",
          defaultValue: 25,
          minimum: 8,
          maximum: 40,
          step: 1,
          suffix: "metres",
        }),
      ],
      verify: { kind: "visual", hint: "Nearby hostile creatures visibly grow for the configured duration" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Nearby enemies grow to terrifying size.",
        streamerSensitive: true,
      },
    }),
    effectCommand({
      code: "enemies/freeze",
      name: "Frozen Enemies",
      description: "Freeze nearby enemies in place for a short time.",
      category: "Helpful",
      fields: [
        durationField(5, 2, 8),
        sliderField({
          name: "radius",
          label: "Radius",
          defaultValue: 25,
          minimum: 8,
          maximum: 40,
          step: 1,
          suffix: "metres",
        }),
      ],
      verify: { kind: "visual", hint: "Nearby hostile creatures visibly stop moving until the timer expires" },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Nearby enemies freeze solid while the streamer escapes or attacks.",
        streamerSensitive: false,
      },
    }),
  ],
};

export default manifest;
