import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Fluff'n'Roll (Unity 2022.3.15f1 Mono / BepInEx 5). Tilt the world to roll a fluffy ball through a short obstacle
// level before a 60-second countdown runs out; 80 levels in 5 worlds of 16. Single-player; a fall or time-out instantly
// reloads the level. Steam 3321020, built against build 24768715. Design brief and the v0.1.0 contract (§7, plus the
// §8 additions: Jail, Tilt, Yeet Ball, burst-coalesced level skipping, the mod's own top HUD timer; §9 v0.1.1: the
// Giant / Tiny size queue, named shove strengths, Slow Down removed, the Reset Game Timer countdown card):
// games/unity/Fluff n Roll/docs/event-design.md.
//
// Every timed effect survives a death/restart scene reload for its remaining time, and a repeat gift extends the running
// effect instead of stacking strength. Achievements and stats are blocked while the mod is loaded.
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
// A repeat gift extends the running effect and never stacks strength.
const seconds = (defaultValue: string): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
});
// Shove strength: four named pushes (Ball.cs ShoveForce: high 14, medium 10, small 7, lite 4 m/s). High is the
// v0.1.0 push. The mod still honours a numeric `force` from a mapping saved before v0.1.1.
const shoveStrength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "high",
  exampleValue: "medium",
  options: [
    { label: "High", value: "high" },
    { label: "Medium", value: "medium" },
    { label: "Small", value: "small" },
    { label: "Lite", value: "lite" },
  ],
  ui: { control: "segmented" },
};
// Impulse strength, the game's own Bumper pattern (a bumper is 35).
const force = (defaultValue: string): Field => ({
  name: "force",
  label: "Force",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 3,
  maximum: 40,
  step: 1,
});
const direction: Field = {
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
// Rolling force as a percentage of normal.
const speed = (defaultValue: string, minimum: number, maximum: number): Field => ({
  name: "speed",
  label: "Speed",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum,
  maximum,
  step: 5,
  ui: { control: "input", suffix: "%" },
});
// Seconds added to or taken off the 60-second level timer.
const timerSeconds: Field = {
  name: "seconds",
  label: "Time",
  type: "number",
  defaultValue: "10",
  exampleValue: "15",
  minimum: 1,
  maximum: 60,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const color: Field = {
  name: "color",
  label: "Color",
  type: "select",
  defaultValue: "random",
  exampleValue: "pink",
  options: [
    { label: "Random", value: "random" },
    { label: "Red", value: "red" },
    { label: "Orange", value: "orange" },
    { label: "Yellow", value: "yellow" },
    { label: "Green", value: "green" },
    { label: "Blue", value: "blue" },
    { label: "Purple", value: "purple" },
    { label: "Pink", value: "pink" },
    { label: "Black", value: "black" },
    { label: "White", value: "white" },
  ],
};
// The reset countdown; more gifts add time. The mod clamps a gift to 5-600 s (Reset.cs).
const resetSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 5,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
// Jail sentence per gift. Every gift adds its seconds; the total has no cap.
const jailSeconds = (defaultValue: string): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
});
// Tilt: how long the world is pushed one way.
const tiltSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "2",
  exampleValue: "2",
  minimum: 1,
  maximum: 30,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
// Forced stick input added to the streamer's own: at 100% they can just about hold it back, at 200% they can't.
const strength: Field = {
  name: "strength",
  label: "Strength",
  type: "number",
  defaultValue: "100",
  exampleValue: "100",
  minimum: 25,
  maximum: 200,
  step: 5,
  ui: { control: "input", suffix: "%" },
};
// Yeet: a huge impulse with a strong upward arc that often throws the ball off the map.
const yeetForce: Field = {
  name: "force",
  label: "Force",
  type: "number",
  defaultValue: "45",
  exampleValue: "45",
  minimum: 15,
  maximum: 100,
  step: 1,
};
const yeetDirection: Field = {
  name: "direction",
  label: "Direction",
  type: "select",
  defaultValue: "random",
  exampleValue: "forward",
  options: [
    { label: "Random", value: "random" },
    { label: "Forward", value: "forward" },
    { label: "Back", value: "back" },
    { label: "Left", value: "left" },
    { label: "Right", value: "right" },
  ],
  ui: { control: "segmented" },
};

const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
const ok = (code: string) => `(after.commands.ok["${code}"] ?? 0) > (before.commands.ok["${code}"] ?? 0)`;
// A gift that arrives during a death wipe or a load is queued (it counts ok or miss when the level is back).
const miss = (code: string) =>
  `(after.commands.misses["${code}"] ?? 0) > (before.commands.misses["${code}"] ?? 0) || (after.commands.queued?.["${code}"] ?? 0) > (before.commands.queued?.["${code}"] ?? 0)`;
// Remaining seconds of a running timed effect.
const act = (code: string) => `(after.effects.active["${code}"] ?? 0) > 0`;
// Refused (menu, celebration, paused, nothing to act on), queued, or handled with the extra effect check.
const missOr = (code: string, effect?: string) =>
  effect ? `${miss(code)} || (${ok(code)} && ${effect})` : `${miss(code)} || ${ok(code)}`;
const timed = (code: string, extra?: string) => state(missOr(code, extra ? `${act(code)} && ${extra}` : act(code)));
// Giant / Tiny: running at the new size, or waiting in the size queue behind the other size (v0.1.1).
const sized = (code: string, scale: string) =>
  state(
    missOr(code, `(${act(code)} && ${scale}) || (after.effects.size?.queue ?? []).some((q) => q.code === "${code}")`),
  );
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MOD = "games/unity/Fluff n Roll/src/EmbeddedServer.Mod";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "fluff-n-roll",
  gameId: "game-fluff-n-roll",
  name: "Fluff'n'Roll",
  engine: "unity",
  steamAppId: "3321020",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6171,
    pathPrefix: "/api",
    hmacRequired: true,
    // One file per event family. A new family adds its file here.
    handlerSources: [
      { path: `${MOD}/Ball.cs`, prefix: "ball/", pattern: 'Register\\("ball/([a-z_-]+)"' },
      { path: `${MOD}/Look.cs`, prefix: "ball/", pattern: 'Register\\("ball/([a-z_-]+)"' },
      { path: `${MOD}/Timer.cs`, prefix: "timer/", pattern: 'Register\\("timer/([a-z_-]+)"' },
      { path: `${MOD}/Controls.cs`, prefix: "controls/", pattern: 'Register\\("controls/([a-z_-]+)"' },
      { path: `${MOD}/Controls.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z_-]+)"' },
      { path: `${MOD}/Camera.cs`, prefix: "camera/", pattern: 'Register\\("camera/([a-z_-]+)"' },
      { path: `${MOD}/Camera.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z_-]+)"' },
      { path: `${MOD}/World.cs`, prefix: "floor/", pattern: 'Register\\("floor/([a-z_-]+)"' },
      { path: `${MOD}/World.cs`, prefix: "gravity/", pattern: 'Register\\("gravity/([a-z_-]+)"' },
      { path: `${MOD}/World.cs`, prefix: "time/", pattern: 'Register\\("time/([a-z_-]+)"' },
      { path: `${MOD}/World.cs`, prefix: "platforms/", pattern: 'Register\\("platforms/([a-z_-]+)"' },
      { path: `${MOD}/Jail.cs`, prefix: "jail/", pattern: 'Register\\("jail/([a-z_-]+)"' },
      { path: `${MOD}/Level.cs`, prefix: "level/", pattern: 'Register\\("level/([a-z_-]+)"' },
      { path: `${MOD}/Reset.cs`, prefix: "game/", pattern: 'Register\\("game/([a-z_-]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:3321020",
    ipcChannels: [],
  },
  commands: [
    // ── Ball ────────────────────────────────────────────────────────────
    command(
      "ball/shove",
      "Shove Ball",
      "Punts the ball to the left, the right, forward, back or a random side, with the game's own bumper hit. Set how hard.",
      "Ball",
      [shoveStrength, direction],
      state(missOr("ball/shove", "after.ball.impulses > before.ball.impulses")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The ball gets punted sideways with a bumper bang and the streamer scrambles to save it.",
        streamerSensitive: false,
      },
    ),
    command(
      "ball/launch",
      "Launch Ball",
      "Pops the ball straight up into the air. The streamer has to land it.",
      "Ball",
      [force("16")],
      state(missOr("ball/launch", "after.ball.impulses > before.ball.impulses")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The ball shoots up into the air and the streamer tries to land it.",
        streamerSensitive: false,
      },
    ),
    command(
      "ball/yeet",
      "Yeet Ball",
      "Throws the ball far away in a big arc, forward, back, left, right or a random way. It often flies right off the level. Set how hard.",
      "Ball",
      [yeetForce, yeetDirection],
      state(missOr("ball/yeet", "after.ball.impulses > before.ball.impulses")),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The ball gets hurled into the distance and usually sails clean off the map.",
        streamerSensitive: true,
      },
    ),
    command(
      "ball/stop",
      "Stop Ball",
      "Stops the ball dead. All its speed is gone.",
      "Ball",
      [],
      state(missOr("ball/stop")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The ball freezes mid-roll and loses all its speed.",
        streamerSensitive: false,
      },
    ),
    command(
      "ball/turbo",
      "Speed Up",
      "The ball rolls much faster for a while. Set how fast.",
      "Ball",
      [seconds("10"), speed("250", 120, 500)],
      timed("ball/turbo"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The speedometer spikes and the ball gets twitchy-fast.",
        streamerSensitive: false,
      },
    ),
    command(
      "ball/giant",
      "Giant Ball",
      "The ball grows huge for a while. If Tiny Ball is running, it waits its turn and starts right after.",
      "Ball",
      [seconds("10")],
      sized("ball/giant", "after.ball.scale > 1"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The fluff balloons to a giant size.",
        streamerSensitive: false,
      },
    ),
    command(
      "ball/tiny",
      "Tiny Ball",
      "The ball shrinks to a tiny size for a while. If Giant Ball is running, it waits its turn and starts right after.",
      "Ball",
      [seconds("10")],
      sized("ball/tiny", "after.ball.scale < 1"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The fluff shrinks to a tiny pom-pom.",
        streamerSensitive: false,
      },
    ),
    // ── Timer ───────────────────────────────────────────────────────────
    command(
      "timer/add",
      "Add Time",
      "Adds seconds to the level timer.",
      "Timer",
      [timerSeconds],
      state(missOr("timer/add", "after.run.timer > before.run.timer")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The HUD timer pops up and the streamer gets some breathing room.",
        streamerSensitive: false,
      },
    ),
    command(
      "timer/remove",
      "Remove Time",
      "Takes seconds off the level timer. It always leaves at least 3 seconds.",
      "Timer",
      [timerSeconds],
      state(missOr("timer/remove", "after.run.timer < before.run.timer")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The HUD timer pops and drops; the streamer's stars slip away.",
        streamerSensitive: false,
      },
    ),
    // ── Controls ────────────────────────────────────────────────────────
    command(
      "controls/reverse",
      "Reverse Controls",
      "Flips the streamer's controls for a while: left is right and forward is back.",
      "Controls",
      [seconds("12")],
      timed("controls/reverse", "after.controls.reversed === true"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer tilts left and the ball rolls right.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/tilt",
      "Tilt",
      "Tilts the world one way for a few seconds, as if someone else were pushing the stick: forward, back, left, right or a random way. The streamer can fight it. Set how strong.",
      "Controls",
      [tiltSeconds, strength, direction],
      state(missOr("world/tilt", act("world/tilt")), 300),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole level leans one way and the streamer fights to keep the ball on track.",
        streamerSensitive: false,
      },
    ),
    // ── Camera ──────────────────────────────────────────────────────────
    command(
      "camera/upside_down",
      "Upside Down",
      "Rolls the view upside down for a while. Left and right swap too.",
      "Camera",
      [seconds("12")],
      timed("camera/upside_down"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole view rolls over and the controls go mirror-image.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/shake",
      "Shake Screen",
      "Shakes the screen for a few seconds.",
      "Camera",
      [seconds("4")],
      state(missOr("camera/shake")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The screen rumbles like an earthquake.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/tilt_max",
      "Max Tilt",
      "The world tilts twice as far for a while. It looks wild but rolls the same.",
      "Camera",
      [seconds("10")],
      timed("world/tilt_max"),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The level swings to dramatic, dizzying angles.",
        streamerSensitive: false,
      },
    ),
    // ── World ───────────────────────────────────────────────────────────
    command(
      "floor/ice",
      "Ice Floor",
      "Every surface turns to ice for a while: the ball slides and is hard to stop.",
      "World",
      [seconds("10")],
      timed("floor/ice"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The floor goes slippery and the ball won't stop sliding.",
        streamerSensitive: false,
      },
    ),
    command(
      "gravity/low",
      "Low Gravity",
      "Lowers gravity for a while: the ball floats and bounces high.",
      "World",
      [seconds("10")],
      timed("gravity/low"),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The ball floats over gaps and bounces sky-high.",
        streamerSensitive: false,
      },
    ),
    command(
      "time/slowmo",
      "Slow Motion",
      "Slows the whole game down for a few seconds. The level timer slows too.",
      "World",
      [seconds("6")],
      timed("time/slowmo"),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The level goes into bullet time, clock and all.",
        streamerSensitive: false,
      },
    ),
    command(
      "platforms/fast",
      "Fast Platforms",
      "Moving platforms move three times as fast for a while. Only works on levels that have moving platforms.",
      "World",
      [seconds("10")],
      timed("platforms/fast"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The moving platforms whip around at triple speed.",
        streamerSensitive: false,
      },
    ),
    // ── Look ────────────────────────────────────────────────────────────
    command(
      "ball/color",
      "Change Color",
      "Paints the ball a new color until the level reloads.",
      "Look",
      [color],
      state(missOr("ball/color")),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The fluff turns a new color.",
        streamerSensitive: false,
      },
    ),
    command("ball/hat", "Change Hat", "Puts a random hat on the ball.", "Look", [], state(missOr("ball/hat")), {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The fluff pops on a random hat.",
      streamerSensitive: false,
    }),
    // ── Jail ────────────────────────────────────────────────────────────
    command(
      "jail/put",
      "Jail",
      "Locks the ball in a cage where it is: it can't roll and the level timer pauses until the time runs out. Every Jail gift adds time, with no limit.",
      "Jail",
      [jailSeconds("12")],
      state(missOr("jail/put", "after.jail.active && after.jail.remaining > 0")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A cage snaps around the ball and a JAIL countdown appears on screen.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/reduce",
      "Reduce Jail Time",
      "Takes time off the ball's jail sentence. If it runs out, the ball is free.",
      "Jail",
      [jailSeconds("6")],
      state(`${miss("jail/reduce")} || after.jail.remaining < before.jail.remaining`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The JAIL countdown drops.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/release",
      "Release from Jail",
      "Frees the ball from jail straight away.",
      "Jail",
      [],
      state(`${miss("jail/release")} || (before.jail.active && !after.jail.active)`),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The cage vanishes and the ball rolls free.",
        streamerSensitive: false,
      },
    ),
    // ── Level ───────────────────────────────────────────────────────────
    command(
      "level/restart",
      "Restart Level",
      "Sends the streamer back to the start of the level.",
      "Level",
      [],
      state(missOr("level/restart", "after.lifecycle.sceneLoads > before.lifecycle.sceneLoads"), 3000),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Screen wipe: the fluff is back at the start line.",
        streamerSensitive: true,
      },
    ),
    command(
      "level/next",
      "Next Level",
      "Skips the streamer to the next level, crossing into the next world and even into one they haven't unlocked yet. Gifts in a burst add up: 5 Next Level gifts jump 5 levels at once.",
      "Level",
      [],
      state(missOr("level/next", "after.lifecycle.level === before.lifecycle.level + 1"), 3000),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The level is skipped and the next one loads.",
        streamerSensitive: false,
      },
    ),
    command(
      "level/previous",
      "Previous Level",
      "Sends the streamer back to the previous level, crossing back into the previous world if needed. Gifts in a burst add up: 5 Previous Level gifts jump back 5 levels at once.",
      "Level",
      [],
      state(missOr("level/previous", "after.lifecycle.level === before.lifecycle.level - 1"), 3000),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer gets bumped back a level.",
        streamerSensitive: false,
      },
    ),
    // ── Reset ───────────────────────────────────────────────────────────
    command(
      "game/reset",
      "Reset Game",
      "Deletes the streamer's save and starts a brand new game from the first level: all their stars, coins and hats are gone.",
      "Reset",
      [],
      // Deletes the save and reloads into a new game, which would break every state-diff after it.
      { kind: "none", reason: "Deletes the save and reloads into a new game; checked by hand on the bench." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The game reloads at level 1 with every star wiped.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Freezes the ball behind a big countdown. If nobody saves the streamer before it hits zero, the save is deleted and a new game starts. More gifts add time.",
      "Reset",
      [resetSeconds],
      state("after.reset.active && after.reset.frozen && after.reset.timers > before.reset.timers", 800),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The ball freezes under a giant reset countdown.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-save",
      "Reset Game Save",
      "Calls off a reset countdown and saves the game, so the streamer can play on. With no countdown running it just saves.",
      "Reset",
      [],
      state("after.reset.saves > before.reset.saves && !after.reset.active && !after.reset.frozen", 800),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "SAVED! The countdown stops and the ball unfreezes.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
