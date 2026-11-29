import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Field, GameManifest, HandlerSource } from "../src/schema";

/**
 * Only Climb: Better Together (Exbyte / Bibon Studios, UE5, ALS) — UE4SS Lua mod with HMAC-signed
 * HTTP on 127.0.0.1:6093. Full remake (October 2026): 49 commands across movement, physics, screen,
 * weather, world, throws, drops, fun, jail, checkpoints and the reset trio.
 *
 * Every spawned prop is a mesh cooked into the game (Kids Room toys, KB3D city props, the level's own
 * containers and canisters, the JumpPad blueprint); knockdowns are the game's ALS ragdoll + get-up.
 * The game has no checkpoints, so the mod builds a per-map route from the level's own landmarks.
 * Timed effects default to 15 seconds. Effects target the streamer only.
 *
 * See games/unreal/Only-Climb-Better-Together/README.md and docs/event-design.md.
 */
const DIR = "games/unreal/Only-Climb-Better-Together/lua";
const source = (file: string, prefix: string): HandlerSource => ({
  path: `${DIR}/${file}`,
  prefix: `${prefix}/`,
  pattern: `"${prefix}/([a-z_]+)"`,
});

const attribution: Field = {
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
};

const seconds = (defaultValue = "15", maximum = 600): Field => ({
  name: "seconds",
  label: "Duration (seconds)",
  type: "number",
  defaultValue,
  exampleValue: "10",
  minimum: 1,
  maximum,
  step: 1,
});

const count = (defaultValue: string, maximum: number): Field => ({
  name: "count",
  label: "Amount",
  type: "number",
  defaultValue,
  exampleValue: "3",
  minimum: 1,
  maximum,
  step: 1,
});

const select = (
  name: string,
  label: string,
  defaultValue: string,
  options: Array<[label: string, value: string]>,
): Field => ({
  name,
  label,
  type: "select",
  defaultValue,
  exampleValue: defaultValue,
  options: options.map(([optionLabel, value]) => ({ label: optionLabel, value })),
});

const effectActive = (code: string, settleMs = 600): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `after.effects !== undefined && after.effects["${code}"] > 0`,
});

const moved = (minimum: number, settleMs = 450): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `Math.hypot(after.player.position.x - before.player.position.x, after.player.position.y - before.player.position.y) > ${minimum}`,
});

const shoveStrength = select("strength", "Strength", "push", [
  ["Nudge", "nudge"],
  ["Push", "push"],
  ["Shove", "shove"],
  ["Launch", "launch"],
]);

const throwDirection = select("direction", "Direction", "random", [
  ["Random", "random"],
  ["Front", "front"],
  ["Behind", "behind"],
  ["Left", "left"],
  ["Right", "right"],
]);

const throwCommand = (code: string, name: string, description: string): Command => ({
  code,
  name,
  description,
  category: "Throws",
  fields: [count("1", 30), throwDirection],
  enabled: true,
  verify: {
    kind: "state-diff",
    settleMs: 700,
    assert: "after.throws.flying > 0 || after.throws.hits > before.throws.hits",
  },
});

const weatherCommand = (code: string, name: string, description: string): Command => ({
  code,
  name,
  description,
  category: "Weather",
  fields: [seconds()],
  enabled: true,
  verify: effectActive(code, 900),
});

const commands: Command[] = [
  // ---- Movement ----
  {
    code: "movement/jump",
    name: "Jump",
    description: "Makes the streamer jump. Every gifted jump happens, each one after landing from the last.",
    category: "Movement",
    fields: [
      count("1", 50),
      select("height", "Height", "normal", [
        ["Small", "small"],
        ["Normal", "normal"],
        ["Big", "big"],
      ]),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 350, assert: "after.player.position.z > before.player.position.z + 40" },
  },
  {
    code: "movement/left",
    name: "Move Left",
    description: "Shoves the streamer to the left of the screen.",
    category: "Movement",
    fields: [shoveStrength],
    enabled: true,
    verify: moved(60),
  },
  {
    code: "movement/right",
    name: "Move Right",
    description: "Shoves the streamer to the right of the screen.",
    category: "Movement",
    fields: [shoveStrength],
    enabled: true,
    verify: moved(60),
  },
  {
    code: "movement/forward",
    name: "Move Forward",
    description: "Shoves the streamer forward, away from the camera.",
    category: "Movement",
    fields: [shoveStrength],
    enabled: true,
    verify: moved(60),
  },
  {
    code: "movement/back",
    name: "Move Back",
    description: "Shoves the streamer back toward the camera.",
    category: "Movement",
    fields: [shoveStrength],
    enabled: true,
    verify: moved(60),
  },
  {
    code: "movement/boost",
    name: "Boost",
    description: "Launches the streamer straight up into the sky.",
    category: "Movement",
    fields: [
      select("strength", "Strength", "big", [
        ["Small", "small"],
        ["Big", "big"],
        ["Huge", "huge"],
        ["Rocket", "rocket"],
      ]),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 400, assert: "after.player.position.z > before.player.position.z + 150" },
  },
  {
    code: "movement/reverse",
    name: "Reverse Controls",
    description: "Flips the movement controls: forward is back and left is right.",
    category: "Movement",
    fields: [seconds()],
    enabled: true,
    verify: effectActive("movement/reverse"),
  },

  // ---- Physics ----
  {
    code: "physics/ragdoll",
    name: "Ragdoll",
    description:
      "Drops the streamer into the game's native ragdoll. Repeated gifts trigger one second apart. Get back up with the game's normal controls.",
    category: "Physics",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.ragdoll.activations > before.ragdoll.activations" },
  },
  {
    code: "physics/high_gravity",
    name: "High Gravity",
    description: "Heavier gravity: jumps barely leave the ground. Waits for Low Gravity to end.",
    category: "Physics",
    fields: [
      select("strength", "Strength", "heavier", [
        ["Heavy", "heavy"],
        ["Heavier", "heavier"],
        ["Crushing", "crushing"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.player.gravity > before.player.gravity" },
  },
  {
    code: "physics/low_gravity",
    name: "Low Gravity",
    description: "Floaty gravity: higher jumps, slower landings. Waits for High Gravity to end.",
    category: "Physics",
    fields: [
      select("strength", "Strength", "moon", [
        ["Floaty", "floaty"],
        ["Moon", "moon"],
        ["Space", "space"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.player.gravity < before.player.gravity" },
  },
  {
    code: "physics/giant",
    name: "Giant Player",
    description: "Makes the streamer huge. Waits for Tiny Player to end.",
    category: "Physics",
    fields: [
      select("size", "Size", "big", [
        ["Big", "big"],
        ["Huge", "huge"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.player.scale > before.player.scale" },
  },
  {
    code: "physics/tiny",
    name: "Tiny Player",
    description: "Shrinks the streamer. Waits for Giant Player to end.",
    category: "Physics",
    fields: [
      select("size", "Size", "small", [
        ["Small", "small"],
        ["Tiny", "tiny"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.player.scale < before.player.scale" },
  },
  {
    code: "physics/slow_motion",
    name: "Slow Motion",
    description: "Slows the whole game down. Waits for Fast Motion to end.",
    category: "Physics",
    fields: [
      select("speed", "Speed", "slow", [
        ["Slow", "slow"],
        ["Slower", "slower"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("physics/slow_motion"),
  },
  {
    code: "physics/fast_motion",
    name: "Fast Motion",
    description: "Speeds the whole game up. Waits for Slow Motion to end.",
    category: "Physics",
    fields: [
      select("speed", "Speed", "fast", [
        ["Fast", "fast"],
        ["Faster", "faster"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("physics/fast_motion"),
  },

  // ---- Screen ----
  {
    code: "screen/upside_down",
    name: "Upside Down",
    description: "Turns the camera upside down. Waits for Rotate Screen to end.",
    category: "Screen",
    fields: [seconds()],
    enabled: true,
    verify: effectActive("screen/upside_down"),
  },
  {
    code: "screen/rotate",
    name: "Rotate Screen",
    description: "Slowly spins the camera round and round. Waits for Upside Down to end.",
    category: "Screen",
    fields: [
      select("speed", "Speed", "medium", [
        ["Slow", "slow"],
        ["Medium", "medium"],
        ["Fast", "fast"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("screen/rotate"),
  },
  {
    code: "screen/blur",
    name: "Blurry Screen",
    description: "Blurs the game behind the overlay.",
    category: "Screen",
    fields: [
      select("strength", "Strength", "heavy", [
        ["Light", "light"],
        ["Heavy", "heavy"],
        ["Extreme", "extreme"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 900, assert: "after.hud !== undefined && after.hud.blur > 0" },
  },
  {
    code: "screen/dark",
    name: "Dark Screen",
    description: "Fades the screen almost to black.",
    category: "Screen",
    fields: [
      select("darkness", "Darkness", "dark", [
        ["Dim", "dim"],
        ["Dark", "dark"],
        ["Pitch Black", "black"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 900, assert: "after.hud !== undefined && after.hud.dark > 0" },
  },
  {
    code: "screen/fog",
    name: "Thick Fog",
    description: "Rolls a thick fog over the whole climb.",
    category: "Screen",
    fields: [
      select("strength", "Strength", "heavy", [
        ["Thick", "thick"],
        ["Heavy", "heavy"],
        ["Whiteout", "whiteout"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("screen/fog"),
  },

  // ---- Weather ----
  weatherCommand("weather/night", "Night Time", "The sky fades to night."),
  weatherCommand("weather/rain", "Rain", "Rain pours down and the climb gets wet."),
  weatherCommand("weather/snow", "Snow", "Snow falls over the climb."),

  // ---- World ----
  {
    code: "world/tornado",
    name: "Tornado",
    description: "A neon tornado drifts toward the streamer and spins them up into the air.",
    category: "World",
    fields: [
      select("size", "Size", "medium", [
        ["Small", "small"],
        ["Medium", "medium"],
        ["Large", "large"],
      ]),
      select("strength", "Strength", "nudge", [
        ["Nudge", "nudge"],
        ["Lift", "lift"],
        ["Launch", "launch"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("world/tornado", 900),
  },
  {
    code: "world/balloon",
    name: "Balloons",
    description: "Ties balloons to the streamer. Each pops on its own timer; enough of them float the streamer away.",
    category: "World",
    fields: [count("1", 20), seconds()],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.balloons > before.balloons" },
  },
  {
    code: "world/jump_pad",
    name: "Jump Pad",
    description: "Puts the game's jump pad under the streamer's feet, on whatever they stand on.",
    category: "World",
    fields: [
      select("strength", "Strength", "big", [
        ["Small", "small"],
        ["Big", "big"],
        ["Huge", "huge"],
        ["Mega", "mega"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("world/jump_pad"),
  },
  {
    code: "world/wind",
    name: "Wind Gust",
    description: "A visible gust of wind with flying debris pushes the streamer sideways.",
    category: "World",
    fields: [
      select("strength", "Strength", "strong", [
        ["Breeze", "breeze"],
        ["Strong", "strong"],
        ["Gale", "gale"],
        ["Hurricane", "hurricane"],
      ]),
      select("direction", "Direction", "random", [
        ["Random", "random"],
        ["Left", "left"],
        ["Right", "right"],
        ["Forward", "forward"],
        ["Back", "back"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("world/wind"),
  },

  // ---- Throws ----
  throwCommand("throw/ball", "Throw Ball", "Throws balls at the streamer from all sides and knocks them down."),
  throwCommand("throw/basketball", "Throw Basketball", "Throws basketballs at the streamer and knocks them down."),
  throwCommand("throw/football", "Throw Football", "Throws footballs at the streamer and knocks them down."),
  throwCommand("throw/cone", "Throw Cone", "Throws traffic cones at the streamer and knocks them down."),
  throwCommand("throw/teddy", "Throw Teddy Bear", "Throws teddy bears at the streamer and knocks them down."),
  throwCommand("throw/soda", "Throw Soda Can", "Throws soda cans at the streamer and knocks them down."),
  throwCommand("throw/ketchup", "Throw Ketchup Bottle", "Throws ketchup bottles at the streamer and knocks them down."),
  throwCommand("throw/random", "Throw Random", "Throws a random mix of objects at the streamer and knocks them down."),
  {
    code: "throw/bowling",
    name: "Bowling Ball",
    description: "A bowling ball rolls across the screen into the streamer and the skittles behind them. STRIKE!",
    category: "Throws",
    fields: [
      select("speed", "Speed", "fast", [
        ["Slow", "slow"],
        ["Fast", "fast"],
        ["Insane", "insane"],
      ]),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.bowling > 0 || after.hud.banner !== undefined" },
  },

  // ---- Drops ----
  {
    code: "drop/item",
    name: "Drop Item",
    description: "Drops a real prop from the sky onto the streamer and flattens them.",
    category: "Drops",
    fields: [
      select("item", "Item", "random", [
        ["Random", "random"],
        ["Shipping Container", "container"],
        ["Crate", "crate"],
        ["Barrel", "barrel"],
        ["Toilet", "toilet"],
        ["Car", "car"],
        ["Giant Teddy", "teddy"],
        ["Jenga Block", "jenga"],
        ["Giant Soda Can", "soda"],
      ]),
      count("1", 10),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.drops > 0" },
  },
  {
    code: "drop/bomb",
    name: "Bomb Drop",
    description: "A gas canister drops next to the streamer and blows up after a short fuse.",
    category: "Drops",
    fields: [
      count("1", 5),
      select("strength", "Strength", "boom", [
        ["Pop", "pop"],
        ["Boom", "boom"],
        ["Mega", "mega"],
      ]),
    ],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.bombs > 0" },
  },

  // ---- Fun ----
  {
    code: "fun/hat",
    name: "Random Hat",
    description: "Puts one of the game's hats on the streamer, even locked ones. A new one every time.",
    category: "Fun",
    fields: [seconds()],
    enabled: true,
    verify: effectActive("fun/hat"),
  },
  {
    code: "fun/chicken_dance",
    name: "Chicken Dance",
    description: "Makes the streamer do the chicken dance.",
    category: "Fun",
    fields: [seconds()],
    enabled: true,
    verify: effectActive("fun/chicken_dance"),
  },
  {
    code: "fun/name_tag",
    name: "Gifter Name",
    description: "Shows the gifter's name above the streamer's head. Each gifter gets their own turn.",
    category: "Fun",
    fields: [
      select("color", "Colour", "random", [
        ["Random", "random"],
        ["Rainbow", "rainbow"],
        ["Yellow", "yellow"],
        ["White", "white"],
        ["Red", "red"],
        ["Orange", "orange"],
        ["Pink", "pink"],
        ["Purple", "purple"],
        ["Blue", "blue"],
        ["Cyan", "cyan"],
        ["Green", "green"],
      ]),
      seconds(),
    ],
    enabled: true,
    verify: effectActive("fun/name_tag"),
  },

  // ---- Jail ----
  {
    code: "jail/jail",
    name: "Jail",
    description: "A cage drops from the sky and locks the streamer in. More jail adds more time.",
    category: "Jail",
    fields: [seconds("15", 3600)],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.jail !== undefined && after.jail.remaining > 0" },
  },
  {
    code: "jail/escape",
    name: "Escape From Jail",
    description: "Blasts the cage apart and frees the streamer.",
    category: "Jail",
    fields: [],
    enabled: true,
    verify: { kind: "handler-ok" },
  },

  // ---- Progress ----
  {
    code: "progress/checkpoint_back",
    name: "Back Checkpoint",
    description: "Sends the streamer back down one checkpoint.",
    category: "Progress",
    fields: [],
    enabled: true,
    verify: { kind: "handler-ok" },
  },
  {
    code: "progress/checkpoint_forward",
    name: "Forward Checkpoint",
    description: "Skips the streamer up to the next checkpoint.",
    category: "Progress",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.player.position.z > before.player.position.z" },
  },
  {
    code: "progress/checkpoint_restart",
    name: "Restart Checkpoint",
    description: "Puts the streamer back on the highest checkpoint they have reached.",
    category: "Progress",
    fields: [],
    enabled: true,
    verify: { kind: "handler-ok" },
  },
  {
    code: "progress/finish",
    name: "Instant Finish",
    description: "Takes the streamer to just below the finish. They still make the final moves.",
    category: "Progress",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.player.position.z > before.player.position.z + 1000" },
  },

  // ---- Reset ----
  {
    code: "reset/game",
    name: "Reset Game",
    description: "Sends the streamer back to the start and ends every effect.",
    category: "Reset",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 600, assert: "after.player.heightM <= 3" },
  },
  {
    code: "reset/timer",
    name: "Reset Game Timer",
    description: "Freezes the streamer under a SAVE ME? countdown. At zero the climb resets to the start.",
    category: "Reset",
    fields: [seconds("60", 600)],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "after.countdown !== undefined && after.countdown > 0" },
  },
  {
    code: "reset/save",
    name: "Reset Game Save",
    description: "Cancels the reset countdown, saves the climb and lets the streamer carry on.",
    category: "Reset",
    fields: [],
    enabled: true,
    verify: { kind: "handler-ok" },
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "only-climb-better-together",
  gameId: "game-only-climb-better-together",
  name: "Only Climb: Better Together",
  engine: "unreal",
  steamAppId: "2500750",
  mod: {
    stagingAutopublish: true,
    // 6093 so it never collides with Sandwich Simulator (6092) when both are wired concurrently.
    port: 6093,
    pathPrefix: "/api",
    hmacRequired: true,
    sourceDir: "games/unreal/Only-Climb-Better-Together",
    handlerSources: [
      source("oc_events.lua", "movement"),
      source("oc_events.lua", "physics"),
      source("oc_events.lua", "screen"),
      source("oc_events.lua", "weather"),
      source("oc_events.lua", "fun"),
      source("oc_events.lua", "reset"),
      source("oc_world.lua", "physics"),
      source("oc_world.lua", "world"),
      source("oc_wave3.lua", "world"),
      source("oc_world.lua", "throw"),
      source("oc_world.lua", "drop"),
      source("oc_wave3.lua", "jail"),
      source("oc_route.lua", "progress"),
    ],
  },
  // UE4SS Lua mod: we own Mods/<modFolder> and depend on the shared UE4SS runtime.
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    ipcChannels: ["only-climb-better-together:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6093,
    binariesPath: "onlyclimbtogether/Binaries/Win64",
    exeName: "onlyclimbtogether-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // The remake was built and proven on the experimental UE4SS line (v3.0.1-1165), like its
    // sibling ALS streamers; the old stable v3.0.1 pin predates every hook used here.
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: commands.map((command) => ({ ...command, fields: [...command.fields, attribution] })),
};

export default manifest;
