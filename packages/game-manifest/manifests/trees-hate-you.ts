import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Trees Hate You (Steam 4171850, tykenn games, Unity 6000.3 Mono / BepInEx 5.4.23.5 since game build 26832045;
// IL2CPP / BepInEx 6 be.755 up to mod v0.1.3).
// A third-person, one-hit-death trap course where every tree is a trap; death auto-respawns at the last checkpoint,
// so hinder events are funny rather than punishing. Single-player only.
// Design brief + hook spike: games/unity/Trees Hate You/docs/event-design.md. Gifts never write the Steam-cloud save beyond
// what the game itself saves: checkpoint gifts and Reset Game move the current checkpoint, as reaching one does.

const MOD_DIR = "games/unity/Trees Hate You/src/EmbeddedServer.Mod";
const MOD = `${MOD_DIR}/Commands.cs`;

// No maximum: a repeat adds to the time left.
function secondsField(defaultValue: number, minimum = 1): Field {
  return {
    name: "seconds",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue * 2),
    minimum,
    step: 1,
    ui: { control: "input", suffix: "seconds" },
  };
}

// Shown on the in-game overlay next to the effect.
const attributionField: Field = {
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

const strengthField: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "2",
  exampleValue: "3",
  options: [
    { label: "Gentle", value: "1" },
    { label: "Strong", value: "2" },
    { label: "Gale", value: "3" },
  ],
  ui: { control: "segmented" },
};

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
}

/** A timed effect took the gift (started, queued behind another on its lane, or extended). */
function timedAccepted(code: string): Verify {
  return stateDiff(`(after.effects.accepted["${code}"] || 0) > (before.effects.accepted["${code}"] || 0)`, 600);
}

/**
 * The effect landed, the gift was an honest credited miss, or it is waiting in the mod's hold queue (hazards wait while
 * the streamer is dead or a level loads, then fire in order).
 */
function orMissed(assert: string, code: string): string {
  return (
    `(${assert}) || (after.commands.misses["${code}"] || 0) > (before.commands.misses["${code}"] || 0)` +
    ` || (after.held.byCode["${code}"] || 0) > (before.held.byCode["${code}"] || 0)`
  );
}

function design(
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design {
  return { intent, intensity, viewerFacing, streamerSensitive };
}

const PLAYER = "Player";
const CONTROLS = "Controls";
const CAMERA = "Camera";
const HAZARDS = "Hazards";
const CHECKPOINTS = "Checkpoints";
const RESETS = "Game Resets";

const commands: Command[] = [
  {
    code: "player/shield",
    name: "Shield",
    description:
      "Gives the streamer a shield that absorbs their next death. Shields stack, one per gift, and stay until a trap uses them.",
    category: PLAYER,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.shield.given > before.shield.given", 500),
    design: design("help", "medium", "The next tree that should have flattened the streamer bounces off a shield."),
  },
  {
    code: "player/speed-up",
    name: "Speed Up",
    description: "The streamer runs much faster for a while. Repeated gifts add their time.",
    category: PLAYER,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("player/speed-up"),
    design: design(
      "chaos",
      "medium",
      "The streamer sprints through the forest, straight into traps they can't stop for.",
    ),
  },
  {
    code: "player/slow-down",
    name: "Slow Down",
    description: "The streamer walks at half speed for a while. Repeated gifts add their time.",
    category: PLAYER,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("player/slow-down"),
    design: design("hinder", "medium", "The streamer crawls past the trees that are waiting to punch them."),
  },
  {
    code: "controls/reverse",
    name: "Reverse Controls",
    description: "Left is right and forward is back for a while. Repeated gifts add their time.",
    category: CONTROLS,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("controls/reverse"),
    design: design("challenge", "high", "Every step goes the opposite way, right next to the traps."),
  },
  {
    code: "player/wind-push",
    name: "Wind Push",
    description: "A gust of wind shoves the streamer in a random direction.",
    category: CONTROLS,
    fields: [strengthField, attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.push.count > before.push.count", "player/wind-push"), 600),
    design: design("chaos", "medium", "A sudden gust blows the streamer sideways, maybe into a tree."),
  },
  {
    code: "hazard/present-bomb",
    name: "Present Bomb",
    description:
      "Drops one of the game's exploding presents right in front of the streamer. They have a moment to run before it blows up.",
    category: HAZARDS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.presents.spawned > before.presents.spawned", "hazard/present-bomb"), 800),
    design: design("hinder", "high", "A flashing present lands at the streamer's feet: run!"),
  },
  {
    code: "camera/upside-down",
    name: "Upside Down",
    description: "Turns the camera upside down for a while. The controls stay the same. Repeated gifts add their time.",
    category: CAMERA,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("camera/upside-down"),
    design: design("challenge", "medium", "The whole forest flips over while the streamer tries to dodge traps."),
  },
  {
    code: "player/giant",
    name: "Giant Player",
    description: "The streamer grows to twice their size for a while. Repeated gifts add their time.",
    category: PLAYER,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("player/giant"),
    design: design("cosmetic", "low", "The streamer becomes a giant stomping through the trap forest."),
  },
  {
    code: "player/tiny",
    name: "Tiny Player",
    description: "The streamer shrinks to half their size for a while. Repeated gifts add their time.",
    category: PLAYER,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("player/tiny"),
    design: design("cosmetic", "low", "The streamer shrinks to a tiny hiker among huge, hateful trees."),
  },
  {
    code: "player/kill",
    name: "Kill Player",
    description:
      "Instantly kills the streamer, who respawns at their last checkpoint. A shield absorbs it. Off by default.",
    category: PLAYER,
    fields: [attributionField],
    enabled: false,
    verify: stateDiff(orMissed("after.kills > before.kills", "player/kill"), 800),
    design: design("hinder", "high", "The streamer drops on the spot and respawns at their last checkpoint.", true),
  },
  {
    code: "hazard/gun-tree",
    name: "Gun Tree",
    description:
      "One of the game's gun trees appears beside the streamer, revolver turned their way. Close enough and it fires at once; further away it waits as a trap. Gone after the chosen time.",
    category: HAZARDS,
    fields: [
      {
        name: "distance",
        label: "Distance",
        type: "number",
        defaultValue: "4",
        exampleValue: "4",
        minimum: 2,
        maximum: 15,
        step: 1,
        ui: { control: "slider", suffix: "metres" },
      },
      secondsField(30),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.spawns.gunTrees > before.spawns.gunTrees", "hazard/gun-tree"), 800),
    design: design("hinder", "high", "A tree beside the streamer sprouts a revolver and takes aim."),
  },
  {
    code: "hazard/chasing-tree",
    name: "Chasing Tree",
    description:
      "A tree appears a distance away and charges at the streamer, who has to dodge it. Gone after the chosen time or once it gets them.",
    category: HAZARDS,
    fields: [
      {
        name: "distance",
        label: "Distance",
        type: "number",
        defaultValue: "10",
        exampleValue: "10",
        minimum: 4,
        maximum: 30,
        step: 1,
        ui: { control: "slider", suffix: "metres" },
      },
      {
        name: "speed",
        label: "Speed",
        type: "select",
        defaultValue: "0",
        exampleValue: "0",
        options: [
          { label: "Normal", value: "0" },
          { label: "Fast", value: "15" },
          { label: "Very fast", value: "22" },
        ],
        ui: { control: "segmented" },
      },
      secondsField(20),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.spawns.chasers > before.spawns.chasers", "hazard/chasing-tree"), 800),
    design: design("hinder", "high", "A tree tears out of the ground and runs at the streamer."),
  },
  {
    code: "hazard/spike-tree",
    name: "Spike Tree",
    description:
      "A spike tree bursts out of the ground and flings the streamer into the air. At distance 0 it erupts right under them; further away it waits as a trap.",
    category: HAZARDS,
    fields: [
      {
        name: "distance",
        label: "Distance",
        type: "number",
        defaultValue: "0",
        exampleValue: "0",
        minimum: 0,
        maximum: 8,
        step: 1,
        ui: { control: "slider", suffix: "metres" },
      },
      secondsField(8, 2),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.spawns.spikes > before.spawns.spikes", "hazard/spike-tree"), 800),
    design: design("hinder", "high", "The ground under the streamer erupts into a spiked tree and launches them."),
  },
  {
    code: "hazard/bazooka-tree",
    name: "Bazooka Tree",
    description: "A bazooka tree appears a distance away, turns to the streamer and fires a rocket at them.",
    category: HAZARDS,
    fields: [
      {
        name: "distance",
        label: "Distance",
        type: "number",
        defaultValue: "8",
        exampleValue: "8",
        minimum: 5,
        maximum: 15,
        step: 1,
        ui: { control: "slider", suffix: "metres" },
      },
      secondsField(12, 4),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.spawns.bazookas > before.spawns.bazookas", "hazard/bazooka-tree"), 800),
    design: design("hinder", "high", "A tree pulls out a rocket launcher and fires at the streamer."),
  },
  {
    code: "hazard/coconut-volley",
    name: "Coconut Volley",
    description: "A palm tree pops up about 14 metres away and throws three coconuts at the streamer.",
    category: HAZARDS,
    fields: [secondsField(9, 3), attributionField],
    enabled: true,
    verify: stateDiff(
      orMissed("after.spawns.coconutVolleys > before.spawns.coconutVolleys", "hazard/coconut-volley"),
      800,
    ),
    design: design("hinder", "high", "Three coconuts come flying in from a palm across the clearing."),
  },
  {
    code: "hazard/hand-tree",
    name: "Hand Tree",
    description: "A hand tree appears right beside the streamer, grabs them and hurls them into the sky.",
    category: HAZARDS,
    fields: [secondsField(8, 3), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.spawns.handTrees > before.spawns.handTrees", "hazard/hand-tree"), 800),
    design: design("hinder", "high", "A giant wooden hand grabs the streamer and throws them skyward."),
  },
  {
    code: "hazard/present-rain",
    name: "Present Rain",
    description: "Exploding presents rain down around the streamer, landing one after another. Works in every level.",
    category: HAZARDS,
    fields: [
      {
        name: "count",
        label: "Presents",
        type: "number",
        defaultValue: "5",
        exampleValue: "5",
        minimum: 1,
        maximum: 12,
        step: 1,
        ui: { control: "slider" },
      },
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.spawns.presentRains > before.spawns.presentRains", "hazard/present-rain"), 800),
    design: design("hinder", "high", "Flashing presents fall from the sky all around the streamer."),
  },
  {
    code: "checkpoint/forward",
    name: "Forward One Checkpoint",
    description:
      "Moves the streamer forward one checkpoint. Every gift counts: five gifts move five checkpoints, one after another.",
    category: CHECKPOINTS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.checkpoint.forward > before.checkpoint.forward", 500),
    design: design("help", "high", "The streamer is carried forward to the next checkpoint.", true),
  },
  {
    code: "checkpoint/back",
    name: "Back One Checkpoint",
    description:
      "Moves the streamer back one checkpoint. Every gift counts: five gifts move five checkpoints back, one after another.",
    category: CHECKPOINTS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.checkpoint.back > before.checkpoint.back", 500),
    design: design("hinder", "high", "The streamer is sent back to the previous checkpoint.", true),
  },
  {
    code: "checkpoint/respawn",
    name: "Respawn At Checkpoint",
    description: "Sends the streamer back to the checkpoint they last reached.",
    category: CHECKPOINTS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.checkpoint.respawns > before.checkpoint.respawns", 500),
    design: design("hinder", "medium", "The streamer snaps back to their current checkpoint.", true),
  },
  {
    code: "game/reset-timer",
    name: "Reset Game Timer",
    description:
      "Freezes the game behind a big SAVE THE HIKE? countdown. At zero the level restarts from its first checkpoint, unless someone sends Reset Game Save first. Repeated gifts add their time.",
    category: RESETS,
    fields: [
      {
        name: "seconds",
        label: "Countdown",
        type: "number",
        defaultValue: "60",
        exampleValue: "60",
        minimum: 10,
        maximum: 600,
        step: 1,
        ui: { control: "slider", suffix: "seconds" },
      },
      attributionField,
    ],
    enabled: true,
    verify: stateDiff("after.reset.countdownActive === true && after.reset.secondsRemaining > 0", 500),
    design: design(
      "challenge",
      "high",
      "A giant wooden SAVE THE HIKE? sign counts down in the middle of the screen; chat has until zero to save it.",
      true,
    ),
  },
  {
    code: "game/reset-save",
    name: "Reset Game Save",
    description:
      "Cancels a running reset countdown and the hike carries on. With no countdown running it does nothing.",
    category: RESETS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.reset.countdownActive === false && after.reset.saves > before.reset.saves", 500),
    design: design("help", "high", "HIKE SAVED! The countdown stops and the hike carries on."),
  },
  {
    code: "game/reset-run",
    name: "Reset Game",
    description: "Restarts the current level from its first checkpoint, with every trap reset.",
    category: RESETS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.reset.runs > before.reset.runs", "game/reset-run"), 1500),
    design: design("hinder", "high", "THE TREES WIN: the level starts over from the first checkpoint.", true),
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "trees-hate-you",
  gameId: "game-trees-hate-you",
  name: "Trees Hate You",
  engine: "unity",
  steamAppId: "4171850",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6168,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      { path: MOD, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: MOD, prefix: "controls/", pattern: 'Register\\("controls/([a-z-]+)"' },
      { path: MOD, prefix: "hazard/", pattern: 'Register\\("hazard/([a-z-]+)"' },
      { path: MOD, prefix: "camera/", pattern: 'Register\\("camera/([a-z-]+)"' },
      { path: `${MOD_DIR}/Spawns.cs`, prefix: "hazard/", pattern: 'Register\\("hazard/([a-z-]+)"' },
      { path: `${MOD_DIR}/SpawnsMore.cs`, prefix: "hazard/", pattern: 'Register\\("hazard/([a-z-]+)"' },
      { path: `${MOD_DIR}/Checkpoints.cs`, prefix: "checkpoint/", pattern: 'Register\\("checkpoint/([a-z-]+)"' },
      { path: `${MOD_DIR}/Reset.cs`, prefix: "game/", pattern: 'Register\\("game/([a-z-]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4171850",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
