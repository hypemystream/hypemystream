import type { Command, Field, GameManifest } from "../src/schema";

// HMS - Backrooms Parkour (Roblox): parkour across flooded backrooms pool levels while monsters hunt
// anyone who touches the water, and mannequins come for you if you look at them too long. Every player
// plays their own isolated game, so chat's events only ever touch the streamer they're sent to.
//
// The place is its own repo (roblox-backrooms-parkour) and edited in Studio, like Roblox: Parkour, so
// there are no handler sources here. Its dispatcher is src/server/HMSEvents.luau there: it answers to
// every code below (with or without the "backrooms/" prefix), and its defaults and limits are these.
// Params arrive as strings; out-of-range or missing numbers fall back to the default or are clamped.

function duration(defaultValue: number, maximum: number, minimum = 1): Field {
  return {
    name: "duration",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum, defaultValue * 2)),
    minimum,
    maximum,
    step: 1,
    ui: { control: "input", suffix: "seconds" },
  };
}

const strength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  options: [
    { label: "Light", value: "light" },
    { label: "Medium", value: "medium" },
    { label: "Strong", value: "strong" },
    { label: "Extreme", value: "extreme" },
  ],
  ui: { control: "segmented" },
};

const huntSpeed: Field = {
  name: "speed",
  label: "Monster speed",
  type: "number",
  defaultValue: "100",
  exampleValue: "150",
  minimum: 25,
  maximum: 300,
  step: 5,
  ui: { control: "input", suffix: "%" },
};

const breakTime: Field = {
  name: "break_time",
  label: "Time to break",
  type: "number",
  defaultValue: "1",
  exampleValue: "2",
  minimum: 0.3,
  maximum: 5,
  step: 0.1,
  ui: { control: "input", suffix: "seconds" },
};

const platforms: Field = {
  name: "platforms",
  label: "Platforms",
  type: "number",
  defaultValue: "3",
  exampleValue: "5",
  minimum: 1,
  maximum: 20,
  step: 1,
  ui: { control: "input" },
};

const odds: Field = {
  name: "odds",
  label: "Chance (1 in ...)",
  type: "number",
  defaultValue: "3",
  exampleValue: "2",
  minimum: 1,
  maximum: 100,
  step: 1,
  ui: { control: "input" },
};

// Categories, in the order the app shows them.
const HELPFUL = "Helpful";
const MOVEMENT = "Movement";
const TROUBLE = "Trouble";
const MONSTERS = "Monsters";
const SCARES = "Scares";
const LEVELS = "Levels";

type EventOptions = {
  fields?: Field[];
  intent?: "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
  intensity?: "low" | "medium" | "high";
  sensitive?: boolean;
};

function event(code: string, name: string, description: string, category: string, options: EventOptions = {}): Command {
  return {
    code: `backrooms/${code}`,
    name,
    description,
    category,
    fields: options.fields ?? [],
    enabled: true,
    verify: { kind: "visual", hint: description },
    design: {
      intent: options.intent ?? "hinder",
      intensity: options.intensity ?? "medium",
      viewerFacing: description,
      streamerSensitive: options.sensitive ?? false,
    },
  };
}

const commands: Command[] = [
  // Helpful
  event("shield", "Shield", "Monsters and mannequins bounce off the streamer for the chosen time.", HELPFUL, {
    fields: [duration(15, 120)],
    intent: "help",
  }),
  event(
    "calm_waters",
    "Calm Waters",
    "The monsters ignore the streamer, even in the water, for the chosen time.",
    HELPFUL,
    {
      fields: [duration(15, 120)],
      intent: "help",
    },
  ),
  event("skip_ahead", "Skip Ahead", "The streamer jumps ahead the chosen number of platforms.", HELPFUL, {
    fields: [platforms],
    intent: "help",
  }),
  event("escape_jail", "Escape Jail", "Breaks the streamer out of jail straight away.", HELPFUL, {
    intent: "help",
    intensity: "low",
  }),
  event("save_me", "Save Me", "Stops the Game Reset countdown and saves the streamer's run.", HELPFUL, {
    intent: "help",
    intensity: "high",
  }),

  // Movement
  event("jump", "Launch", "Throws the streamer up into the air.", MOVEMENT, { fields: [strength], intent: "chaos" }),
  event("push_left", "Push Left", "Shoves the streamer to their left.", MOVEMENT, {
    fields: [strength],
    intent: "chaos",
  }),
  event("push_right", "Push Right", "Shoves the streamer to their right.", MOVEMENT, {
    fields: [strength],
    intent: "chaos",
  }),
  event("push_forward", "Push Forward", "Shoves the streamer forwards.", MOVEMENT, {
    fields: [strength],
    intent: "chaos",
  }),
  event("push_back", "Push Back", "Shoves the streamer backwards.", MOVEMENT, { fields: [strength], intent: "chaos" }),
  event("speed_boost", "Speed Boost", "The streamer runs much faster for the chosen time.", MOVEMENT, {
    fields: [duration(15, 120)],
    intent: "chaos",
  }),
  event(
    "slow_motion",
    "Slow Motion",
    "The streamer moves slowly and floats when they jump, for the chosen time.",
    MOVEMENT,
    {
      fields: [duration(15, 120)],
    },
  ),
  event("no_jump", "No Jump", "The streamer can't jump for the chosen time.", MOVEMENT, {
    fields: [duration(15, 120)],
    intensity: "high",
  }),
  event("small_jump", "Small Jumps", "The streamer's jumps are tiny for the chosen time.", MOVEMENT, {
    fields: [duration(15, 120)],
  }),
  event(
    "slippery",
    "Slippery Tiles",
    "Everything turns to ice: the streamer slides around for the chosen time.",
    MOVEMENT,
    {
      fields: [duration(15, 120)],
    },
  ),
  event(
    "inverted_controls",
    "Inverted Controls",
    "The streamer's controls are reversed for the chosen time (keyboard and gamepad).",
    MOVEMENT,
    { fields: [duration(15, 120)], intensity: "high", sensitive: true },
  ),

  // Trouble
  event(
    "crumbling_floor",
    "Crumbling Floor",
    "Every platform the streamer stands on cracks and drops into the pool after the chosen break time, for the chosen time.",
    TROUBLE,
    { fields: [duration(10, 60), breakTime], intensity: "high" },
  ),
  event("flood", "Flood", "The pool rises over the platforms for the chosen time.", TROUBLE, {
    fields: [duration(6, 60)],
    intensity: "high",
  }),
  event("into_water", "Into the Water", "Drops the streamer into the nearest open water.", TROUBLE, {
    intensity: "high",
  }),
  event("random_platform", "Random Platform", "Teleports the streamer to a random platform in their level.", TROUBLE, {
    intent: "chaos",
  }),
  event(
    "jail",
    "Jail",
    "Drops a cage of bars over the streamer for the chosen time. The clock waits if they die.",
    TROUBLE,
    { fields: [duration(30, 600, 5)], intensity: "high", sensitive: true },
  ),
  event("fog_wall", "Fog Wall", "Thick fog closes in round the streamer for the chosen time.", TROUBLE, {
    fields: [duration(15, 120)],
  }),
  event(
    "lights_out",
    "Lights Out",
    "The lights go out and the streamer only has a dim torch, for the chosen time.",
    TROUBLE,
    {
      fields: [duration(15, 120)],
      intensity: "high",
      sensitive: true,
    },
  ),
  event("upside_down", "Upside Down", "The streamer's screen flips upside down for the chosen time.", TROUBLE, {
    fields: [duration(15, 120)],
    sensitive: true,
  }),
  event("screen_spin", "Screen Spin", "The streamer's screen spins round and round for the chosen time.", TROUBLE, {
    fields: [duration(15, 120)],
    sensitive: true,
  }),

  // Monsters
  event(
    "release_hunt",
    "Release the Hunt",
    "Every monster in the level comes for the streamer, even on a platform, at the chosen speed, for the chosen time.",
    MONSTERS,
    { fields: [duration(15, 120), huntSpeed], intensity: "high" },
  ),
  event(
    "mannequin_circle",
    "Mannequin Circle",
    "A ring of mannequins surrounds the streamer. Look at one too long and it gets them.",
    MONSTERS,
    { fields: [duration(5, 60)], intensity: "high" },
  ),
  event(
    "difficulty_swap",
    "Difficulty Swap",
    "Switches the streamer between Normal and Extreme for the chosen time.",
    MONSTERS,
    { fields: [duration(60, 600, 10)], intent: "challenge", intensity: "high", sensitive: true },
  ),

  // Scares
  event("jumpscare", "Jumpscare", "A random monster lunges into the streamer's face.", SCARES, {
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  }),
  event(
    "lucky_jumpscare",
    "Lucky Chance Jumpscare",
    "A creepy music box plays with children laughing. With the chosen chance, a jumpscare hits near the end of the tune.",
    SCARES,
    { fields: [odds], intent: "chaos", intensity: "high", sensitive: true },
  ),
  event(
    "face_in_water",
    "Face in the Water",
    "A monster's face rises under the water in front of the streamer, stares, and sinks.",
    SCARES,
    {
      intent: "cosmetic",
    },
  ),
  event("knock_knock", "Knock Knock", "Someone knocks on a wall nearby. Twice.", SCARES, {
    intent: "cosmetic",
    intensity: "low",
  }),
  event(
    "footsteps_behind",
    "Footsteps Behind",
    "Wet footsteps creep up behind the streamer and stop the moment they turn round.",
    SCARES,
    { intent: "cosmetic", intensity: "low" },
  ),
  event("phone_ringing", "Phone Ringing", "An old phone rings somewhere nearby.", SCARES, {
    intent: "cosmetic",
    intensity: "low",
  }),
  event(
    "lights_flicker",
    "Lights Flicker",
    "The lights near the streamer dim and recover for the chosen time (slow, photosensitive-safe dips).",
    SCARES,
    { fields: [duration(8, 60)], intent: "cosmetic", intensity: "low" },
  ),

  // Levels
  event("next_level", "Next Level", "Sends the streamer to the start of the next level.", LEVELS, {
    intent: "help",
    intensity: "high",
  }),
  event("previous_level", "Previous Level", "Sends the streamer back to the start of the previous level.", LEVELS, {
    intensity: "high",
  }),
  event("restart_level", "Restart Level", "Sends the streamer back to the start of their level.", LEVELS),
  event("restart_game", "Restart Game", "Sends the streamer all the way back to Level 1.", LEVELS, {
    intensity: "high",
    sensitive: true,
  }),
  event(
    "reset_countdown",
    "Game Reset Countdown",
    "GAME RESET - SAVE ME? A countdown starts; if chat doesn't send Save Me in time, the streamer goes back to Level 1.",
    LEVELS,
    { fields: [duration(60, 600, 5)], intent: "challenge", intensity: "high", sensitive: true },
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "roblox-backrooms",
  gameId: "8becf1e5-55ce-42cc-81ef-7ac8d024d112",
  name: "HMS - Backrooms Parkour",
  engine: "roblox",
  mod: {
    port: 1024,
    pathPrefix: "/api",
    hmacRequired: false,
    handlerSources: [],
  },
  footprint: { archetype: "no-physical" },
  commands,
};

export default manifest;
