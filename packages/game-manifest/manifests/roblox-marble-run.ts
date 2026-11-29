import type { Command, Field, GameManifest } from "../src/schema";

const duration: Field = {
  name: "duration",
  label: "Duration",
  type: "number",
  defaultValue: "15",
  exampleValue: "30",
  minimum: 1,
  maximum: 120,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
};

const force: Field = {
  name: "force",
  label: "Force",
  type: "select",
  defaultValue: "medium",
  options: ["Soft", "Light", "Medium", "Hard", "Extreme"].map((label) => ({
    label,
    value: label.toLowerCase(),
  })),
  ui: { control: "segmented" },
};

const skin: Field = {
  name: "skin",
  type: "select",
  defaultValue: "random",
  options: [
    { label: "Random", value: "random" },
    { label: "Normal", value: "default" },
    { label: "Red", value: "ruby" },
    { label: "Green", value: "emerald" },
    { label: "Purple", value: "galaxy" },
    { label: "Orange", value: "lava" },
    { label: "Blue", value: "ice" },
    { label: "Yellow", value: "gold" },
    { label: "Rainbow", value: "rainbow" },
  ],
  ui: { control: "select" },
};

const trail: Field = {
  name: "trail",
  type: "select",
  defaultValue: "random",
  options: [
    { label: "Random", value: "random" },
    { label: "None", value: "none" },
    { label: "Blue", value: "ocean" },
    { label: "Red", value: "fire" },
    { label: "Green", value: "emerald" },
    { label: "Purple", value: "galaxy" },
    { label: "Rainbow", value: "rainbow" },
    { label: "Yellow", value: "gold" },
    { label: "White", value: "ice" },
  ],
  ui: { control: "select" },
};

const rocketHeight: Field = {
  name: "height",
  label: "Height",
  type: "number",
  defaultValue: "55",
  exampleValue: "100",
  minimum: 10,
  maximum: 250,
  step: 5,
  ui: { control: "slider" },
};

type EventOptions = {
  fields?: Field[];
  intent?: "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
  intensity?: "low" | "medium" | "high";
  sensitive?: boolean;
};

function event(code: string, name: string, description: string, category: string, options: EventOptions = {}): Command {
  return {
    code: `marble/${code}`,
    name,
    description,
    category,
    fields: options.fields ?? [],
    enabled: true,
    verify: { kind: "visual", hint: description },
    design: {
      intent: options.intent ?? "chaos",
      intensity: options.intensity ?? "medium",
      viewerFacing: description,
      streamerSensitive: options.sensitive ?? false,
    },
  };
}

const commands: Command[] = [
  event("jail", "Jail", "Lock the marble in this level's jail for the selected duration.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("freeze", "Freeze", "Encases the marble in ice and freezes it for the selected duration.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("giant", "Giant Marble", "Make the marble giant for the selected duration.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("tiny", "Tiny Marble", "Shrink the marble to pea size for a timed duration.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("cubed", "Cube Mode", "Turn the marble into a cube for a timed duration — cubes don't roll.", "Effects", {
    fields: [duration],
    intent: "challenge",
    intensity: "high",
  }),
  event("bouncy", "Bouncy", "Character bounces off surfaces — reach higher but unpredictable landings", "Effects", {
    fields: [duration],
    intent: "challenge",
  }),
  event("speed", "Speed Boost", "Temporarily speed up the local player.", "Effects", {
    fields: [duration],
    intent: "help",
  }),
  event("reverse", "Reverse Controls", "Reverse WASD movement controls for a timed duration.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("upside-down", "Upside Down", "Flip the whole game view upside down for a timed duration.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("wobbly-camera", "Wobbly Camera", "Wobble the camera for a short time.", "Effects", {
    fields: [duration],
    intent: "challenge",
    intensity: "medium",
    sensitive: true,
  }),
  event("blackout", "Blackout", "Cover the screen with the game's black transition.", "Effects", {
    fields: [duration],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("zoom-pulse", "Zoom Pulse", "Pulse repeatedly between narrow and wide FOV.", "Effects", {
    fields: [duration],
    intent: "challenge",
    intensity: "medium",
    sensitive: true,
  }),

  event(
    "clear-bouncy-timer",
    "Clear Bouncy Timer",
    "Stop Bouncy immediately and remove its active and queued timer.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "low",
    },
  ),
  event(
    "clear-jail-timer",
    "Clear Jail Timer",
    "Release the marble from Jail and remove its active and queued timer.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "high",
    },
  ),
  event(
    "clear-freeze-timer",
    "Clear Freeze Timer",
    "Thaw the marble and remove its active and queued Freeze timer.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "high",
    },
  ),
  event(
    "clear-giant-timer",
    "Clear Giant Timer",
    "Restore normal size and remove active and queued Giant timers.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "low",
    },
  ),
  event(
    "clear-tiny-timer",
    "Clear Tiny Timer",
    "Restore normal size and remove active and queued Tiny timers.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "low",
    },
  ),
  event(
    "clear-cubed-timer",
    "Clear Cubed Timer",
    "Restore the marble shape and remove its active and queued Cubed timer.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "low",
    },
  ),
  event("clear-speed-timer", "Clear Speed Timer", "Remove the active and queued Speed Boost timer.", "Timer Controls", {
    intent: "hinder",
    intensity: "low",
  }),
  event(
    "clear-reverse-timer",
    "Clear Reverse Timer",
    "Restore normal controls and remove the active and queued Reverse timer.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "high",
    },
  ),
  event(
    "clear-all-timers",
    "Clear All Timers",
    "Clear every active and queued timed marble effect at once.",
    "Timer Controls",
    {
      intent: "help",
      intensity: "high",
    },
  ),

  event("push-left", "Push Left", "Push the marble to the camera's left with the selected force.", "Physics", {
    fields: [force],
    intent: "challenge",
    intensity: "high",
  }),
  event("push-right", "Push Right", "Push the marble to the camera's right with the selected force.", "Physics", {
    fields: [force],
    intent: "challenge",
    intensity: "high",
  }),
  event("brake", "Brake", "Stop the marble's movement and spin immediately.", "Physics", {
    intent: "hinder",
    intensity: "high",
  }),
  event("rocket", "Rocket Boost", "Pop the marble straight up like it hit a booster.", "Physics", {
    fields: [rocketHeight],
    intent: "chaos",
    intensity: "high",
  }),

  event(
    "glass-bridge",
    "Glass Bridge",
    "Cross a random 12-row glass bridge, then return to your original position.",
    "Challenges",
    { intent: "challenge", intensity: "high", sensitive: true },
  ),

  event("restart-level", "Restart Level", "Restart the current level.", "Levels", {
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("next-level", "Next Level", "Move forward to the next level.", "Levels", {
    intent: "challenge",
    intensity: "high",
    sensitive: true,
  }),
  event("previous-level", "Previous Level", "Move back to the previous level.", "Levels", {
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("full-reset", "Full Reset", "Send the run back to the first level.", "Levels", {
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event(
    "full-reset-timer",
    "Full Reset Timer",
    "Start a Save Me? countdown. If it hits zero, send the run to the first level.",
    "Levels",
    { intent: "hinder", intensity: "high", sensitive: true },
  ),
  event("save-reset", "Save Reset", "Cancel the Save Me? countdown so the run stays on this level.", "Levels", {
    intent: "help",
    intensity: "high",
  }),

  event("set-skin", "Change Skin", "Change the marble skin to the selected style or a random one.", "Cosmetics", {
    fields: [skin],
    intent: "cosmetic",
    intensity: "low",
  }),
  event(
    "set-trail",
    "Change Marble Trail",
    "Change the marble trail to the selected style, none, or a random one.",
    "Cosmetics",
    {
      fields: [trail],
      intent: "cosmetic",
      intensity: "low",
    },
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "roblox-marble-run",
  // HMS - Marble Run is a separate Roblox universe from the production Parkour
  // experience and therefore owns a distinct catalog identity and credentials.
  gameId: "2ee6ca90-1116-41ae-8b97-c64f378f5669",
  name: "HMS - Marble Run",
  engine: "roblox",
  mod: {
    port: 1024,
    pathPrefix: "/api",
    hmacRequired: false,
    sourceDir: "games/roblox/HMS-Marble-Run",
    handlerSources: [
      {
        path: "games/roblox/HMS-Marble-Run/src/server/HypeEventService.luau",
        prefix: "marble/",
        pattern: 'command == "([a-z-]+)"',
      },
    ],
  },
  footprint: { archetype: "no-physical" },
  commands,
};

export default manifest;
