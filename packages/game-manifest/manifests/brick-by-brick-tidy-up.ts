import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Brick by Brick: Tidy Up the Small Town! (Steam 5228920, Unity 6000.3 Mono / BepInEx 5).
// Seven buildings totalling 18,485 bricks across ~288 sections (~60-77 bricks per section).
// Design brief: games/unity/Brick by Brick/docs/event-design.md.

function amountField(defaultValue: number): Field {
  return {
    name: "amount",
    label: "Bricks",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue * 4),
    minimum: 1,
    step: 1,
    ui: { control: "input", suffix: "bricks" },
  };
}

function secondsField(defaultValue: number, maximum = 120, minimum = 5): Field {
  return {
    name: "seconds",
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

function stateDiff(assert: string, settleMs = 1200): Verify {
  return { kind: "state-diff", settleMs, assert };
}

/** A timed effect is live once it is running or waiting in its channel's queue. */
function effectLive(code: string, settleMs = 600): Verify {
  return stateDiff(`(after.effects["${code}"] || 0) > 0 || after.queued.includes("${code}")`, settleMs);
}

function design(
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design {
  return { intent, intensity, viewerFacing, streamerSensitive };
}

const BUILDING = "Building";
const PLAYER = "Player";
const WORLD = "World";
const SCREEN = "Screen";
const RESETS = "Game Resets";

const commands: Command[] = [
  {
    code: "brick/add",
    name: "Add Bricks",
    description:
      "Bricks fly out of the pile into the unfinished building the streamer is facing. No limit: extra bricks spill into the next building.",
    category: BUILDING,
    fields: [amountField(25)],
    enabled: true,
    verify: stateDiff("after.totalCorrect > before.totalCorrect", 2600),
    design: design(
      "help",
      "low",
      "Bricks arc out of the street pile and snap into the half-built wall in front of the streamer.",
    ),
  },
  {
    code: "brick/remove",
    name: "Remove Bricks",
    description:
      "Bricks pop out of the building the streamer is facing and fly back to the pile, even from finished buildings.",
    category: BUILDING,
    fields: [amountField(10)],
    enabled: true,
    verify: stateDiff("after.totalCorrect < before.totalCorrect", 1200),
    design: design("hinder", "medium", "Bricks pop out of the walls and arc back to the street pile."),
  },
  {
    code: "build/complete-section",
    name: "Finish Section",
    description: "Fills the section closest to completion, then lets the game play its own completion wave.",
    category: BUILDING,
    fields: [],
    enabled: true,
    verify: stateDiff("after.totalCorrect > before.totalCorrect", 4000),
    design: design(
      "help",
      "high",
      "The last bricks of a section snap in, then the building's completion wave sweeps across it.",
    ),
  },
  {
    code: "brick/wrong",
    name: "Wrong Bricks",
    description:
      "Correct bricks in the building the streamer is facing are swapped for the same shape in the wrong colour. The streamer has to fix them.",
    category: BUILDING,
    fields: [amountField(5)],
    enabled: true,
    verify: stateDiff("after.totalCorrect < before.totalCorrect", 2500),
    design: design(
      "hinder",
      "medium",
      "Bricks pop out of the wall and wrong-coloured ones fly in to take their place.",
    ),
  },
  {
    code: "brick/highlight",
    name: "Highlight Bricks",
    description: "The loose bricks the building in front of the streamer needs next glow gold in the pile.",
    category: BUILDING,
    fields: [secondsField(30, 600, 5)],
    enabled: true,
    verify: effectLive("brick/highlight"),
    design: design("help", "low", "Matching bricks in the street pile light up gold."),
  },
  {
    code: "build/blueprint",
    name: "Blueprint Peek",
    description: "Shows the building's blueprint on screen, slowly turning, with the bricks it still needs.",
    category: BUILDING,
    fields: [secondsField(15, 600, 5)],
    enabled: true,
    verify: effectLive("build/blueprint"),
    design: design("help", "low", "The building's own blueprint render appears in a brick frame with a shopping list."),
  },
  {
    code: "build/finish-building",
    name: "Finish Building",
    description:
      "The building the streamer is facing builds itself: wrong bricks fly out, then every empty slot fills from the pile.",
    category: BUILDING,
    fields: [],
    enabled: true,
    verify: stateDiff("after.totalCorrect > before.totalCorrect", 6000),
    design: design("help", "high", "A whole building assembles itself brick by brick, section waves and all."),
  },
  {
    code: "player/fast",
    name: "Fast Speed",
    description: "The streamer runs six times faster. A Slow Speed sent meanwhile waits its turn.",
    category: PLAYER,
    fields: [secondsField(20, 600, 3)],
    enabled: true,
    verify: effectLive("player/fast"),
    design: design("chaos", "medium", "The streamer zips around the building site like a cartoon."),
  },
  {
    code: "player/slow",
    name: "Slow Speed",
    description: "The streamer crawls at a tiny fraction of normal speed. A Fast Speed sent meanwhile waits its turn.",
    category: PLAYER,
    fields: [secondsField(20, 600, 3)],
    enabled: true,
    verify: effectLive("player/slow"),
    design: design("hinder", "medium", "The streamer wades through wet cement."),
  },
  {
    code: "player/freeze",
    name: "Freeze",
    description: "The streamer cannot move but can still look around. Frost creeps in at the edges of the screen.",
    category: PLAYER,
    fields: [secondsField(10, 600, 3)],
    enabled: true,
    verify: effectLive("player/freeze"),
    design: design("hinder", "medium", "The streamer is frozen solid while frost frames the screen.", true),
  },
  {
    code: "player/drop",
    name: "Drop Everything",
    description: "Everything the streamer is carrying tumbles to the ground in front of them.",
    category: PLAYER,
    fields: [],
    enabled: true,
    verify: { kind: "handler-ok" },
    design: design("hinder", "low", "The whole armful of bricks clatters onto the street."),
  },
  {
    code: "player/no-jump",
    name: "No Jump",
    description: "The streamer cannot jump.",
    category: PLAYER,
    fields: [secondsField(20, 600, 3)],
    enabled: true,
    verify: effectLive("player/no-jump"),
    design: design("hinder", "low", "Jump does nothing: boots full of bricks."),
  },
  {
    code: "player/teleport",
    name: "Teleport",
    description:
      "Sends the streamer to a random spot beside one of the town's buildings. Waits until any jail sentence ends.",
    category: PLAYER,
    fields: [],
    enabled: true,
    verify: stateDiff("after.player.x !== before.player.x || after.body.pendingTeleports > 0", 600),
    design: design("chaos", "medium", "The streamer is whisked across town to another building."),
  },
  {
    code: "player/moon-gravity",
    name: "Moon Gravity",
    description: "Gravity drops to a fraction of normal: huge floaty jumps.",
    category: PLAYER,
    fields: [secondsField(30, 600, 3)],
    enabled: true,
    verify: effectLive("player/moon-gravity"),
    design: design("chaos", "low", "Every jump becomes a slow moonwalk over the rooftops."),
  },
  {
    code: "player/spin",
    name: "Spin Player",
    description: "The streamer turns round and round on the spot.",
    category: PLAYER,
    fields: [secondsField(10, 600, 3)],
    enabled: true,
    verify: effectLive("player/spin"),
    design: design("chaos", "medium", "The streamer pirouettes on the spot while trying to build.", true),
  },
  {
    code: "world/night",
    name: "Night Time",
    description: "The sky turns to night over the town, then fades back to day.",
    category: WORLD,
    fields: [secondsField(60, 1200, 10)],
    enabled: true,
    verify: effectLive("world/night"),
    design: design("cosmetic", "low", "Dusk falls, stars come out, and the town keeps building in the dark."),
  },
  {
    code: "world/rain",
    name: "Rain",
    description: "A downpour rolls over the town. Snow sent meanwhile waits its turn.",
    category: WORLD,
    fields: [secondsField(60, 1200, 10)],
    enabled: true,
    verify: effectLive("world/rain"),
    design: design("cosmetic", "low", "Rain sheets across the building site."),
  },
  {
    code: "world/snow",
    name: "Snow",
    description: "A snowfall rolls over the town. Rain sent meanwhile waits its turn.",
    category: WORLD,
    fields: [secondsField(60, 1200, 10)],
    enabled: true,
    verify: effectLive("world/snow"),
    design: design("cosmetic", "low", "Snowflakes drift over the half-built town."),
  },
  {
    code: "world/earthquake",
    name: "Earthquake",
    description: "The ground rumbles: the camera shakes and loose bricks hop around the streamer.",
    category: WORLD,
    fields: [secondsField(8, 120, 2)],
    enabled: true,
    verify: effectLive("world/earthquake"),
    design: design("chaos", "medium", "The town rumbles and the brick pile bounces."),
  },
  {
    code: "screen/upside-down",
    name: "Upside Down",
    description: "The streamer's view flips upside down.",
    category: SCREEN,
    fields: [secondsField(20, 600, 3)],
    enabled: true,
    verify: effectLive("screen/upside-down"),
    design: design("chaos", "medium", "The whole town hangs upside down.", true),
  },
  {
    code: "screen/spin",
    name: "Spin Screen",
    description: "The streamer's view rolls round and round, then settles level again.",
    category: SCREEN,
    fields: [secondsField(15, 600, 3)],
    enabled: true,
    verify: effectLive("screen/spin"),
    design: design("chaos", "high", "The picture slowly cartwheels.", true),
  },
  {
    code: "player/jail",
    name: "Brick Jail",
    description: "Mortars a barred brick cell around the streamer until the sentence runs out.",
    category: PLAYER,
    fields: [secondsField(20, 120, 5)],
    enabled: true,
    verify: stateDiff("after.jail.active === true", 800),
    design: design(
      "chaos",
      "high",
      "A cell of coloured brick bars builds itself around the streamer; the streamer can see out but not walk out.",
      true,
    ),
  },
  {
    code: "player/jailbreak",
    name: "Bail Out",
    description: "Tears the brick cell down and frees the streamer immediately.",
    category: PLAYER,
    fields: [],
    enabled: true,
    verify: stateDiff("after.jail.active === false", 600),
    design: design("help", "low", "The brick bars come down and the streamer walks free.", false),
  },
  {
    code: "game/reset-timer",
    name: "Reset Game Timer",
    description: "Starts a countdown that wipes the town when it reaches zero unless a gift saves it.",
    category: RESETS,
    fields: [secondsField(60, 300, 10)],
    enabled: true,
    verify: stateDiff("after.reset.countdownActive === true && after.reset.secondsRemaining > 0", 400),
    design: design(
      "social",
      "high",
      "A SAVE THE TOWN? card counts down while chat decides whether to rescue the run.",
      true,
    ),
  },
  {
    code: "game/reset",
    name: "Reset Game",
    description: "Wipes the current save slot and restarts the game with an empty town.",
    category: RESETS,
    fields: [],
    enabled: true,
    verify: { kind: "none", reason: "Destructive and restarts the game; verify manually on a disposable slot." },
    design: design("hinder", "high", "The town is wiped and the game restarts on an empty lot.", true),
  },
  {
    code: "game/save-reset",
    name: "Save Reset",
    description: "Runs a native save and cancels an active reset countdown.",
    category: RESETS,
    fields: [],
    enabled: true,
    verify: stateDiff("after.reset.countdownActive === false", 400),
    design: design(
      "help",
      "high",
      "The countdown freezes, TOWN SAVED stamps across the screen, and tidying continues.",
    ),
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "brick-by-brick-tidy-up",
  gameId: "game-brick-by-brick-tidy-up",
  name: "Brick by Brick: Tidy Up the Small Town!",
  engine: "unity",
  steamAppId: "5228920",
  mod: {
    stagingAutopublish: true,
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6120,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Brick by Brick/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "brick/",
        pattern: 'Register\\("brick/([a-z-]+)"',
      },
      {
        path: "games/unity/Brick by Brick/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "build/",
        pattern: 'Register\\("build/([a-z-]+)"',
      },
      {
        path: "games/unity/Brick by Brick/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "player/",
        pattern: 'Register\\("player/([a-z-]+)"',
      },
      {
        path: "games/unity/Brick by Brick/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "world/",
        pattern: 'Register\\("world/([a-z-]+)"',
      },
      {
        path: "games/unity/Brick by Brick/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "screen/",
        pattern: 'Register\\("screen/([a-z-]+)"',
      },
      {
        path: "games/unity/Brick by Brick/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "game/",
        pattern: 'Register\\("game/([a-z-]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5228920",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
