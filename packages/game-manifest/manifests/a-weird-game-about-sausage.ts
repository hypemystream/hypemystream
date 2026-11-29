import type { Command, Field, GameManifest } from "../src/schema";

const seconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "10",
  minimum: 0.5,
  maximum: 120,
  step: 0.5,
  ui: { control: "slider", suffix: "seconds" },
};

const countdownSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "60",
  minimum: 5,
  maximum: 180,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
};

type EventOptions = {
  fields?: Field[];
  intent?: "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
  intensity?: "low" | "medium" | "high";
  sensitive?: boolean;
  verify?: Command["verify"];
};

function event(code: string, name: string, description: string, category: string, options: EventOptions = {}): Command {
  return {
    code,
    name,
    description,
    category,
    fields: options.fields ?? [],
    enabled: true,
    verify: options.verify ?? { kind: "visual", hint: description },
    design: {
      intent: options.intent ?? "chaos",
      intensity: options.intensity ?? "medium",
      viewerFacing: description,
      streamerSensitive: options.sensitive ?? false,
    },
  };
}

const commands: Command[] = [
  event("sausage/freeze", "Freeze Sausage", "Freeze the sausage in place for a set time.", "Sausage", {
    fields: [seconds],
    intent: "hinder",
    intensity: "high",
  }),
  event("sausage/let_go", "Drop Sausage", "Force the chopsticks to release the sausage.", "Frying Pan", {
    intent: "hinder",
  }),
  event("sausage/tiny", "Tiny Sausage", "Shorten the sausage to 40% length without changing its width.", "Sausage", {
    fields: [seconds],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("sausage/jumbo", "Jumbo Sausage", "Lengthen the sausage to 220% without changing its width.", "Sausage", {
    fields: [seconds],
    intensity: "high",
    sensitive: true,
  }),
  event("sausage/girthy", "Girthy Sausage", "Make the sausage long and twice as thick for a set time.", "Sausage", {
    fields: [seconds],
    intensity: "high",
    sensitive: true,
    verify: { kind: "state-diff", settleMs: 500, assert: 'after.girthActive === "true"' },
  }),
  event("sausage/rigid", "Rigid Sausage", "Make the sausage stiff so it won't flop.", "Sausage", {
    fields: [seconds],
    intensity: "high",
    verify: { kind: "state-diff", settleMs: 300, assert: 'after.rigidActive === "true"' },
  }),
  event("sausage/floppy", "Floppy Sausage", "Make the sausage extra floppy and noodle-like.", "Sausage", {
    fields: [seconds],
    intensity: "high",
    verify: { kind: "state-diff", settleMs: 300, assert: 'after.floppyActive === "true"' },
  }),

  event("pan/flip", "Flip Frying Pan", "Flip the frying pan once.", "Frying Pan", {
    intensity: "high",
  }),
  event("pan/spam", "Spam Frying Pan", "Rapidly flip the frying pan for a set time.", "Frying Pan", {
    fields: [
      seconds,
      {
        name: "rate",
        label: "Flips per second",
        type: "number",
        defaultValue: "8",
        minimum: 2,
        maximum: 20,
        step: 1,
        ui: { control: "slider" },
      },
    ],
    intensity: "high",
  }),
  event("pan/slow", "Slow Frying Pan", "Make the frying pan move painfully slowly.", "Frying Pan", {
    fields: [seconds],
    intent: "hinder",
  }),
  event("pan/size", "Pan Size", "Make the frying pan giant or tiny for a set time.", "Frying Pan", {
    fields: [
      seconds,
      {
        name: "size",
        label: "Size",
        type: "select",
        defaultValue: "giant",
        options: [
          { label: "Giant", value: "giant" },
          { label: "Tiny", value: "tiny" },
        ],
        ui: { control: "select" },
      },
    ],
    intensity: "high",
    verify: { kind: "state-diff", settleMs: 300, assert: 'after.panSizeActive === "true"' },
  }),

  event("physics/low_gravity", "Low Gravity", "Make the sausage float under low gravity.", "Physics", {
    fields: [seconds],
  }),
  event("physics/heavy_gravity", "High Gravity", "Pull the sausage down with extreme gravity.", "Physics", {
    fields: [seconds],
    intent: "hinder",
    intensity: "high",
  }),

  event("time/slow_motion", "Slow Motion", "Run the whole game in slow motion.", "Time", {
    fields: [seconds],
    intent: "cosmetic",
  }),

  event("level/restart", "Restart Level", "Restart the current level.", "Levels", {
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event(
    "level/avatar_challenge",
    "Avatar Challenge",
    "Land on the viewer's circular profile picture, then return to your level. Level changes wait; missing pictures use a random emoji.",
    "Levels",
    {
      fields: [{ name: "userPicture", type: "both", defaultValue: "{userPicture}" }],
      intent: "challenge",
      intensity: "high",
      sensitive: true,
    },
  ),
  event(
    "level/emoji_challenge",
    "Emoji Challenge",
    "Land on a random circular emoji face, then return to your level. Level changes wait until you finish the challenge.",
    "Levels",
    { intent: "challenge", intensity: "high", sensitive: true },
  ),
  event("level/next", "Next Level", "Move forward to the next level.", "Levels", {
    intent: "challenge",
    intensity: "high",
    sensitive: true,
  }),
  event("level/previous", "Previous Level", "Move back to the previous level.", "Levels", {
    intent: "challenge",
    intensity: "high",
    sensitive: true,
  }),
  event("level/send_to_start", "Send to Start", "Send the run back to the first level.", "Levels", {
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event(
    "level/send_to_start_timer",
    "Send to Start (Timer)",
    "Start a Save Me? countdown. If it hits zero, send the run to the first level.",
    "Levels",
    {
      fields: [countdownSeconds],
      intent: "hinder",
      intensity: "high",
      sensitive: true,
    },
  ),
  event(
    "level/send_to_start_save",
    "Send to Start (Save)",
    "Cancel the Save Me? countdown so the run stays on this level.",
    "Levels",
    {
      intent: "help",
      intensity: "high",
    },
  ),

  event("target/wobble", "Wobble Target", "Make the current landing target wobble.", "Target", {
    fields: [seconds],
    intent: "hinder",
  }),
  event("target/shrink", "Shrink Target", "Temporarily shrink the landing target.", "Target", {
    fields: [seconds],
    intent: "hinder",
    intensity: "high",
  }),

  event("world/flashbang", "Flashbang", "Fill the screen with a sudden white flash.", "World", {
    intensity: "high",
  }),
  event("world/blackout", "Blackout", "Cover the screen with the game's black transition.", "World", {
    fields: [seconds],
    intent: "hinder",
  }),

  event("camera/zoom_in", "Zoom In", "Zoom the camera tightly toward the level.", "Camera", {
    fields: [seconds],
    intent: "hinder",
  }),
  event("camera/upside_down", "Upside Down", "Flip the entire game view upside down.", "Camera", {
    fields: [seconds],
    intent: "hinder",
    intensity: "high",
  }),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "a-weird-game-about-sausage",
  gameId: "game-a-weird-game-about-sausage",
  name: "A Weird Game About Sausage",
  engine: "unity",
  steamAppId: "4691990",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: ["sausage", "pan", "physics", "time", "level", "target", "world", "camera"].map((prefix) => ({
      path: "games/unity/A Weird Game About Sausage/src/EmbeddedServer.Mod/GameBridge.cs",
      prefix: `${prefix}/`,
      pattern: `"${prefix}/([a-z_]+)"`,
    })),
  },
  desktop: {
    detector: "steam:4691990",
    ipcChannels: ["a-weird-game-about-sausage:status"],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  commands,
};

export default manifest;
