import type { Command, Field, GameManifest } from "../src/schema";

/**
 * HMS - Dropper — an `hms-remote` web game hosted from `games/web/dropper`. The streamer falls down a bright bending pipe
 * through 100 levels of obstacles (22-37 s each) into a pool, steering with Minecraft-style air control. Viewer gifts
 * help (skip a level, shields, slow-down, frozen obstacles, extra leeway, saving a Reset Timer) or hinder
 * (back a level, restarts, speed-up, black fog, blur, pushes, flipped controls, faster obstacles, a wobbling
 * camera, and a Reset Timer that freezes the game on a countdown and resets the run to level 1 unless a
 * viewer sends Reset Save). Every gift goes through an ordered, persisted queue in the game, so none is lost.
 *
 * `webhook.giftName` must stay byte-identical to the `giftName`s in `games/web/dropper/src/hms/catalog.ts`
 * (`games/web/dropper/tests/events.test.ts` pins it). Field names are limited to what the desktop loopback bridge
 * forwards as the event amount (`amount`, `seconds`). Amounts multiply by the gift count and are clamped in the game.
 */

const nickname = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;

function seconds(defaultSeconds: number, maximum: number, label = "Duration"): Field {
  return {
    name: "seconds",
    label,
    type: "number",
    defaultValue: String(defaultSeconds),
    minimum: 1,
    maximum,
    step: 1,
    ui: { control: "slider", suffix: "seconds" },
  };
}

function amount(label: string, defaultValue: number, maximum: number): Field {
  return { name: "amount", label, type: "number", defaultValue: String(defaultValue), minimum: 1, maximum, step: 1 };
}

type Spec = {
  code: string;
  name: string;
  description: string;
  field?: Field;
  intent: "help" | "hinder";
  intensity: "low" | "medium" | "high";
  hint: string;
  viewerFacing: string;
  path: string;
  // shows the desktop's "Can wipe the run" warning: only events that take the streamer's run away
  wipesRun?: boolean;
};

function command(spec: Spec): Command {
  return {
    code: spec.code,
    name: spec.name,
    description: spec.description,
    category: spec.intent === "help" ? "Boost" : "Disrupt",
    fields: spec.field ? [spec.field, nickname] : [nickname],
    enabled: true,
    verify: { kind: "visual", hint: spec.hint },
    design: {
      intent: spec.intent,
      intensity: spec.intensity,
      viewerFacing: spec.viewerFacing,
      streamerSensitive: spec.wipesRun === true,
    },
    webhook: { path: spec.path, giftName: spec.name },
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-dropper-remote",
  gameId: "game-hms-dropper-remote",
  name: "HMS - Dropper",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "dropper",
    entry: "index.html",
    webhookPort: 7323,
    // Portrait 4:5: still tall for the fall, but wide enough that the pipe and HUD don't feel cramped (9:16 was).
    window: { width: 864, height: 1080 },
  },
  commands: [
    // ---- help ----
    command({
      code: "next_level",
      name: "Next Level",
      description: "Skips the streamer straight to the next level.",
      intent: "help",
      intensity: "high",
      hint: "The level panel jumps up by one and the next level's title shows.",
      viewerFacing: "Skips the streamer to the next level.",
      path: "/dr7n2x4k1a",
    }),
    command({
      code: "shield",
      name: "Shield",
      description: "Gives the streamer shield charges. Each one takes a hit instead of failing.",
      field: amount("Charges", 1, 5),
      intent: "help",
      intensity: "medium",
      hint: "A cyan bubble edge appears round the screen and a Shield chip shows the charges; a hit pops it with SHIELD!",
      viewerFacing: "Protects the streamer from the next hit.",
      path: "/dr3s8h1e5d",
    }),
    command({
      code: "slow_down",
      name: "Slow Down",
      description: "Everything runs at 60% speed for a while.",
      field: seconds(10, 60),
      intent: "help",
      intensity: "medium",
      hint: "A Slow Down chip counts down and the fall, steering and obstacles visibly slow.",
      viewerFacing: "Slows the whole game down for a while.",
      path: "/dr5l9w2d0n",
    }),
    command({
      code: "freeze_obstacles",
      name: "Freeze Obstacles",
      description: "Spinning and moving obstacles stop still for a while.",
      field: seconds(8, 30),
      intent: "help",
      intensity: "medium",
      hint: "A Freeze Obstacles chip counts down and every spinner, slider and blinking laser holds still.",
      viewerFacing: "Stops the moving obstacles for a while.",
      path: "/dr2f4z8o6b",
    }),
    command({
      code: "extra_leeway",
      name: "Extra Leeway",
      description: "Grazing an obstacle's edge is forgiven even more for a while.",
      field: seconds(15, 60),
      intent: "help",
      intensity: "low",
      hint: "An Extra Leeway chip counts down; near misses that would fail now pass.",
      viewerFacing: "Makes near misses more forgiving for a while.",
      path: "/dr9x1l4e2w",
    }),
    command({
      code: "reset_save",
      name: "Reset Save",
      description: "Stops a running Reset Timer, so the run is not reset.",
      intent: "help",
      intensity: "low",
      hint: "The frozen RUN RESETS IN countdown disappears with SAVED! and the game carries on; with no countdown it does nothing.",
      viewerFacing: "Saves the streamer from a Reset Timer.",
      path: "/dr4r8s1v6e",
    }),
    // ---- hinder ----
    command({
      code: "previous_level",
      name: "Previous Level",
      description: "Sends the streamer back one level.",
      intent: "hinder",
      intensity: "high",
      hint: "The level panel drops by one and that level's title shows.",
      viewerFacing: "Sends the streamer back a level.",
      path: "/dr8p2v5l3b",
    }),
    command({
      code: "restart_level",
      name: "Restart Level",
      description: "Starts the current level again from the top.",
      intent: "hinder",
      intensity: "medium",
      hint: "The streamer is put back at the top of the same level and the level timer restarts.",
      viewerFacing: "Restarts the level the streamer is on.",
      path: "/dr1r6l9t4k",
    }),
    command({
      code: "restart_game",
      name: "Restart Game",
      description: "Sends the streamer back to level 1. The run timer keeps going.",
      intent: "hinder",
      intensity: "high",
      hint: "The level panel shows level 1 and the run timer keeps counting.",
      viewerFacing: "Sends the streamer back to level 1.",
      path: "/dr5g3r7m2x",
      wipesRun: true,
    }),
    command({
      code: "speed_up",
      name: "Speed Up",
      description: "Everything runs at 150% speed for a while.",
      field: seconds(10, 60),
      intent: "hinder",
      intensity: "medium",
      hint: "A Speed Up chip counts down and the fall, steering and obstacles visibly speed up.",
      viewerFacing: "Speeds the whole game up for a while.",
      path: "/dr7s1p5u9d",
    }),
    command({
      code: "black_fog",
      name: "Black Fog",
      description: "Thick dark fog fills the pipe for a while, so only the nearest obstacle shows.",
      field: seconds(8, 30),
      intent: "hinder",
      intensity: "medium",
      hint: "The pipe darkens and the far end disappears into fog; a Black Fog chip counts down.",
      viewerFacing: "Fills the pipe with dark fog.",
      path: "/dr3b6f2g8k",
    }),
    command({
      code: "blur",
      name: "Blur",
      description: "The streamer's view goes blurry for a while.",
      field: seconds(6, 30),
      intent: "hinder",
      intensity: "medium",
      hint: "The whole game view goes soft and blurry; a Blur chip counts down.",
      viewerFacing: "Blurs the streamer's view.",
      path: "/dr6b2l8u4r",
    }),
    command({
      code: "push",
      name: "Push",
      description: "Shoves the streamer sideways in a random direction. 1 is light, 2 strong, 3 extreme.",
      field: amount("Strength", 2, 3),
      intent: "hinder",
      intensity: "medium",
      hint: "An arrow sweeps across the screen the way they were pushed, with a shockwave ring and a small shake.",
      viewerFacing: "Pushes the streamer sideways.",
      path: "/dr2p9u4s7h",
    }),
    command({
      code: "flip_controls",
      name: "Flip Controls",
      description: "Left and right steering are swapped for a while.",
      field: seconds(8, 30),
      intent: "hinder",
      intensity: "medium",
      hint: "A Flip Controls chip counts down; steering left moves right.",
      viewerFacing: "Swaps the streamer's left and right.",
      path: "/dr8f3c1l5p",
    }),
    command({
      code: "spin_faster",
      name: "Spin Obstacles Faster",
      description: "Spinning and moving obstacles go twice as fast for a while.",
      field: seconds(10, 40),
      intent: "hinder",
      intensity: "medium",
      hint: "A Spin Faster chip counts down and every spinner, slider and laser moves at double speed.",
      viewerFacing: "Makes the obstacles spin twice as fast.",
      path: "/dr4s6p2f9t",
    }),
    command({
      code: "wobble_camera",
      name: "Wobble Camera",
      description: "The streamer's view sways from side to side for a while.",
      field: seconds(8, 30),
      intent: "hinder",
      intensity: "low",
      hint: "The view rolls gently left and right; a Wobble Camera chip counts down.",
      viewerFacing: "Makes the streamer's view sway.",
      path: "/dr1w5b8c2m",
    }),
    command({
      code: "reset_timer",
      name: "Reset Timer",
      description:
        "Freezes the game on a big RUN RESETS IN countdown. At zero the run goes back to level 1 with a fresh run timer, unless a viewer sends Reset Save first.",
      field: seconds(30, 300, "Countdown"),
      intent: "hinder",
      intensity: "high",
      hint: "The game freezes behind a red countdown card; at zero it restarts at level 1 with RUN RESET.",
      viewerFacing: "Starts a countdown that resets the streamer's run.",
      path: "/dr6r2t9m4z",
      wipesRun: true,
    }),
  ],
};

export default manifest;
