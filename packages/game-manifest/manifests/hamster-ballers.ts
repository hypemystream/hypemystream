import type { Command, Design, Field, GameManifest, HandlerSource } from "../src/schema";

// Hamster Ballers (Steam 4195910, Unity 6000.3.9 Mono / BepInEx 5.4.23.5, Photon Quantum 3). One vertical course of
// 16 checkpoints (0 = start). The ball, hamsters and checkpoints live in Quantum's deterministic simulation, so
// gameplay events run inside the simulation tick; control events rewrite the local player's networked input.
// Design brief: games/unity/Hamster Ballers/docs/event-design.md.

// EffectModule.Events.cs registers every command as `Code = "<prefix>/<sub>"` or through a helper
// (`TimedSim("ball/moon_gravity", ...)`), so each prefix scans for its quoted code strings.
// The reset trio (`game/*`) lives in EffectModule.Reset.cs.
const MOD = "games/unity/Hamster Ballers/src/EmbeddedServer.Mod";
const source = (prefix: string, file = "EffectModule.Events.cs"): HandlerSource => ({
  path: `${MOD}/${file}`,
  prefix: `${prefix}/`,
  pattern: `"${prefix}/([a-z_]+)"`,
});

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

const duration = (defaultSeconds: number, minimum: number, maximum: number): Field => ({
  name: "duration",
  label: "Duration",
  type: "number",
  defaultValue: String(defaultSeconds),
  exampleValue: String(defaultSeconds),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const saves: Field = {
  name: "amount",
  label: "Saves",
  type: "number",
  defaultValue: "1",
  exampleValue: "2",
  minimum: 1,
  maximum: 5,
  step: 1,
  ui: { control: "slider" },
};

const rewindBy: Field = {
  name: "seconds",
  label: "Rewind by",
  type: "number",
  defaultValue: "10",
  exampleValue: "5",
  minimum: 3,
  maximum: 20,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
};

// /api/state carries the engine counters (stats), the running effects, the ball and the sim modifiers. A gift is
// accepted when it took effect, or when it queued / extended / merged behind a busy lane.
const accepted = (specific: string) =>
  `after.ready === true && ((${specific}) || after.stats.queued > before.stats.queued || after.stats.extended > before.stats.extended || after.stats.merged > before.stats.merged)`;
const running = (code: string) => `after.effects.some((e) => e.code === "${code}")`;
const FIRED = "after.stats.fired > before.stats.fired";

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  specific: string,
  design: Design,
  settleMs = 1200,
): Command => ({
  code,
  name,
  description,
  category,
  fields: [...fields, attributionField],
  enabled: true,
  verify: { kind: "state-diff", settleMs, assert: accepted(specific) },
  design,
});

const CHECKPOINTS = "Checkpoints";
const BALL = "Ball";
const CONTROLS = "Controls";
const HAMSTERS = "Hamsters";
const CAMERA = "Camera";
const SCREEN = "Screen";
const GAME = "Game";

const countdown: Field = {
  name: "seconds",
  label: "Countdown (seconds)",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
};

const commands: Command[] = [
  // ── Checkpoints ──────────────────────────────────────────────────────────────────
  command(
    "checkpoint/forward",
    "Skip Ahead",
    "The ball jumps straight to the next checkpoint.",
    CHECKPOINTS,
    [],
    "after.checkpoint > before.checkpoint",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The hamster ball warps onto the next checkpoint flag and the respawn point moves with it.",
      streamerSensitive: false,
    },
    1500,
  ),
  command(
    "checkpoint/back",
    "Setback",
    "The ball pops and respawns one checkpoint back.",
    CHECKPOINTS,
    [],
    "after.ball.deaths > before.ball.deaths",
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The ball explodes and the hamster reappears at the previous checkpoint.",
      streamerSensitive: true,
    },
    2600,
  ),
  command(
    "checkpoint/restart",
    "Pop!",
    "The ball pops and respawns at the last checkpoint.",
    CHECKPOINTS,
    [],
    "after.ball.deaths > before.ball.deaths",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The hamster ball bursts on the spot and restarts from the current checkpoint.",
      streamerSensitive: false,
    },
    2600,
  ),
  command(
    "checkpoint/respawn",
    "Back to Checkpoint",
    "The ball is put straight back on the checkpoint it last reached.",
    CHECKPOINTS,
    [],
    FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The ball is yanked back to the current checkpoint and all the progress since is gone.",
      streamerSensitive: false,
    },
    2000,
  ),
  command(
    "checkpoint/bomb",
    "Ticking Bomb",
    "A bomb counts down: reach the next checkpoint in time or the ball explodes.",
    CHECKPOINTS,
    [duration(20, 10, 120)],
    running("checkpoint/bomb"),
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing: "A fizzing bomb counts down on screen; the streamer races for the next flag or goes boom.",
      streamerSensitive: false,
    },
  ),
  command(
    "checkpoint/safety_net",
    "Safety Net",
    "The next falls are caught and the ball is put back on solid ground.",
    CHECKPOINTS,
    [duration(90, 15, 300), saves],
    "after.sim.safety > 0",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "A safety net is armed; the next time the ball falls off it lands back on the course.",
      streamerSensitive: false,
    },
  ),
  // ── Ball ─────────────────────────────────────────────────────────────────────────
  command(
    "ball/moon_gravity",
    "Moon Gravity",
    "The ball floats in low gravity and keeps bouncing up in slow moon hops for a while.",
    BALL,
    [duration(20, 3, 120)],
    "after.sim.gravity < 1",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The ball bounces along in big floaty moon hops and barely rolls down slopes.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/heavy",
    "Heavy Ball",
    "The ball turns to lead: gravity more than doubles, slopes drag it down and pushes are weaker.",
    BALL,
    [duration(20, 3, 120)],
    "after.sim.gravity > 1",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The ball slams down like lead, slides back down every ramp and the hamster can barely push it.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/turbo",
    "Turbo Hamster",
    "Pushes are much stronger and the top speed goes up for a while.",
    BALL,
    [duration(20, 3, 120)],
    "after.sim.push > 1",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The hamster sprints and the ball rockets along with every push.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/sluggish",
    "Sleepy Hamster",
    "Pushes are weak and the ball crawls for a while.",
    BALL,
    [duration(20, 3, 120)],
    "after.sim.push < 1",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The hamster is exhausted; every push barely nudges the ball.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/ice",
    "Buttered Ball",
    "The ball loses all grip and pushes barely steer it, like rolling on ice.",
    BALL,
    [duration(20, 3, 120)],
    "after.ball.drag === 0",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The ball skates around like it's covered in butter and won't stop rolling.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/giant",
    "Giant Ball",
    "The hamster ball and the hamster inside grow to almost twice their size for a while.",
    BALL,
    [duration(20, 3, 120)],
    "after.sim.radius > 1",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The ball and the hamster balloon to giant size.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/tiny",
    "Tiny Ball",
    "The hamster ball and the hamster inside shrink to half their size for a while.",
    BALL,
    [duration(20, 3, 120)],
    "after.sim.radius < 1",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The ball and the hamster shrink to pocket size.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/freeze",
    "Freeze Frame",
    "The ball is frozen in place, even in mid-air, for a few seconds.",
    BALL,
    [duration(5, 2, 20)],
    "after.ball.gravityScale === 0",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The ball locks in an ice ring wherever it is, then drops when the timer ends.",
      streamerSensitive: false,
    },
  ),
  command(
    "ball/magnet",
    "Homesick",
    "The ball is dragged back toward the last checkpoint for a while.",
    BALL,
    [duration(12, 3, 60)],
    running("ball/magnet"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "An invisible pull keeps tugging the ball back toward the checkpoint it left.",
      streamerSensitive: false,
    },
  ),
  command("ball/bounce", "Boing!", "The ball is launched straight up.", BALL, [], FIRED, {
    intent: "chaos",
    intensity: "low",
    viewerFacing: "The ball springs high into the air and comes crashing down.",
    streamerSensitive: false,
  }),
  command("ball/gust", "Wind Gust", "A strong gust shoves the ball sideways.", BALL, [], FIRED, {
    intent: "chaos",
    intensity: "medium",
    viewerFacing: "A sudden blast of wind knocks the ball left or right.",
    streamerSensitive: false,
  }),
  command("ball/rewind", "Rewind", "The ball snaps back to where it was a few seconds ago.", BALL, [rewindBy], FIRED, {
    intent: "chaos",
    intensity: "medium",
    viewerFacing: "Time skips back and the ball is put exactly where it was, speed and all.",
    streamerSensitive: false,
  }),
  // ── Controls ─────────────────────────────────────────────────────────────────────
  command(
    "controls/invert",
    "Reverse Controls",
    "Every push goes the opposite way for a while.",
    CONTROLS,
    [duration(15, 3, 120)],
    "after.sim.yaw === 128",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Forward rolls backward and left rolls right until the timer runs out.",
      streamerSensitive: false,
    },
  ),
  command(
    "controls/confused",
    "Confused Hamster",
    "Every push is turned sideways for a while.",
    CONTROLS,
    [duration(15, 3, 120)],
    "after.sim.yaw === 64 || after.sim.yaw === 192",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The hamster mixes up its directions and every push veers off at a right angle.",
      streamerSensitive: false,
    },
  ),
  command(
    "controls/runaway",
    "Runaway Hamster",
    "The hamster keeps running forward on its own for a few seconds.",
    CONTROLS,
    [duration(6, 2, 30)],
    "after.sim.auto === true",
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The hamster sprints off by itself and the streamer has to steer and brake against it.",
      streamerSensitive: false,
    },
  ),
  // ── Hamsters ─────────────────────────────────────────────────────────────────────
  command(
    "hamster/dance",
    "Dance Break",
    "The hamsters stop to dance and can't push for a few seconds.",
    HAMSTERS,
    [duration(6, 2, 20)],
    running("hamster/dance"),
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "Music notes swirl around the ball while the hamsters break into a dance.",
      streamerSensitive: false,
    },
  ),
  command(
    "hamster/makeover",
    "Makeover",
    "The hamsters get a random new hat, ears, nose and fur.",
    HAMSTERS,
    [],
    FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The hamster's outfit changes instantly to a random new look.",
      streamerSensitive: false,
    },
  ),
  // ── Camera ───────────────────────────────────────────────────────────────────────
  command(
    "camera/zoom_out",
    "Bird's Eye",
    "The camera pulls far back for a while.",
    CAMERA,
    [duration(15, 3, 120)],
    running("camera/zoom_out"),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The camera swoops out to show the whole course around the tiny ball.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/zoom_in",
    "Hamster Cam",
    "The camera squeezes right up against the ball for a while.",
    CAMERA,
    [duration(15, 3, 120)],
    running("camera/zoom_in"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The camera presses up to the ball so the track ahead is hard to see.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/upside_down",
    "Upside Down",
    "The whole view turns upside down for a while.",
    CAMERA,
    [duration(12, 3, 120)],
    running("camera/upside_down"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The screen rolls over and the course hangs from the sky.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/spin",
    "Dizzy Cam",
    "The camera keeps circling the ball, so the push directions keep turning.",
    CAMERA,
    [duration(10, 3, 60)],
    running("camera/spin"),
    {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "The camera orbits round and round the ball and forward keeps changing.",
      streamerSensitive: false,
    },
  ),
  // ── Screen ───────────────────────────────────────────────────────────────────────
  command(
    "screen/disco",
    "Hamster Disco",
    "Party colours and spotlights sweep the screen for a while.",
    SCREEN,
    [duration(20, 3, 120)],
    running("screen/disco"),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The course cycles through party colours with spotlights in the hamster-tube colours.",
      streamerSensitive: false,
    },
  ),
  command(
    "screen/lights_out",
    "Lights Out",
    "The screen goes dark except for a spotlight on the ball.",
    SCREEN,
    [duration(15, 3, 120)],
    running("screen/lights_out"),
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The lights flicker gently and die, leaving only a small circle of light around the ball.",
      streamerSensitive: false,
    },
  ),
  command(
    "time/slow_motion",
    "Slow Mo",
    "The whole game runs at half speed for a while (solo runs).",
    SCREEN,
    [duration(12, 3, 60)],
    running("time/slow_motion"),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "Everything drops into dramatic slow motion, the course timer included.",
      streamerSensitive: false,
    },
  ),
  // ── Game (reset trio, fired in this order by verify-game) ────────────────────────
  command(
    "game/reset",
    "Reset Game",
    "Erase this run and restart from the very beginning with a fresh save and a fresh run timer.",
    GAME,
    [],
    "after.reset.completed > before.reset.completed && after.reset.phase === 'idle' && after.checkpoint === 0",
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The run is wiped and the hamster starts again from the start line with the timer back at zero.",
      streamerSensitive: true,
    },
    15000,
  ),
  command(
    "game/timer",
    "Reset Game Timer",
    "The game freezes behind a big Save Me? countdown and resets when it reaches zero, unless someone saves it.",
    GAME,
    [countdown],
    "after.reset.phase === 'countdown' && after.reset.remaining > 0 && (after.reset.paused === true || after.reset.hold === true)",
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing: "A giant Save Me? clock freezes the run; chat has until zero to save it or the whole run resets.",
      streamerSensitive: true,
    },
  ),
  command(
    "game/save",
    "Reset Game Save",
    "Cancels a running reset countdown, play resumes and Game Saved! shows for a few seconds.",
    GAME,
    [],
    "after.reset.phase === 'idle' && (after.reset.cancelled > before.reset.cancelled || before.reset.phase !== 'countdown') && after.reset.paused === false",
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "The countdown is cancelled, the run carries on and Game Saved! flashes on screen.",
      streamerSensitive: false,
    },
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hamster-ballers",
  gameId: "game-hamster-ballers",
  name: "Hamster Ballers",
  engine: "unity",
  steamAppId: "4195910",
  mod: {
    stagingAutopublish: true,
    port: 6116,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      source("checkpoint"),
      source("ball"),
      source("controls"),
      source("hamster"),
      source("camera"),
      source("screen"),
      source("time"),
      source("game", "EffectModule.Reset.cs"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4195910",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
