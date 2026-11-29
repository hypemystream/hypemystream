import type { Command, Design, Field, GameManifest, HandlerSource, Verify } from "../src/schema";

// PowerWash Simulator (Steam 1290000, FuturLab, Unity 2020.3 IL2CPP). Runs on BepInEx 6.0.0-pre.1 (Mono-hosted IL2CPP
// with Il2CppAssemblyUnhollower) — the 6.0.0-be.7xx builds crash this game before any plugin loads. Events act on
// the job itself (re-dirty or finish parts, change level), the washer (water, pressure, nozzles, washers, lances),
// the streamer's body and camera, and the look of the level. Design brief: games/unity/PowerWash Simulator/docs/
// event-design.md.
//
// Every timed or long-running gift owns a lane in the mod's event engine (EventEngine.cs): a repeat extends the
// running effect, a different gift in a busy lane queues behind it, gifts during a loading screen wait for the next
// job, menus freeze the timers, and timed effects carry over a level change. /api/state reports the running
// effects, queues and counters plus the values the gifts bend, so every command verifies by state diff.

// Events.cs registers every command as `Code = "<prefix>/<sub>"` or `Timed("<prefix>/<sub>", ...)`.
const EVENTS = "games/unity/PowerWash Simulator/src/EmbeddedServer.Mod/Events.cs";
const source = (prefix: string): HandlerSource => ({
  path: EVENTS,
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

const duration = (defaultSeconds: number, maximum: number, minimum = 2): Field => ({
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

const slider = (
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
  step: number,
  suffix?: string,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step,
  ui: { control: "slider", ...(suffix ? { suffix } : {}) },
});

// A gift counts as handled when its effect is visible in /api/state, or when the engine queued it behind a busy
// lane, folded it into a running or queued copy, or parked it until a job is live.
const handled = (specific: string) =>
  `after.inWorld === true && ((${specific}) || after.stats.queued > before.stats.queued || after.stats.extended > before.stats.extended || after.stats.merged > before.stats.merged || after.stats.waiting > before.stats.waiting)`;
const running = (code: string) => `after.effects.some((e) => e.code === "${code}")`;
const FIRED = "after.stats.fired > before.stats.fired";
const REFUSED = "after.stats.rejected > before.stats.rejected";
// A level switch either started (the game is loading, or the lane is holding until the next job is live), was queued
// behind a menu or the job-complete screen, waited for a job, or was refused at the end of the career list.
const levelSwitched = (code: string) =>
  `(${FIRED} && (after.inWorld === false || ${running(code)})) || after.stats.queued > before.stats.queued || after.stats.waiting > before.stats.waiting || ${REFUSED}`;

const verify = (assert: string, settleMs = 1200): Verify => ({ kind: "state-diff", settleMs, assert });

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

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  check: Verify,
  design: Design,
): Command => ({
  code,
  name,
  description,
  category,
  fields: [...fields, attribution],
  enabled: true,
  verify: check,
  design,
});

// A timed command: running while its timer counts down, plus whatever value it bends.
const timed = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  extra: string,
  design: Design,
  settleMs = 1200,
): Command =>
  command(
    code,
    name,
    description,
    category,
    fields,
    verify(handled(extra ? `${running(code)} && ${extra}` : running(code)), settleMs),
    design,
  );

const DIRT = "Dirt & Grime";
const LEVELS = "Levels";
const WASHER = "Washer";
const GEAR = "Gear";
const MOVEMENT = "Movement";
const CAMERA = "Camera";
const WORLD = "Screen & World";
const SOCIAL = "Messages & Pranks";

const commands: Command[] = [
  // ── Dirt ───────────────────────────────────────────────────────────────────────
  command(
    "section/clean",
    "Clean Section",
    "Finishes the part under the crosshair (or the dirtiest part in view) with its sparkle, ding and payment.",
    DIRT,
    [],
    verify(handled(`${FIRED} && after.washTargetsComplete > before.washTargetsComplete`)),
    d("help", "low", "A whole part flashes clean and pays out on the spot."),
  ),
  command(
    "section/dirty",
    "Dirty Section",
    "The last part the streamer finished gets all its dirt back with a zap. If nothing is finished, a part they've been washing goes back to fully dirty.",
    DIRT,
    [],
    verify(
      handled(
        "after.washTargetsComplete < before.washTargetsComplete || after.dirtyRunning > 0 || after.queued > before.queued",
      ),
      2500,
    ),
    d("hinder", "medium", "A part the streamer just cleaned is suddenly filthy again."),
  ),
  command(
    "section/dirt_storm",
    "Dirt Storm",
    "Several cleaned parts get their dirt back one after another, each with a zap.",
    DIRT,
    [slider("count", "Parts", 3, 1, 30, 1, "parts"), slider("spread", "Spread over", 2, 0, 15, 1, "seconds")],
    verify(
      handled(
        `${running("section/dirt_storm")} || after.washTargetsComplete < before.washTargetsComplete || after.queued > before.queued`,
      ),
      2500,
    ),
    d("hinder", "high", "Zap after zap, finished parts turn dirty across the level."),
  ),
  timed(
    "washer/mud_splat",
    "Mud Splat",
    "Whatever the streamer is spraying keeps getting splattered with fresh mud for a while.",
    DIRT,
    [duration(10, 60)],
    "",
    d("hinder", "medium", "Every part the streamer sprays gets a splat of mud right back."),
  ),
  command(
    "help/dirt_radar",
    "Dirt Radar",
    "The game's own dirt highlight pulses: every dirty patch left in the level glows for a moment.",
    DIRT,
    [],
    verify(handled(`${running("help/dirt_radar")} || ${FIRED}`)),
    d("help", "low", "All the remaining dirt lights up across the level."),
  ),
  command(
    "help/point",
    "Point Me to It",
    "Turns the view toward the dirtiest nearby part, lights it up and names it on screen.",
    DIRT,
    [],
    verify(handled(`${running("help/point")} || ${REFUSED}`)),
    d("help", "low", "The camera swings round to a dirty part that starts to glow."),
  ),

  // ── Washer ─────────────────────────────────────────────────────────────────────
  timed(
    "washer/off",
    "Water Off",
    "The washer won't spray at all for a while.",
    WASHER,
    [duration(8, 60)],
    "after.player.fireEnabled === false",
    d("hinder", "medium", "The streamer pulls the trigger and nothing comes out."),
  ),
  timed(
    "washer/sputter",
    "Sputtering Washer",
    "The washer coughs: random bursts of water and cut-outs, trigger or not.",
    WASHER,
    [duration(8, 60)],
    "",
    d("hinder", "medium", "The spray splutters on and off on its own."),
  ),
  timed(
    "washer/wander",
    "Runaway Washer",
    "The aim drifts around on its own while the streamer fights to keep it on target.",
    WASHER,
    [duration(8, 60)],
    "",
    d("hinder", "medium", "The view slowly wanders off wherever it likes."),
  ),
  timed(
    "washer/magic",
    "Magic Washer",
    "Every part the spray touches is finished instantly.",
    WASHER,
    [duration(5, 30)],
    "after.world.magic === true",
    d("help", "high", "Anything the streamer sprays sparkles clean in one touch."),
  ),
  timed(
    "washer/low_pressure",
    "Low Pressure",
    "The washer loses most of its power and barely cleans.",
    WASHER,
    [duration(15, 90), slider("pressure", "Pressure", 12, 2, 60, 1, "%")],
    "after.player.raysPerSecond < before.player.raysPerSecond",
    d("hinder", "medium", "The streamer sprays and sprays but the dirt hardly moves."),
  ),
  timed(
    "water/rainbow",
    "Rainbow Water",
    "The spray cycles slowly through every colour of the rainbow.",
    WASHER,
    [duration(20, 120)],
    "",
    d("cosmetic", "low", "The water jet turns every colour of the rainbow."),
  ),
  command(
    "soap/drain",
    "Soap Drain",
    "Empties the soap bottle on the washer. Needs soap equipped (soaps unlock later in the career).",
    WASHER,
    [],
    verify(handled(`(${FIRED} && after.player.soap === 0) || ${REFUSED}`)),
    d("hinder", "low", "The soap gauge drops to empty."),
  ),
  command(
    "soap/refill",
    "Soap Refill",
    "Tops the washer's soap back up for free. Needs soap equipped.",
    WASHER,
    [],
    verify(handled(`(${FIRED} && after.player.soap >= 99) || ${REFUSED}`)),
    d("help", "low", "The soap gauge fills right back up."),
  ),

  // ── Gear ───────────────────────────────────────────────────────────────────────
  timed(
    "washer/nozzle_roulette",
    "Nozzle Roulette",
    "The nozzle keeps switching at random, then the streamer's own comes back.",
    GEAR,
    [duration(10, 60)],
    "",
    d("chaos", "medium", "The nozzle on the washer keeps changing every second."),
  ),
  timed(
    "washer/nozzle_cycle",
    "Nozzle Cycle",
    "Rapidly cycles through every nozzle the washer can take, locked ones included, then puts the streamer's own back.",
    GEAR,
    [duration(10, 60)],
    "",
    d("chaos", "medium", "Every nozzle in the game flashes by on the washer in turn."),
  ),
  timed(
    "washer/nozzle_twist",
    "Nozzle Twist",
    "The fan nozzle keeps flipping between horizontal and vertical.",
    GEAR,
    [duration(10, 60)],
    "",
    d("hinder", "low", "The spray fan keeps twisting sideways and back."),
  ),
  timed(
    "washer/gun_cycle",
    "Washer Swap",
    "Hands the streamer every power washer in the game in turn, unowned ones included, then their own back.",
    GEAR,
    [duration(12, 60)],
    "",
    d("chaos", "medium", "The streamer's washer keeps turning into a different model."),
  ),
  timed(
    "washer/extension_roulette",
    "Extension Roulette",
    "The lance keeps changing length, from stubby to extra long, then the streamer's own comes back.",
    GEAR,
    [duration(10, 60)],
    "",
    d("chaos", "medium", "The washer's lance keeps growing and shrinking."),
  ),

  // ── Movement ───────────────────────────────────────────────────────────────────
  timed(
    "player/slow",
    "Slow Movement",
    "The streamer walks at a fraction of normal speed.",
    MOVEMENT,
    [duration(12, 60), slider("speed", "Speed", 35, 5, 95, 5, "%")],
    "after.player.walkSpeed < before.player.walkSpeed",
    d("hinder", "low", "The streamer crawls across the level in slow motion."),
  ),
  timed(
    "player/fast",
    "Fast Movement",
    "The streamer zooms around at several times normal speed.",
    MOVEMENT,
    [duration(12, 60), slider("speed", "Speed", 250, 110, 600, 10, "%")],
    "after.player.walkSpeed > before.player.walkSpeed",
    d("chaos", "low", "The streamer whizzes around the level."),
  ),
  timed(
    "player/moon_jump",
    "Moon Jump",
    "Every jump goes several times higher.",
    MOVEMENT,
    [duration(15, 60), slider("multiplier", "Jump boost", 3.5, 1.5, 8, 0.5, "×")],
    "after.player.jumpHeight > before.player.jumpHeight",
    d("chaos", "low", "The streamer bounds around with huge jumps."),
  ),
  timed(
    "player/glued",
    "Glued Feet",
    "The streamer's feet are stuck to the floor: no walking, no jumping, spraying still works.",
    MOVEMENT,
    [duration(8, 30)],
    "after.player.walkSpeed === 0",
    d("hinder", "medium", "The streamer can only aim and spray from where they stand."),
  ),
  timed(
    "player/pogo",
    "Pogo Stick",
    "The streamer keeps jumping on their own the whole time.",
    MOVEMENT,
    [duration(10, 60)],
    "",
    d("hinder", "medium", "The streamer bounces up and down non-stop."),
  ),
  timed(
    "player/blasted",
    "Blasted",
    "Invisible blasts keep knocking the streamer off their feet.",
    MOVEMENT,
    [duration(6, 30), slider("force", "Strength", 10, 3, 25, 1)],
    "",
    d("hinder", "medium", "The streamer is shoved around by blast after blast."),
  ),
  command(
    "player/yeet",
    "Yeet",
    "Launches the streamer high into the air. PowerWash has no fall damage.",
    MOVEMENT,
    [slider("height", "Height", 7, 2, 20, 1, "m")],
    verify(handled(running("player/yeet"))),
    d("chaos", "medium", "The streamer rockets skywards and lands with a thud."),
  ),
  command(
    "player/back_to_van",
    "Back to the Van",
    "Teleports the streamer back to their van at the start of the level.",
    MOVEMENT,
    [],
    verify(handled(running("player/back_to_van"))),
    d("hinder", "medium", "The streamer is suddenly back at the van and has to walk all the way back."),
  ),
  timed(
    "player/jail",
    "Jail",
    "Steel bars slam down around the streamer: they can spray through them but can't walk out.",
    MOVEMENT,
    [duration(10, 60)],
    "after.world.jail === true",
    d("hinder", "medium", "A cage drops over the streamer, who has to clean from inside it."),
  ),
  command(
    "player/ladder_trap",
    "Ladder Trap",
    "Arms a trap that knocks the streamer off the next ladder they climb (it waits up to 10 minutes).",
    MOVEMENT,
    [],
    verify(handled(`${running("player/ladder_trap")} || (after.queues.body || []).includes("player/ladder_trap")`)),
    d("hinder", "medium", "The moment the streamer climbs a ladder, they're knocked straight off it."),
  ),

  // ── Camera ─────────────────────────────────────────────────────────────────────
  timed(
    "camera/shake",
    "Camera Shake",
    "The view shakes like an earthquake.",
    CAMERA,
    [duration(6, 30)],
    "",
    d("hinder", "low", "The whole view rattles and shakes."),
  ),
  timed(
    "camera/upside_down",
    "Upside Down",
    "The view slowly rolls upside down and stays there for a while.",
    CAMERA,
    [duration(12, 60)],
    "",
    d("hinder", "medium", "The streamer's whole world flips upside down."),
  ),
  timed(
    "camera/dizzy",
    "Dizzy Cam",
    "The view sways and wobbles from side to side.",
    CAMERA,
    [duration(12, 60)],
    "",
    d("hinder", "low", "The camera rocks around like the streamer is seasick."),
  ),
  timed(
    "camera/spin",
    "Spin Cycle",
    "The view keeps turning round and round like a washing machine drum.",
    CAMERA,
    [duration(6, 30), slider("speed", "Spin speed", 200, 60, 720, 20, "°/s")],
    "",
    d("hinder", "medium", "The streamer's view spins round and round."),
  ),
  timed(
    "camera/fisheye",
    "Fish-Eye",
    "The field of view goes super wide.",
    CAMERA,
    [duration(15, 60), slider("fov", "Field of view", 125, 90, 150, 5, "°")],
    "after.player.fov > before.player.fov",
    d("cosmetic", "low", "The whole level bends into a wide fish-eye view."),
  ),
  timed(
    "camera/tunnel_vision",
    "Tunnel Vision",
    "The view narrows to a zoomed-in tunnel with dark edges.",
    CAMERA,
    [duration(12, 60), slider("fov", "Field of view", 28, 15, 55, 1, "°")],
    "after.player.fov < before.player.fov",
    d("hinder", "medium", "The streamer can only see a small zoomed-in circle."),
  ),
  timed(
    "camera/third_person",
    "Out of Body",
    "Switches to a third-person camera behind the streamer's character.",
    CAMERA,
    [duration(15, 60)],
    'after.player.cameraMode === "ThirdPerson"',
    d("cosmetic", "medium", "The camera floats out of the streamer's head to show their character."),
  ),

  // ── Screen & World ─────────────────────────────────────────────────────────────
  timed(
    "screen/blackout",
    "Blackout",
    "The screen fades to black for a few seconds (it lifts while a menu is open).",
    WORLD,
    [duration(5, 30)],
    "",
    d("hinder", "high", "The stream goes dark while the streamer washes blind."),
  ),
  timed(
    "screen/hide_hud",
    "No HUD",
    "The whole HUD fades away, crosshair included.",
    WORLD,
    [duration(15, 90)],
    "",
    d("hinder", "low", "Progress, money and the crosshair vanish from the screen."),
  ),
  timed(
    "screen/old_movie",
    "Old Movie",
    "The picture turns black and white with film grain and a vignette.",
    WORLD,
    [duration(20, 120)],
    "after.world.volumes.film > 0",
    d("cosmetic", "low", "The stream looks like an old black-and-white film."),
  ),
  timed(
    "world/night",
    "Night Shift",
    "Night falls over the level; the streamer keeps washing by head torch.",
    WORLD,
    [duration(20, 120)],
    "after.world.volumes.night > 0",
    d("hinder", "medium", "The level goes dark except for the streamer's head torch."),
  ),
  timed(
    "world/fog",
    "Thick Fog",
    "Thick fog rolls in until anything more than a few metres away disappears.",
    WORLD,
    [duration(20, 120)],
    "after.world.fog === true",
    d("hinder", "medium", "A pea-souper swallows the level."),
  ),
  timed(
    "world/slow_mo",
    "Slow-Mo",
    "The whole world slows down. Single player only.",
    WORLD,
    [duration(10, 60), slider("speed", "Speed", 40, 10, 90, 5, "%")],
    "after.world.timeScale < 1",
    d("chaos", "medium", "Everything moves in slow motion."),
  ),
  timed(
    "world/fast_forward",
    "Fast Forward",
    "The whole world speeds up. Single player only.",
    WORLD,
    [duration(10, 60), slider("speed", "Speed", 180, 110, 300, 10, "%")],
    "after.world.timeScale > 1",
    d("chaos", "medium", "Everything runs at double speed."),
  ),
  timed(
    "world/moon_gravity",
    "Moon Gravity",
    "Gravity drops for the streamer and every loose prop; jumps float.",
    WORLD,
    [duration(15, 60), slider("gravity", "Gravity", 25, 5, 80, 5, "%")],
    "after.world.gravity > before.world.gravity",
    d("chaos", "low", "The streamer and the props float about in low gravity."),
  ),
  timed(
    "world/poltergeist",
    "Poltergeist",
    "Something invisible throws the level's loose props around.",
    WORLD,
    [duration(10, 60)],
    "",
    d("chaos", "medium", "Plant pots, gnomes and tools fly around the level by themselves."),
  ),

  // ── Messages & Pranks ──────────────────────────────────────────────────────────
  command(
    "social/message",
    "Viewer Message",
    "Shows a message bubble from the gifter on screen with the phone ping. Messages queue one at a time.",
    SOCIAL,
    [
      {
        name: "message",
        label: "Message",
        type: "text",
        defaultValue: "",
        exampleValue: "You missed a spot!",
      },
    ],
    verify(handled(running("social/message"))),
    d("social", "low", "A text bubble from the viewer pops up on the streamer's screen."),
  ),
  command(
    "prank/fake_complete",
    "Fake Job Complete",
    "The job-complete fanfare and a five-star banner play… then turn into JUST KIDDING!",
    SOCIAL,
    [],
    verify(handled(running("prank/fake_complete"))),
    d("social", "low", "A big JOB COMPLETE! banner appears, then flips to JUST KIDDING!"),
  ),
  command(
    "prank/phone_ping",
    "Phone Ping",
    "The new-message ping sounds two or three times, but there is no message.",
    SOCIAL,
    [],
    verify(handled(running("prank/phone_ping"))),
    d("social", "low", "The streamer hears their phone ping and finds nothing there."),
  ),

  // ── Levels ─────────────────────────────────────────────────────────────────────
  command(
    "level/wash_all",
    "Wash Everything",
    "Every unfinished part completes over a few seconds, nearest first, each one paying out.",
    LEVELS,
    [slider("spread", "Spread over", 6, 1, 60, 1, "seconds")],
    verify(handled(`${running("level/wash_all")} || after.washTargetsComplete > before.washTargetsComplete`), 2500),
    d("help", "high", "The whole job ripples clean in seconds and the payouts roll in.", true),
  ),
  command(
    "level/restart",
    "Restart Level",
    "Takes back the money this job has paid and restarts it from completely dirty.",
    LEVELS,
    [],
    verify(levelSwitched("level/restart"), 1500),
    d("hinder", "high", "The streamer's progress is wiped and the job starts over, filthy.", true),
  ),
  command(
    "level/next",
    "Next Level",
    "Saves this job and jumps to the next one in the career, freshly dirty (locked jobs unlock).",
    LEVELS,
    [],
    verify(levelSwitched("level/next"), 1500),
    d("chaos", "high", "The streamer is whisked off to a brand-new job.", true),
  ),
  command(
    "level/previous",
    "Previous Level",
    "Saves this job and goes back to the previous one in the career, freshly dirty.",
    LEVELS,
    [],
    verify(levelSwitched("level/previous"), 1500),
    d("chaos", "high", "The streamer is sent back to an earlier job to clean it all again.", true),
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "powerwash-simulator",
  gameId: "game-powerwash-simulator",
  name: "PowerWash Simulator",
  engine: "unity",
  steamAppId: "1290000",
  mod: {
    stagingAutopublish: true,
    port: 6134,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      source("section"),
      source("level"),
      source("washer"),
      source("water"),
      source("soap"),
      source("player"),
      source("camera"),
      source("screen"),
      source("world"),
      source("help"),
      source("social"),
      source("prank"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:1290000",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
