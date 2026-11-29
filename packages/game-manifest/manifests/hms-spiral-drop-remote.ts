import type { Command, Field, GameManifest } from "../src/schema";

/**
 * Spiral Drop — an `hms-remote` web game hosted from `games/web/spiral-drop`. The streamer spins a
 * spiral tower to drop a ball through the gaps; Classic is a race to a floor goal (1,000 by default)
 * for a wins tally, Endless chases a personal best. Viewer gifts are cinematic floor jumps either way,
 * tower modifiers, controls sabotage, the wins tally and a reset countdown — there is no on-screen gift
 * legend, the streamer's mapping is the only menu.
 *
 * `webhook.giftName` must stay byte-identical to the `giftName`s in
 * `games/web/spiral-drop/src/catalog.ts` (a game-side test pins this). Field names are limited to what
 * the desktop loopback bridge forwards as the event amount (`amount`, `seconds`). Amounts multiply by
 * the gift count; floor jumps accept any size (the game caps one jump at 100,000 floors and the bridge
 * clamps a single event's amount to 10,000).
 */

const nickname = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;

function floors(label: string, defaultValue: number, maximum?: number): Field {
  return {
    name: "amount",
    label,
    type: "number",
    defaultValue: String(defaultValue),
    minimum: 1,
    ...(maximum ? { maximum } : {}),
    step: 1,
  };
}

function duration(defaultSeconds: number, maximum: number): Field {
  return {
    name: "seconds",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultSeconds),
    minimum: 1,
    maximum,
    step: 1,
    ui: { control: "slider", suffix: "seconds" },
  };
}

type Spec = {
  code: string;
  name: string;
  description: string;
  category: string;
  field?: Field;
  intent: "help" | "hinder" | "chaos";
  intensity: "low" | "medium" | "high";
  hint: string;
  viewerFacing: string;
  path: string;
};

function command(spec: Spec): Command {
  return {
    code: spec.code,
    name: spec.name,
    description: spec.description,
    category: spec.category,
    fields: spec.field ? [spec.field, nickname] : [nickname],
    enabled: true,
    verify: { kind: "visual", hint: spec.hint },
    design: {
      intent: spec.intent,
      intensity: spec.intensity,
      viewerFacing: spec.viewerFacing,
      streamerSensitive: spec.intent !== "help",
    },
    webhook: { path: spec.path, giftName: spec.name },
  };
}

const down = (n: number) => floors("Floors down", n);
const up = (n: number) => floors("Floors up", n);

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-spiral-drop-remote",
  gameId: "game-hms-spiral-drop-remote",
  name: "Spiral Drop",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "spiral-drop",
    entry: "index.html",
    webhookPort: 7322,
    // Portrait 9:16 (TikTok-native, like the other internal games): the tower fills the vertical frame.
    window: { width: 608, height: 1080 },
  },
  commands: [
    // ── Floors down (help) ───────────────────────────────────────────────────
    command({
      code: "add_floors",
      name: "Add Floors",
      description: "The ball turns into a meteor and smashes straight down that many floors.",
      category: "Boost",
      field: down(10),
      intent: "help",
      intensity: "medium",
      hint: "The ball ignites and smashes down through the rings; the floor counter climbs by the amount. Big jumps go to hyperspace with floor tags streaming past.",
      viewerFacing: "A meteor drop that skips the streamer down the tower.",
      path: "/sd4f7k2m9a",
    }),
    command({
      code: "golden_drill",
      name: "Golden Drill",
      description: "A golden drill corkscrews the ball down that many floors.",
      category: "Boost",
      field: down(25),
      intent: "help",
      intensity: "medium",
      hint: "A golden drill bit lowers onto the ball and spins it down through the rings; 500+ floors shows MEGA DRILL.",
      viewerFacing: "A golden drill bores the ball down the tower.",
      path: "/sd8g3d5w1b",
    }),
    command({
      code: "bullet_time_dive",
      name: "Bullet Time Dive",
      description: "A slow-motion high dive, then a cannonball down that many floors.",
      category: "Boost",
      field: down(15),
      intent: "help",
      intensity: "medium",
      hint: "A diving board and goggles appear, the camera orbits a frozen ball at the top of the jump, then it cannonballs down.",
      viewerFacing: "A slow-motion dive that sends the ball down the tower.",
      path: "/sd2b6t8v4c",
    }),
    command({
      code: "black_hole",
      name: "Black Hole",
      description: "A black hole swallows the ball and spits it out that many floors further down.",
      category: "Boost",
      field: down(50),
      intent: "help",
      intensity: "high",
      hint: "A black hole opens and swallows the rings and the ball, then a white hole releases it lower down.",
      viewerFacing: "The ball falls into a black hole and pops out far below.",
      path: "/sd9h1q4x7d",
    }),
    command({
      code: "express_elevator",
      name: "Express Elevator",
      description: "A glass lift carries the ball down that many floors.",
      category: "Boost",
      field: down(10),
      intent: "help",
      intensity: "low",
      hint: "A glass elevator car closes round the ball and rides down with lift music, then DINGs open.",
      viewerFacing: "An elevator ride down the tower.",
      path: "/sd5e8r2n6f",
    }),
    command({
      code: "avalanche",
      name: "Avalanche",
      description: "A giant boulder rolls round the tower, scoops up the ball and smashes down that many floors.",
      category: "Boost",
      field: down(30),
      intent: "help",
      intensity: "high",
      hint: "A zone-themed boulder rolls round the tower, scoops the ball and crashes down through the rings.",
      viewerFacing: "A boulder flattens its way down the tower with the ball.",
      path: "/sd3a7c9j2g",
    }),
    command({
      code: "vhs_fast_forward",
      name: "VHS Fast Forward",
      description: "The tape fast-forwards: the ball hops down that many floors at tape speed.",
      category: "Boost",
      field: down(15),
      intent: "help",
      intensity: "medium",
      hint: "VHS tracking lines and a FF ▶▶ overlay appear while the ball hops down quickly, then PLAY.",
      viewerFacing: "The game fast-forwards the ball down the tower.",
      path: "/sd6v1f5k8h",
    }),
    // ── Floors up (sabotage) ─────────────────────────────────────────────────
    command({
      code: "remove_floors",
      name: "Remove Floors",
      description: "The ball is rocketed back up that many floors and the rings rebuild beneath it.",
      category: "Disrupt",
      field: up(10),
      intent: "hinder",
      intensity: "medium",
      hint: "The ball launches upward, the rings rebuild below it and the floor counter drops by the amount.",
      viewerFacing: "The ball gets blasted back up the tower.",
      path: "/sd7r4m1z3j",
    }),
    command({
      code: "claw_machine",
      name: "Claw Machine",
      description: "An arcade claw grabs the ball and hauls it back up that many floors.",
      category: "Disrupt",
      field: up(10),
      intent: "hinder",
      intensity: "medium",
      hint: "An arcade claw with the viewer's name descends, grabs the ball, nearly drops it and hauls it up.",
      viewerFacing: "A claw machine steals the ball back up the tower.",
      path: "/sd1c9w6p4k",
    }),
    command({
      code: "vhs_rewind",
      name: "VHS Rewind",
      description: "The tape rewinds: shattered rings fly back together and the ball goes back up that many floors.",
      category: "Disrupt",
      field: up(15),
      intent: "hinder",
      intensity: "medium",
      hint: "VHS tracking lines and a ◀◀ REW overlay appear; ring pieces fly back together as the ball un-bounces upward.",
      viewerFacing: "The game rewinds the streamer's progress.",
      path: "/sd4w2y8e5l",
    }),
    command({
      code: "ufo_abduction",
      name: "UFO Abduction",
      description: "A UFO's tractor beam lifts the ball back up that many floors.",
      category: "Disrupt",
      field: up(20),
      intent: "hinder",
      intensity: "medium",
      hint: "A saucer descends, its tractor beam lifts the ball up the tower and the rings re-materialise below.",
      viewerFacing: "Aliens abduct the ball back up the tower.",
      path: "/sd8u5b3t1m",
    }),
    command({
      code: "geyser",
      name: "Geyser",
      description: "A geyser erupts up the tower and rides the ball back up that many floors.",
      category: "Disrupt",
      field: up(25),
      intent: "hinder",
      intensity: "high",
      hint: "A column of the zone's liquid (syrup, water, lava, plasma) erupts and carries the ball upward.",
      viewerFacing: "A geyser blasts the ball back up the tower.",
      path: "/sd2y9g7r6n",
    }),
    command({
      code: "balloon_lift",
      name: "Balloon Lift",
      description: "Balloons float the ball back up that many floors until a dart pops them.",
      category: "Disrupt",
      field: up(5),
      intent: "hinder",
      intensity: "low",
      hint: "Balloons tie onto the ball and float it upward (more floors, more balloons) until a dart pops them.",
      viewerFacing: "Balloons carry the ball back up the tower.",
      path: "/sd6l3n9d2p",
    }),
    command({
      code: "reset_floors",
      name: "Reset Floors",
      description: "A vortex drags the ball all the way back to floor 0 and restarts the run clock.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "high",
      hint: "A vortex swirls, the ball is dragged back up to the top and the floor counter returns to 0.",
      viewerFacing: "The streamer's run goes all the way back to the start.",
      path: "/sd9z5k1x8q",
    }),
    command({
      code: "instant_restart",
      name: "Instant Restart",
      description:
        "Restarts the run immediately on a fresh tower at floor 0, even mid-cinematic. Effects clear; wins are kept.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "high",
      hint: "The screen dips to dark at once, RESTART! shows, and a new tower starts at floor 0 with no countdown.",
      viewerFacing: "Instant restart with no warning.",
      path: "/sd3q8j4f7r",
    }),
    // ── Tower modifiers ──────────────────────────────────────────────────────
    command({
      code: "fireball",
      name: "Fireball",
      description: "The ball blazes and smashes through every ring it lands on, danger included.",
      category: "Boost",
      field: duration(8, 120),
      intent: "help",
      intensity: "medium",
      hint: "The ball glows with a fire trail and smashes rings on landing, including danger wedges; steel stops it.",
      viewerFacing: "The ball becomes a fireball that smashes everything.",
      path: "/sd5f2h6c9s",
    }),
    command({
      code: "shield",
      name: "Shield",
      description: "A bubble that protects the ball from that many danger landings.",
      category: "Boost",
      field: { name: "amount", label: "Hits", type: "number", defaultValue: "3", minimum: 1, maximum: 50, step: 1 },
      intent: "help",
      intensity: "low",
      hint: "A bubble surrounds the ball and a large shield badge shows the hits left; danger landings pop one each.",
      viewerFacing: "A shield that saves the streamer from bad landings.",
      path: "/sd7s1d4g3t",
    }),
    command({
      code: "wide_gaps",
      name: "Wide Gaps",
      description: "The next rings open up with huge gaps and no danger.",
      category: "Boost",
      field: floors("Floors", 15, 200),
      intent: "help",
      intensity: "low",
      hint: "The rings below the ball rebuild with wide gaps and no danger wedges.",
      viewerFacing: "The next floors become easy.",
      path: "/sd1w7a5k2u",
    }),
    command({
      code: "danger_zone",
      name: "Danger Zone",
      description: "The next rings fill up with extra danger wedges.",
      category: "Disrupt",
      field: floors("Floors", 15, 200),
      intent: "hinder",
      intensity: "medium",
      hint: "The rings below the ball rebuild with many more danger wedges.",
      viewerFacing: "The next floors get much harder.",
      path: "/sd4d9z3m6v",
    }),
    command({
      code: "steel_rings",
      name: "Steel Rings",
      description: "The next rings turn to unbreakable steel with one narrow gap each.",
      category: "Disrupt",
      field: floors("Floors", 5, 100),
      intent: "hinder",
      intensity: "medium",
      hint: "The rings below the ball turn grey steel with a single narrow gap; a fireball clangs off them.",
      viewerFacing: "Steel rings the streamer has to find a way through.",
      path: "/sd8k6s2b1w",
    }),
    command({
      code: "freeze",
      name: "Freeze",
      description: "The tower freezes solid and can't be spun until the ice cracks.",
      category: "Disrupt",
      field: duration(5, 60),
      intent: "hinder",
      intensity: "medium",
      hint: "FROZEN! pops up, frost covers the screen edges and spinning does nothing until the ice cracks.",
      viewerFacing: "The tower freezes and the streamer can't spin it.",
      path: "/sd2i5x9h4x",
    }),
    command({
      code: "reverse_controls",
      name: "Reverse Controls",
      description: "Spinning works backwards for the duration.",
      category: "Disrupt",
      field: duration(10, 120),
      intent: "chaos",
      intensity: "medium",
      hint: "A large CONTROLS REVERSED badge shows the seconds left and dragging or A/D spins the tower the other way.",
      viewerFacing: "Left is right and right is left.",
      path: "/sd6c3r8l5y",
    }),
    command({
      code: "wild_spin",
      name: "Wild Spin",
      description: "The tower drifts round on its own and the streamer has to fight it.",
      category: "Disrupt",
      field: duration(10, 120),
      intent: "chaos",
      intensity: "medium",
      hint: "The tower keeps turning by itself, changing direction, and the streamer has to counter-spin.",
      viewerFacing: "The tower spins on its own.",
      path: "/sd9w4j1n7z",
    }),
    command({
      code: "hyper_speed",
      name: "Hyper Speed",
      description: "Everything runs 1.6× faster for the duration.",
      category: "Disrupt",
      field: duration(10, 120),
      intent: "chaos",
      intensity: "medium",
      hint: "HYPER SPEED! pops up, speed lines frame the screen and the ball falls and bounces noticeably faster.",
      viewerFacing: "The game speeds up.",
      path: "/sd3h7p2c9a",
    }),
    // ── Wins and the reset countdown ─────────────────────────────────────────
    command({
      code: "add_win",
      name: "Add Win",
      description: "Classic mode: adds wins (it can pass the target) with a random celebration.",
      category: "Wins",
      field: { name: "amount", label: "Wins", type: "number", defaultValue: "1", minimum: 1, step: 1 },
      intent: "help",
      intensity: "medium",
      hint: "One of several trophy celebrations plays and the WIN pill under the goal bar goes up; it glows gold at the target. Endless mode shows NO WINS IN ENDLESS.",
      viewerFacing: "A win for the streamer, with a celebration.",
      path: "/sd5a8w3e6b",
    }),
    command({
      code: "remove_win",
      name: "Remove Win",
      description: "Classic mode: takes away wins (it can go below zero) with a random calamity.",
      category: "Wins",
      field: { name: "amount", label: "Wins", type: "number", defaultValue: "1", minimum: 1, step: 1 },
      intent: "hinder",
      intensity: "medium",
      hint: "One of several trophy calamities plays and the WIN pill under the goal bar goes down; below zero it turns red.",
      viewerFacing: "A win taken away from the streamer.",
      path: "/sd1r6l9w2c",
    }),
    command({
      code: "reset_timer",
      name: "Reset Timer",
      description:
        "Starts a large RESET IN countdown while the streamer keeps playing. At zero the run goes back to floor 0.",
      category: "Disrupt",
      field: {
        name: "seconds",
        label: "Countdown",
        type: "number",
        defaultValue: "60",
        minimum: 5,
        maximum: 600,
        step: 1,
        ui: { control: "slider", suffix: "seconds" },
      },
      intent: "hinder",
      intensity: "high",
      hint: "A large countdown dial appears in the middle of the screen; at zero the reset vortex runs. Another timer can only shorten it.",
      viewerFacing: "Race the clock before the run resets.",
      path: "/sd7t2c5r8d",
    }),
    command({
      code: "reset_save",
      name: "Reset Save",
      description: "Stops a running Reset Timer.",
      category: "Boost",
      intent: "help",
      intensity: "low",
      hint: "The reset countdown disappears with a saved fanfare and confetti and the run carries on; with no countdown running it does nothing.",
      viewerFacing: "Saves the streamer from a reset countdown.",
      path: "/sd4s9v1k3e",
    }),
  ],
};

export default manifest;
