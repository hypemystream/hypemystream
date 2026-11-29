import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Design, Field, GameManifest, HandlerSource } from "../src/schema";

// Rollin' Ravioli (full game, Steam 4287100, UE 5.7, project `SoupProject`, UE4SS experimental). A physics rage
// game: roll and charge-jump a heavy ravioli can up through a factory and a city. Design brief and live evidence:
// games/unreal/Rollin-Ravioli/docs/event-design.md.
//
// rollin_handlers.lua registers every command through `event({ code = "<prefix>/<sub>", ... })` or a small helper
// (`gravityEvent("physics/moon", ...)`), so each prefix scans for its quoted code strings.
const LUA_HANDLERS = "games/unreal/Rollin-Ravioli/lua/rollin_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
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

const durationField = (defaultSeconds: number, minimum: number, maximum: number): Field => ({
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

const numberField = (
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
  suffix?: string,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", ...(suffix ? { suffix } : {}) },
});

// The mod's /api/state carries runtime.lastResult (the dispatch outcome) plus engine counters. A gift is accepted
// when it started, went instant, extended, merged into, or queued behind a busy lane.
const ACCEPTED = (code: string) =>
  `after.ready === true && after.runtime.lastResult.command === "${code}" && after.runtime.lastResult.status === "ok"`;
const QUEUED_OR_FIRED =
  "after.stats.fired > before.stats.fired || after.stats.queued > before.stats.queued || after.stats.extended > before.stats.extended || after.stats.merged > before.stats.merged";

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  design: Design,
  assert = QUEUED_OR_FIRED,
  settleMs = 1200,
): Command => ({
  code,
  name,
  description,
  category,
  fields: [...fields, attributionField],
  enabled: true,
  verify: { kind: "state-diff", settleMs, assert: `${ACCEPTED(code)} && (${assert})` },
  design,
});

const d = (
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design => ({
  intent,
  intensity,
  viewerFacing,
  streamerSensitive,
});

const strengthLevels: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  exampleValue: "strong",
  options: [
    { label: "Light", value: "light" },
    { label: "Medium", value: "medium" },
    { label: "Strong", value: "strong" },
    { label: "Extreme", value: "extreme" },
  ],
  ui: { control: "segmented" },
};

// Reset Game (and a Reset Game Timer that runs out) replays the game's own New Game flow at the current difficulty.
const startFrom: Field = {
  name: "start",
  label: "Start from",
  type: "select",
  defaultValue: "prologue",
  exampleValue: "main",
  options: [
    { label: "Prologue", value: "prologue" },
    { label: "Main Adventure", value: "main" },
  ],
  ui: { control: "segmented" },
};

const CHECKPOINTS = "Checkpoints";
const PHYSICS = "Can Physics";
const CAMERA = "Camera";
const SCREEN = "Screen";
const GAME = "Game";

const commands: Command[] = [
  // ── Checkpoints ────────────────────────────────────────────────────────────────────────────────
  command(
    "checkpoint/forward",
    "Skip Ahead",
    "The can warps onto the next checkpoint up the course, which becomes the respawn point.",
    CHECKPOINTS,
    [],
    d("help", "high", "The can blinks onto the next checkpoint pad and respawns there from now on."),
    "after.respawnZ > before.respawnZ || after.stats.queued > before.stats.queued",
  ),
  command(
    "checkpoint/back",
    "Setback",
    "The can is sent back to the previous checkpoint, which stays the respawn point until a new one is reached.",
    CHECKPOINTS,
    [],
    d("hinder", "high", "The can vanishes and reappears a checkpoint lower down the course.", true),
    "after.respawnZ < before.respawnZ || after.stats.queued > before.stats.queued",
  ),
  command(
    "checkpoint/respawn",
    "Back to Checkpoint",
    "The can is put back on its current respawn checkpoint, including one set by Skip Ahead or Setback.",
    CHECKPOINTS,
    [],
    d("hinder", "medium", "Whatever progress was made since the last checkpoint is gone in a blink."),
  ),
  command(
    "checkpoint/rewind",
    "Rewind",
    "The can snaps back to where it was a few seconds ago, speed and all.",
    CHECKPOINTS,
    [numberField("seconds", "Rewind by", 10, 3, 25, "seconds")],
    d("chaos", "medium", "Time skips back and the can replays its last few seconds from the same spot."),
  ),
  command(
    "checkpoint/bomb",
    "Hot Can",
    "A countdown starts: roll far enough away in time or the can is rewound 20 seconds.",
    CHECKPOINTS,
    [durationField(40, 15, 120), numberField("distance", "Distance", 25, 5, 100, "metres")],
    d("challenge", "high", "A timer and a distance meter race each other on the can-label banner."),
  ),
  command(
    "checkpoint/safety_net",
    "Safety Net",
    "The next big falls are caught and the can is put back on solid ground.",
    CHECKPOINTS,
    [durationField(90, 15, 300), numberField("amount", "Saves", 1, 1, 5)],
    d("help", "medium", "A safety net is armed; the next nasty fall is undone and the banner shouts CAUGHT!"),
  ),
  // ── Can physics ────────────────────────────────────────────────────────────────────────────────
  command(
    "physics/shove",
    "Side Kick",
    "The can is kicked sideways.",
    PHYSICS,
    [numberField("strength", "Strength", 350, 100, 800)],
    d("chaos", "medium", "The can is booted left or right and the streamer has to save the line."),
  ),
  command(
    "physics/move_left",
    "Move Left",
    "The can is shoved to the left of the camera, from a light nudge to an extreme throw.",
    PHYSICS,
    [strengthLevels],
    d("chaos", "medium", "The can lurches left - a nudge, or a full throw at Extreme."),
  ),
  command(
    "physics/move_right",
    "Move Right",
    "The can is shoved to the right of the camera, from a light nudge to an extreme throw.",
    PHYSICS,
    [strengthLevels],
    d("chaos", "medium", "The can lurches right - a nudge, or a full throw at Extreme."),
  ),
  command(
    "physics/boost",
    "Sauce Boost",
    "The can surges forward in the direction the camera faces.",
    PHYSICS,
    [numberField("strength", "Strength", 450, 100, 900)],
    d("chaos", "medium", "A burst of speed sends the can rolling hard toward whatever is ahead."),
  ),
  command(
    "physics/brake",
    "Handbrake",
    "The can stops dead.",
    PHYSICS,
    [],
    d("help", "low", "The rolling can halts on the spot, for better or worse."),
  ),
  command(
    "physics/launch",
    "Pop Up",
    "The can is launched straight up into the air.",
    PHYSICS,
    [numberField("strength", "Strength", 1100, 500, 2000)],
    d("chaos", "medium", "The can shoots several metres into the air and comes crashing down."),
  ),
  command(
    "physics/spin",
    "Spin Cycle",
    "The can is spun like a top.",
    PHYSICS,
    [],
    d("chaos", "low", "The can whirls round on the spot before the streamer regains control."),
  ),
  command(
    "physics/moon",
    "Moon Can",
    "The can floats in low gravity for a while.",
    PHYSICS,
    [durationField(20, 3, 120)],
    d("chaos", "medium", "Every hop sails high and slow like the can is on the moon."),
  ),
  command(
    "physics/heavy",
    "Lead Can",
    "Gravity more than doubles on the can for a while.",
    PHYSICS,
    [durationField(20, 3, 120)],
    d("hinder", "medium", "Jumps fall short and the can slams back down like lead."),
  ),
  command(
    "physics/buttered",
    "Buttered Can",
    "The can loses all its roll resistance and keeps going for a while.",
    PHYSICS,
    [durationField(20, 3, 120)],
    d("chaos", "medium", "The can won't stop rolling, as if it's been greased."),
  ),
  command(
    "physics/sticky",
    "Sticky Sauce",
    "The can is gummed up with sauce and crawls for a while.",
    PHYSICS,
    [durationField(20, 3, 120)],
    d("hinder", "medium", "Every roll drags to a halt as if the can is stuck in sauce."),
  ),
  command(
    "physics/giant",
    "Family Size",
    "The can grows to almost twice its size for a while and still rolls and jumps normally.",
    PHYSICS,
    [durationField(20, 3, 120)],
    d("chaos", "medium", "The ravioli can balloons into a family-size tin."),
  ),
  command(
    "physics/tiny",
    "Snack Size",
    "The can shrinks to half its size for a while and still rolls and jumps normally.",
    PHYSICS,
    [durationField(20, 3, 120)],
    d("chaos", "medium", "The can shrinks to a tiny snack tin."),
  ),
  command(
    "physics/freeze",
    "Canned",
    "The can is frozen in place for a few seconds, even in mid-air.",
    PHYSICS,
    [durationField(5, 2, 20)],
    d("chaos", "medium", "The can hangs motionless wherever it was, then drops when the timer ends."),
  ),
  command(
    "physics/magnet",
    "Homesick",
    "The can is dragged back toward its last checkpoint for a while.",
    PHYSICS,
    [durationField(10, 3, 60)],
    d("hinder", "medium", "An invisible pull keeps tugging the can back the way it came."),
  ),
  // ── Camera ────────────────────────────────────────────────────────────────────────────────────
  command(
    "camera/fisheye",
    "Fisheye",
    "The view snaps ultra-wide for a while.",
    CAMERA,
    [durationField(15, 3, 120)],
    d("hinder", "low", "The camera warps wide and distances become hard to judge."),
  ),
  command(
    "camera/tunnel_vision",
    "Tunnel Vision",
    "The view narrows around the can for a while.",
    CAMERA,
    [durationField(15, 3, 120)],
    d("hinder", "medium", "The camera zooms in tight and hides everything at the edges."),
  ),
  command(
    "camera/close_up",
    "Can Cam",
    "The camera squeezes right up behind the can for a while.",
    CAMERA,
    [durationField(15, 3, 120)],
    d("hinder", "medium", "The camera crowds in behind the can so the course ahead is hard to read."),
  ),
  command(
    "camera/zoom_out",
    "Bird's Eye",
    "The camera pulls far back for a while.",
    CAMERA,
    [durationField(15, 3, 120)],
    d("cosmetic", "low", "The camera swoops out to show the course around the tiny can."),
  ),
  command(
    "camera/upside_down",
    "Upside Down",
    "The whole view turns upside down for a while.",
    CAMERA,
    [durationField(12, 3, 120)],
    d("hinder", "medium", "The screen rolls over and the course hangs from the ceiling."),
  ),
  // ── Screen / time / audio ─────────────────────────────────────────────────────────────────────
  command(
    "screen/disco",
    "Disco Diner",
    "Party colours pulse over the whole game for a while.",
    SCREEN,
    [durationField(20, 3, 120)],
    d("cosmetic", "low", "The factory and city flash through disco colours on the beat."),
  ),
  command(
    "screen/lights_out",
    "Power Cut",
    "The lights flicker and the world goes dim for a while.",
    SCREEN,
    [durationField(15, 3, 120)],
    d("hinder", "medium", "The lights stutter out and the course is barely lit."),
  ),
  command(
    "screen/old_film",
    "Old Film",
    "The game turns into a grainy black-and-white film for a while.",
    SCREEN,
    [durationField(20, 3, 120)],
    d("cosmetic", "low", "Colour drains away and the run plays out like an old movie reel."),
  ),
  command(
    "time/slow",
    "Slow Mo",
    "The whole game runs at half speed for a while.",
    SCREEN,
    [durationField(12, 3, 60)],
    d("help", "low", "Everything drops into slow motion for a careful recovery."),
  ),
  command(
    "time/hyper",
    "Hyper Speed",
    "The whole game runs faster for a while.",
    SCREEN,
    [durationField(12, 3, 60)],
    d("challenge", "medium", "Hazards, the can and the timer all speed up."),
  ),
  command(
    "audio/squeaky_roll",
    "Squeaky Can",
    "The can's rolling sound goes high-pitched for a while.",
    SCREEN,
    [durationField(20, 3, 120)],
    d("cosmetic", "low", "The can squeaks like a cartoon as it rolls."),
  ),
  command(
    "audio/deep_roll",
    "Bass Can",
    "The can's rolling sound drops to a deep rumble for a while.",
    SCREEN,
    [durationField(20, 3, 120)],
    d("cosmetic", "low", "The can growls like a bass drop as it rolls."),
  ),
  command(
    "avatar/invisible",
    "Invisible Can",
    "The can disappears while still rolling for a while.",
    SCREEN,
    [durationField(12, 3, 60)],
    d("hinder", "medium", "The can vanishes from view but keeps rolling and colliding."),
  ),
  // ── Game (reset trio; verify-game fires them in this order) ──────────────────────────────────────
  command(
    "game/reset",
    "Reset Game",
    "A brand-new game at the same difficulty with a fresh save and the timer at zero, from the Prologue or the Main Adventure.",
    GAME,
    [startFrom],
    d("hinder", "high", "The run is wiped and the can starts a brand-new game from the very beginning.", true),
    "after.reset.completed > before.reset.completed && after.reset.phase === 'idle' && after.deaths === 0",
    30000,
  ),
  command(
    "game/timer",
    "Reset Game Timer",
    "The game pauses behind a big Save Me? countdown and resets when it reaches zero, unless someone saves it.",
    GAME,
    [numberField("seconds", "Countdown", 60, 1, 600, "seconds"), startFrom],
    d(
      "challenge",
      "high",
      "A giant SAVE ME? clock freezes the run; chat has until zero to save it or the game resets.",
      true,
    ),
    "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.paused === true",
  ),
  command(
    "game/save",
    "Reset Game Save",
    "Cancels a running reset countdown: play resumes and Game Saved! shows for a few seconds.",
    GAME,
    [],
    d("help", "high", "The countdown is cancelled, the run carries on and GAME SAVED! flashes up."),
    "after.reset.phase === 'idle' && after.reset.paused === false && (after.reset.cancelled > before.reset.cancelled || before.reset.phase !== 'countdown')",
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "rollin-ravioli",
  gameId: "game-rollin-ravioli",
  name: "Rollin' Ravioli",
  engine: "unreal",
  steamAppId: "4287100",
  mod: {
    stagingAutopublish: true,
    port: 6102,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("checkpoint"),
      luaHandlerSource("physics"),
      luaHandlerSource("camera"),
      luaHandlerSource("screen"),
      luaHandlerSource("time"),
      luaHandlerSource("audio"),
      luaHandlerSource("avatar"),
      luaHandlerSource("game"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    detector: "steam:4287100",
    ipcChannels: ["rollin-ravioli:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6102,
    binariesPath: "SoupProject/Binaries/Win64",
    exeName: "SoupProject-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // The full game boots cleanly on the current experimental UE4SS (proven on v3.0.1-1140-gf58e8f84); the demo's
    // FName_Constructor signature override is no longer needed or shipped.
    ue4ss: {
      variant: "stock",
      sourceTag: "experimental-latest",
      settingsPatch: {
        ...UE4SS_SETTINGS_PATCH,
        EnableHotReloadSystem: "0",
        EnableAutoReloadingLuaMods: "0",
      },
    },
    antiCheat: null,
    ipcDirs: [],
  },
  commands,
};

export default manifest;
