import type { Command, Field } from "../../src/schema";
import { count, seconds, select } from "./shared";

/**
 * World (light, view, hazards, creatures, flavour). Handlers: lua/wd_world.lua.
 * Telemetry lives in state.world: lamp (lantern intensity), fov, invY, roll, fog/night/drunk (0..1 fade
 * level while active), shakes, torches, doors, spawns (actors this module spawned), props / prop (Spawn Prop count
 * and last kind), stone (last name), stones (live name stones), dmg.
 */

const number = (
  name: string,
  label: string,
  defaultValue: string,
  minimum: number,
  maximum: number,
  step = 1,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum,
  maximum,
  step,
});

const strength = (defaultValue = "100", minimum = 25, maximum = 200): Field =>
  number("strength", "Strength (%)", defaultValue, minimum, maximum, 5);

/** The timed effect is running and a world telemetry field satisfies `check`. */
const timed = (code: string, check: string, settleMs = 2500): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `after.effects !== undefined && after.effects["${code}"] > 0 && ${check}`,
});

/** The module spawned at least one more actor. */
const spawned = (settleMs = 800): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: "(after.world?.spawns ?? 0) > (before.world?.spawns ?? 0)",
});

export const worldCommands: Command[] = [
  // ---------------------------------------------------------------- light
  {
    code: "world/slime_swarm",
    name: "Slime Swarm",
    description: "Glowing slimes stick to the tunnel walls all around the streamer and light it up for a while.",
    category: "World",
    fields: [count("5", 12), seconds("90", 600)],
    enabled: true,
    verify: spawned(),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "A ring of glowing slimes lights up the tunnel.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/torches",
    name: "Light the Torches",
    description: "Lights every unlit wall torch near the streamer.",
    category: "World",
    fields: [number("radius", "Radius (cm)", "3000", 500, 10000, 100)],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 600, assert: "(after.world?.torches ?? 0) > (before.world?.torches ?? 0)" },
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "Nearby wall torches flare up one after another.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/lights_out",
    name: "Lights Out",
    description: "The streamer's lantern and every glowing slime fade to black, then come back.",
    category: "World",
    fields: [seconds("20", 120)],
    enabled: true,
    verify: timed("world/lights_out", "after.world.lights < 0.5"),
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The tunnel slowly goes pitch dark.",
      streamerSensitive: true,
    },
  },
  {
    code: "world/fog",
    name: "Thick Fog",
    description: "A thick grey haze rolls over the streamer's view.",
    category: "World",
    fields: [seconds("30", 300), number("strength", "Thickness (%)", "80", 20, 100, 5)],
    enabled: true,
    verify: timed("world/fog", "after.world.fog > 0.3"),
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The screen washes out into a pale grey fog.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/night",
    name: "Night Falls",
    description: "Night falls: the sun and sky dim and everything takes on a cold moonlit tint.",
    category: "World",
    fields: [seconds("45", 300)],
    enabled: true,
    verify: timed("world/night", "after.world.night > 0.3", 3000),
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The world turns dark and moonlit blue.",
      streamerSensitive: false,
    },
  },
  // ---------------------------------------------------------------- view
  {
    code: "world/invert_look",
    name: "Inverted Look",
    description: "Flips the streamer's up/down look controls for a while.",
    category: "World",
    fields: [seconds("30", 120)],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 400, assert: "after.world.invY !== before.world.invY" },
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer looks at the floor when they try to look up.",
      streamerSensitive: true,
    },
  },
  {
    code: "world/drunk",
    name: "Drunk Cam",
    description: "The streamer's view slowly sways and tilts like they had one potion too many.",
    category: "World",
    fields: [seconds("30", 120), strength()],
    enabled: true,
    verify: timed("world/drunk", "after.world.drunk > 0.3"),
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The camera rolls and drifts lazily side to side.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/fov",
    name: "Zoom / FOV Punch",
    description: "Warps the streamer's field of view: fish-eye wide, zoomed in, or a slow breathing warp.",
    category: "World",
    fields: [
      seconds("30", 120),
      select("style", "Style", "wide", [
        ["Fish-eye wide", "wide"],
        ["Zoomed in", "zoom"],
        ["Breathing warp", "warp"],
      ]),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 1800, assert: "after.world.fov !== before.world.fov" },
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The view stretches into a fish-eye or zooms right in.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/shake",
    name: "Earthquake",
    description: "The mountain rumbles: falling stones and a violent camera shake.",
    category: "World",
    fields: [number("seconds", "Duration (seconds)", "5", 2, 30), number("scale", "Strength", "1.5", 0.5, 3, 0.5)],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 1500, assert: "(after.world?.shakes ?? 0) > (before.world?.shakes ?? 0)" },
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The screen shakes hard to the sound of falling rocks.",
      streamerSensitive: false,
    },
  },
  // ---------------------------------------------------------------- hazards
  {
    code: "world/pumpkin_bomb",
    name: "Pumpkin Bomb",
    description: "A lit pumpkin bomb lands at the streamer's feet. Run!",
    category: "World",
    fields: [],
    enabled: true,
    verify: spawned(500),
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "A fizzing pumpkin bomb drops right next to them and blows a crater.",
      streamerSensitive: true,
    },
  },
  {
    code: "world/bomb_rock",
    name: "Explosive Rock",
    description: "An explosive rock appears next to the streamer with its fuse already burning.",
    category: "World",
    fields: [],
    enabled: true,
    verify: spawned(500),
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "A glowing rock starts ticking beside them, then explodes.",
      streamerSensitive: true,
    },
  },
  {
    code: "world/boar",
    name: "Boar Stampede",
    description: "A wild boar charges right past the streamer. Harmless, but loud.",
    category: "World",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 800, assert: "(after.world?.boars ?? 0) > (before.world?.boars ?? 0)" },
    design: {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "A boar thunders past the camera.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/spawn_prop",
    name: "Spawn Prop",
    description: "A prop from the game pops up right next to the streamer, then vanishes after a while.",
    category: "World",
    fields: [
      select("prop", "Prop", "random", [
        ["Random", "random"],
        ["Skeleton", "skeleton"],
        ["Scary mushroom", "mushroom"],
        ["Garden gnome", "gnome"],
        ["Dog", "dog"],
        ["Golden goose", "goose"],
        ["Cake", "cake"],
        ["Snail", "snail"],
      ]),
      number("seconds", "Duration (seconds)", "60", 5, 600),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 800, assert: "(after.world?.props ?? 0) > (before.world?.props ?? 0)" },
    design: {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "A skeleton, gnome, dog, goose or other game prop appears beside them.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/chicken",
    name: "Chicken Alarm",
    description: "A very loud chicken appears next to the streamer and will not stop squawking.",
    category: "World",
    fields: [],
    enabled: true,
    verify: spawned(),
    design: {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "A chicken squawks right beside them.",
      streamerSensitive: false,
    },
  },
  // ---------------------------------------------------------------- world and flavour
  {
    code: "world/show_way",
    name: "Show the Way",
    description: "A glowing marker points the streamer towards their next goal for a while.",
    category: "World",
    fields: [seconds("60", 300)],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 800, assert: "(after.world?.markers ?? 0) > (before.world?.markers ?? 0)" },
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "A quest marker appears over the next objective.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/open_door",
    name: "Open Nearest Door",
    description: "Opens the nearest puzzle door near the streamer, no puzzle required.",
    category: "World",
    fields: [number("radius", "Radius (cm)", "3000", 500, 10000, 100)],
    // Off by default: Open() skips the puzzle and the door actor is destroyed afterwards (may persist in the
    // save). Coordinator decision pending; see docs/status/world.md.
    enabled: false,
    verify: { kind: "state-diff", settleMs: 800, assert: "(after.world?.doors ?? 0) > (before.world?.doors ?? 0)" },
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "A nearby stone door grinds open.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/name_stone",
    name: "Gifter's Name Stone",
    description: "Engraves the gifter's name on a friend stone right in front of the streamer for a while.",
    category: "World",
    fields: [number("seconds", "Duration (seconds)", "300", 10, 1800)],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 800,
      assert: 'typeof after.world.stone === "string" && after.world.stone.length > 0',
    },
    design: {
      intent: "social",
      intensity: "low",
      viewerFacing: "A friend stone with the viewer's name appears in the wall.",
      streamerSensitive: false,
    },
  },
  {
    code: "world/mushroom_music",
    name: "Mushroom Music",
    description: "A singing mushroom pops up next to the streamer and plays its tune.",
    category: "World",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 1500, assert: "(after.world?.notes ?? 0) > (before.world?.notes ?? 0)" },
    design: {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "A little mushroom plays a melody.",
      streamerSensitive: false,
    },
  },
];
