import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// ClusterTruck (Landfall, 2016; Unity 5.3.4 Mono, 32-bit, BepInEx 5 x86 on the .NET 3.5 runtime). Jump from truck to truck
// to the goal; touching the ground kills. 90 campaign levels (9 worlds x 10), Halloween and Holiday seasonal sets, and
// custom/Workshop maps. Single-player. Steam 397950, built against build 4454219.
// Design brief and build status: games/unity/ClusterTruck/docs/event-design.md.
//
// The mod draws a slim LEVEL 23 / 90 bar at the top (the game has no level counter of its own after its 3-second intro);
// it is hidden on custom maps, where Next/Previous Level are credited misses and everything else works. No leaderboard
// score or ghost is ever uploaded while the mod is loaded. Low/Double Gravity, Fat/Thin Trucks, Inverted Mouse, Bouncy
// Trucks, Earthquake and Min/Max are the game's own unfinished Twitch effects, made to stack.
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
// A repeat gift extends the running effect; a different effect on the same lane waits its turn.
const seconds = (defaultValue: string): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue,
  exampleValue: "10",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
});
const pushDirection: Field = {
  name: "direction",
  label: "Direction",
  type: "select",
  defaultValue: "random",
  exampleValue: "left",
  options: [
    { label: "Random", value: "random" },
    { label: "Left", value: "left" },
    { label: "Right", value: "right" },
    { label: "Forward", value: "forward" },
    { label: "Back", value: "back" },
  ],
  ui: { control: "segmented" },
};
// Measured on level 1 (idle rider, 3 trials each): sideways 8 m/s or less never knocked the streamer off, 12 m/s or more
// always did. Light 4, medium 8, strong 13, mega 22 m/s.
const pushStrength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  exampleValue: "strong",
  options: [
    { label: "Light", value: "light" },
    { label: "Medium", value: "medium" },
    { label: "Strong", value: "strong" },
    { label: "Mega", value: "mega" },
  ],
  ui: { control: "segmented" },
};
const throwObject: Field = {
  name: "object",
  label: "Object",
  type: "select",
  defaultValue: "random",
  exampleValue: "pumpkin",
  options: [
    { label: "Random", value: "random" },
    { label: "Snowman", value: "snowman" },
    { label: "Log", value: "log" },
    { label: "Rock", value: "rock" },
    { label: "Pumpkin", value: "pumpkin" },
    { label: "Beach Ball", value: "beach-ball" },
  ],
};
const count = (label: string, defaultValue: string, maximum: number): Field => ({
  name: "count",
  label,
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum,
  step: 1,
});
// The SAVE ME? countdown; more gifts add time.
const resetSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 5,
  maximum: 3600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const pauseSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "10",
  exampleValue: "5",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
const missed = (code: string) => `(after.commands.misses["${code}"] ?? 0) > (before.commands.misses["${code}"] ?? 0)`;
// Started, queued behind its lane, or extending the running one.
const timed = (code: string, effect: string) =>
  `${missed(code)} || ((after.effects.accepted["${code}"] ?? 0) > (before.effects.accepted["${code}"] ?? 0) && (${effect} || after.effects.pending > 0))`;
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MOD = "games/unity/ClusterTruck/src/EmbeddedServer.Mod";
const source = (file: string, prefix: string) => ({
  path: `${MOD}/${file}`,
  prefix: `${prefix}/`,
  pattern: `Register\\("${prefix}/([a-z-]+)"`,
});

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "clustertruck",
  gameId: "game-clustertruck",
  name: "ClusterTruck",
  engine: "unity",
  steamAppId: "397950",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6167,
    pathPrefix: "/api",
    hmacRequired: true,
    // One file per event family. A new family adds its file here.
    handlerSources: [
      source("Push.cs", "player"),
      source("Chaos.cs", "player"),
      source("Chaos.cs", "trucks"),
      source("Chaos.cs", "world"),
      source("Trucks.cs", "trucks"),
      source("Throw.cs", "throw"),
      source("Level.cs", "level"),
      source("Pause.cs", "game"),
      source("Reset.cs", "game"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:397950",
    ipcChannels: [],
  },
  commands: [
    // ── Player ──────────────────────────────────────────────────────────
    command(
      "player/push",
      "Push",
      "Shoves the streamer left, right, forward, back or a random way. Light and Medium keep them on the truck; Strong and Mega can knock them off.",
      "Player",
      [pushDirection, pushStrength],
      state(`${missed("player/push")} || after.push.pushes > before.push.pushes`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "Big chevrons burst across the screen the way the streamer is shoved, with PUSH! and the gifter's name.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/random-push",
      "Random Push",
      "Shoves the streamer a random way at a random strength, from a light nudge to a mega launch.",
      "Player",
      [],
      state(`${missed("player/random-push")} || after.push.pushes > before.push.pushes`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Nobody knows which way the streamer is going until the chevrons fly.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/inverted-mouse",
      "Inverted Mouse",
      "Turns the streamer's mouse left and right around for a while.",
      "Player",
      [seconds("15")],
      state(timed("player/inverted-mouse", "after.chaos.inverted")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer keeps turning the wrong way.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/min-max",
      "Min/Max",
      "The game's Min/Max effect: the streamer runs, sprints and jumps non-stop for a while, with their ability always on. Very likely to run them off a truck.",
      "Player",
      [seconds("8")],
      state(timed("player/min-max", "after.chaos.minMax")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer sprints and bunny-hops on their own, straight off the front of the truck.",
        streamerSensitive: false,
      },
    ),
    // ── Throw ───────────────────────────────────────────────────────────
    command(
      "throw/stuff",
      "Throw Stuff",
      "Viewers lob snowmen, logs, rocks, pumpkins or beach balls at the streamer. They knock the streamer about but never kill on their own.",
      "Throw",
      [throwObject, count("Amount", "3", 10)],
      state(`${missed("throw/stuff")} || after.throw.launched > before.throw.launched || after.throw.queued > 0`),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "A barrage of props comes flying in from ahead, each tagged with the gifter's name.",
        streamerSensitive: false,
      },
    ),
    command(
      "throw/rocket",
      "Fire Rocket",
      "Fires an EMP rocket at the streamer from ahead. A direct hit kills.",
      "Throw",
      [],
      state(`${missed("throw/rocket")} || after.throw.rockets > before.throw.rockets`),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A rocket streaks in head-on and the streamer has a split second to jump.",
        streamerSensitive: false,
      },
    ),
    command(
      "throw/missile",
      "Homing Missile",
      "Launches the final boss's homing missile at the streamer. It comes head-on and keeps chasing; a hit kills.",
      "Throw",
      [],
      state(`${missed("throw/missile")} || after.throw.missiles > before.throw.missiles`),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A missile locks on and chases the streamer across the trucks.",
        streamerSensitive: false,
      },
    ),
    // ── Trucks ──────────────────────────────────────────────────────────
    command(
      "trucks/spawn",
      "Spawn Trucks",
      "Drops real trucks onto the road ahead of the streamer, driving their way, each with the gifter's name on it.",
      "Trucks",
      [count("Trucks", "3", 10)],
      state(`${missed("trucks/spawn")} || after.trucks.spawned > before.trucks.spawned`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "New trucks thunder in ahead, labelled with the gifter.",
        streamerSensitive: false,
      },
    ),
    command(
      "trucks/fat",
      "Fat Trucks",
      "Every truck grows to about twice its width for a while: easier landings.",
      "Trucks",
      [seconds("20")],
      state(timed("trucks/fat", "after.chaos.truckWidth > 1")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The trucks swell into huge wide slabs.",
        streamerSensitive: false,
      },
    ),
    command(
      "trucks/thin",
      "Thin Trucks",
      "Every truck shrinks to a quarter of its width for a while: landings get really hard.",
      "Trucks",
      [seconds("15")],
      state(timed("trucks/thin", "after.chaos.truckWidth < 1")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The trucks squeeze into thin slivers and the streamer has to thread the jumps.",
        streamerSensitive: false,
      },
    ),
    command(
      "trucks/bouncy",
      "Bouncy Trucks",
      "For a while, everything the streamer touches launches them back up into the air.",
      "Trucks",
      [seconds("15")],
      state(timed("trucks/bouncy", "after.chaos.bouncy")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Every landing becomes a trampoline bounce.",
        streamerSensitive: false,
      },
    ),
    command(
      "trucks/explode",
      "Explode Trucks",
      "Blows up the trucks nearest the streamer, never the one they are standing on. The blast can set off more trucks.",
      "Trucks",
      [count("Trucks", "3", 20)],
      state(`${missed("trucks/explode")} || after.chaos.exploded > before.chaos.exploded`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The trucks around the streamer go up in fireballs.",
        streamerSensitive: false,
      },
    ),
    // ── World ───────────────────────────────────────────────────────────
    command(
      "world/low-gravity",
      "Low Gravity",
      "Gravity drops to about a third for a while: huge floaty jumps.",
      "World",
      [seconds("20")],
      state(timed("world/low-gravity", "after.chaos.gravity > -9")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer floats between trucks like on the moon.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/double-gravity",
      "Double Gravity",
      "Gravity roughly doubles for a while: short, heavy jumps.",
      "World",
      [seconds("15")],
      state(timed("world/double-gravity", "after.chaos.gravity < -10")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every jump falls short and lands like a brick.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/earthquake",
      "Earthquake",
      "The ground shakes for a while: trucks get kicked up into the air and the camera shakes.",
      "World",
      [seconds("10")],
      state(timed("world/earthquake", "after.chaos.quake")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Trucks hop and buck under the streamer while the screen rattles.",
        streamerSensitive: false,
      },
    ),
    // ── Level ───────────────────────────────────────────────────────────
    command(
      "level/next",
      "Next Level",
      "Skips the streamer to the next level. It doesn't count the level as completed. On a custom map it does nothing.",
      "Level",
      [],
      state(`${missed("level/next")} || after.levelControl.skips > before.levelControl.skips`, 1500),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The level bar ticks up and the next level loads.",
        streamerSensitive: false,
      },
    ),
    command(
      "level/previous",
      "Previous Level",
      "Sends the streamer back one level. On level 1 or a custom map it does nothing.",
      "Level",
      [],
      state(`${missed("level/previous")} || after.levelControl.skips > before.levelControl.skips`, 1500),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The level bar ticks back and the previous level loads.",
        streamerSensitive: false,
      },
    ),
    command(
      "level/restart",
      "Restart Level",
      "Restarts the level the streamer is on, custom maps included.",
      "Level",
      [],
      state("after.levelControl.restarts > before.levelControl.restarts", 1500),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Back to the start of the level.",
        streamerSensitive: false,
      },
    ),
    command(
      "game/pause",
      "Pause Game",
      "Freezes the game behind a PAUSED countdown. The streamer can't move, pause or restart until it ends. More gifts add time.",
      "Level",
      [pauseSeconds],
      state(`${missed("game/pause")} || (after.pause.pauses > before.pause.pauses && after.pause.active)`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Everything stops mid-air under a big PAUSED countdown.",
        streamerSensitive: false,
      },
    ),
    // ── Reset ───────────────────────────────────────────────────────────
    command(
      "game/reset",
      "Reset Game",
      "Wipes all of the streamer's ClusterTruck progress, including the progress Steam keeps: completed levels, points and abilities. Starts again at Level 1:1. A backup of the old progress is kept.",
      "Reset",
      [],
      // Wipes the progress and loads level 1:1, which would break every state-diff after it.
      {
        kind: "none",
        reason: "Wipes progress (Steam stats included) and loads level 1:1; checked by hand on the bench.",
      },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Back to Level 1:1 with everything locked again.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Freezes the game behind a big SAVE ME? countdown. If nobody saves the streamer before it hits zero, all progress is wiped. More gifts add time.",
      "Reset",
      [resetSeconds],
      state(`after.reset.phase === "countdown" && after.reset.frozen && after.reset.timers > before.reset.timers`, 800),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The game freezes under a giant SAVE ME? countdown.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-save",
      "Reset Game Save",
      "Calls off a reset countdown so the streamer can play on.",
      "Reset",
      [],
      state(
        `${missed("game/reset-save")} || (after.reset.saves > before.reset.saves && after.reset.phase === "idle" && !after.reset.frozen)`,
        800,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "SAVED! The countdown stops and the game unfreezes.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
