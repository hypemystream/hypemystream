import type { Command, Field, GameManifest } from "../src/schema";

/**
 * Planet Blaster — an `hms-remote` web game hosted from `games/web/planet-blaster`. The streamer
 * demolishes a themed voxel structure (1,000–5,000+ blocks) by firing planets at it; viewer gifts
 * rebuild or remove blocks, load black holes, send repair drones, change the planet gun for a while,
 * throw weather at the arena, or warp the streamer to the next or previous level.
 *
 * `webhook.giftName` must stay byte-identical to the gift keys in
 * `games/web/planet-blaster/src/hmsBridge.js`. Field names are limited to what the desktop loopback
 * bridge forwards as the event amount (`amount`, `blocks`, `seconds`). The block amounts are
 * deliberately unbounded here — the game accepts any size. (The bridge still clamps a single event's
 * amount to 10,000.)
 */

const nickname = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;

const blocksToAdd = {
  name: "amount",
  label: "Blocks to add",
  type: "number",
  defaultValue: "25",
  exampleValue: "100",
  minimum: 1,
  step: 1,
} satisfies Field;

const blocksToRemove = {
  name: "amount",
  label: "Blocks to remove",
  type: "number",
  defaultValue: "25",
  exampleValue: "100",
  minimum: 1,
  step: 1,
} satisfies Field;

const blocksToSwallow = {
  name: "blocks",
  label: "Blocks to swallow",
  type: "number",
  defaultValue: "100",
  exampleValue: "250",
  minimum: 1,
  step: 1,
} satisfies Field;

const boxLayers = {
  name: "amount",
  label: "Box layers",
  type: "number",
  defaultValue: "2",
  minimum: 1,
  maximum: 6,
  step: 1,
  ui: { control: "slider" },
} satisfies Field;

const resetCountdown = {
  name: "seconds",
  label: "Countdown",
  type: "number",
  defaultValue: "60",
  minimum: 5,
  maximum: 600,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
} satisfies Field;

const blocksToRepair = {
  name: "blocks",
  label: "Blocks to repair",
  type: "number",
  defaultValue: "20",
  exampleValue: "50",
  minimum: 1,
  maximum: 500,
  step: 1,
} satisfies Field;

// Timed effects stack: repeat gifts add their seconds, up to two minutes of any one effect.
function duration(defaultSeconds: number): Field {
  return {
    name: "seconds",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultSeconds),
    minimum: 1,
    maximum: 60,
    step: 1,
    ui: { control: "slider", suffix: "seconds" },
  };
}

type TimedEffect = {
  code: string;
  name: string;
  description: string;
  category: string;
  intent: "help" | "hinder" | "chaos";
  intensity: "low" | "medium" | "high";
  hint: string;
  viewerFacing: string;
  path: string;
  defaultSeconds?: number;
};

function timedEffect(effect: TimedEffect): Command {
  return {
    code: effect.code,
    name: effect.name,
    description: effect.description,
    category: effect.category,
    fields: [duration(effect.defaultSeconds ?? 10), nickname],
    enabled: true,
    verify: { kind: "visual", hint: effect.hint },
    design: {
      intent: effect.intent,
      intensity: effect.intensity,
      viewerFacing: effect.viewerFacing,
      streamerSensitive: effect.intent !== "help",
    },
    webhook: { path: effect.path, giftName: effect.name },
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-planet-blaster-remote",
  gameId: "game-hms-planet-blaster-remote",
  name: "Planet Blaster",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "planet-blaster",
    entry: "index.html",
    webhookPort: 7321,
    window: { width: 1280, height: 720 },
  },
  commands: [
    {
      code: "add_blocks",
      name: "Add Blocks",
      description:
        "Rebuild smashed blocks. Any amount beyond what was smashed becomes a shield the streamer must smash through before progress counts again.",
      category: "Disrupt",
      fields: [blocksToAdd, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "An amber ring flashes where the streamer is looking and smashed blocks pop back into place around it, glowing amber for a moment; any excess raises an amber shield and a +N badge under the level bar.",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "Blocks rebuild around where the streamer is looking; extra blocks wrap the structure in a +N shield that hits must break first.",
        streamerSensitive: true,
      },
      webhook: { path: "/pb4a7d2k9x", giftName: "Add Blocks" },
    },
    {
      code: "remove_blocks",
      name: "Remove Blocks",
      description:
        "Pop blocks off the structure for the streamer, draining any shield first. Removing the last block clears the level.",
      category: "Boost",
      fields: [blocksToRemove, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The shield drains first, then a green ring flashes where the streamer is looking; the chosen blocks pulse green for a moment and burst out as a crater.",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing:
          "A crater of blocks bursts out where the streamer is looking and the blocks-left counter drops by the gifted amount.",
        streamerSensitive: false,
      },
      webhook: { path: "/pr8m3q6t1z", giftName: "Remove Blocks" },
    },
    {
      code: "black_hole",
      name: "Black Hole",
      description:
        "Load a black hole into the planet gun. The streamer's next shot fires it, and where it lands it swallows the set number of blocks nearest the impact.",
      category: "Boost",
      fields: [blocksToSwallow, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The gun's chamber shows a black core with a glowing ring; the next shot flies as a black sphere and, on impact, blocks spiral into it and vanish.",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The streamer's next shot becomes a black hole that swallows a chunk of the structure.",
        streamerSensitive: false,
      },
      webhook: { path: "/pk6w1j9d3s", giftName: "Black Hole" },
    },
    timedEffect({
      code: "mega_planets",
      name: "Mega Planets",
      description: "Every planet the streamer fires is huge and blasts a much bigger crater for the duration.",
      category: "Boost",
      intent: "help",
      intensity: "medium",
      hint: "Planets swell to over twice their size just after leaving the gun, with a soft gold glow, and knock out wide craters; a Mega Planets timer chip counts down at the bottom left.",
      viewerFacing: "Giant golden planets smash huge craters for a few seconds.",
      path: "/pm2x7c4v8h",
    }),
    timedEffect({
      code: "rapid_fire",
      name: "Rapid Fire",
      description: "Triples the planet gun's fire rate for the duration.",
      category: "Boost",
      intent: "help",
      intensity: "medium",
      hint: "Holding fire streams planets about three times faster, the gun glows gold and its fins spin; a Rapid Fire timer chip counts down.",
      viewerFacing: "The planet gun fires three times as fast for a few seconds.",
      path: "/pf9r3n6b1y",
    }),
    timedEffect({
      code: "planet_spread",
      name: "Planet Spread",
      description: "Every shot fires three planets in a fan for the duration.",
      category: "Boost",
      intent: "help",
      intensity: "medium",
      hint: "Each shot leaves the gun as three planets spreading left, centre and right; a Planet Spread timer chip counts down.",
      viewerFacing: "Every shot fires three planets at once for a few seconds.",
      path: "/ps5t8e2m7q",
    }),
    {
      code: "repair_drone",
      name: "Repair Drone",
      description:
        "A drone flies in and rebuilds smashed blocks one by one until it has repaired the gifted amount. Planets pass straight through it, so it can't be shot down.",
      category: "Disrupt",
      fields: [blocksToRepair, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "A drone with a countdown label flies to the structure and rapidly beams smashed blocks back into place with a teal flash, finishing within about 5 s for 10 blocks and never more than 15 s; planets pass straight through it.",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A drone rebuilds the structure block by block, and the streamer can't shoot it down.",
        streamerSensitive: true,
      },
      webhook: { path: "/pd3h8k5w2n", giftName: "Repair Drone" },
    },
    timedEffect({
      code: "overheat",
      name: "Overheat",
      description: "The planet gun overheats, firing at less than half its normal rate for the duration.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "low",
      hint: "The gun's heat bar pins near full, it vents steam, and shots come noticeably slower; an Overheat timer chip counts down.",
      viewerFacing: "The planet gun overheats and fires much slower for a few seconds.",
      path: "/po7v2g9c4j",
    }),
    timedEffect({
      code: "solar_wind",
      name: "Solar Wind",
      description: "A gusting solar wind blows planets off course for the duration.",
      category: "Chaos",
      intent: "chaos",
      intensity: "medium",
      hint: "Golden streaks sweep across the arena and every planet is blown far off to one side, so shots aimed straight at the structure miss unless the streamer aims well upwind; a Solar Wind chip's arrow shows which way it blows.",
      viewerFacing: "A solar wind blows every shot way off to the side for a few seconds.",
      path: "/pw4q9z6x1r",
    }),
    timedEffect({
      code: "eclipse",
      name: "Eclipse",
      description: "The sky goes dark for the duration; only the gun's headlamp lights the structure.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "medium",
      hint: "The sky and scene fade almost to black and a spotlight follows where the streamer aims; the light returns when the Eclipse chip runs out.",
      viewerFacing: "The lights go out and the streamer aims by headlamp for a few seconds.",
      path: "/pe1n6y3k8t",
      defaultSeconds: 12,
    }),
    timedEffect({
      code: "meteor_shower",
      name: "Meteor Shower",
      description:
        "Meteors rain down on the streamer for the duration, aimed at where they are heading. Red rings mark where they will land; a hit nudges the streamer aside.",
      category: "Chaos",
      intent: "chaos",
      intensity: "high",
      hint: "Red warning rings appear on and around the streamer, flaming meteors slam into them, and a hit nudges the streamer a few steps with a brief orange flash.",
      viewerFacing: "Meteors rain down on the streamer — dodge the red rings.",
      path: "/pu8c5b2f6g",
    }),
    {
      code: "next_level",
      name: "Next Level",
      description:
        "Zap the current structure and warp the streamer to the next level. From the last level it wraps around to the first.",
      category: "Levels",
      fields: [nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "A charging beam locks onto the structure, it vaporises in a blinding flash, the screen warps through a star tunnel and the next level materialises under its name banner.",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The current structure gets zapped and the streamer warps to the next level.",
        streamerSensitive: true,
      },
      webhook: { path: "/pn2j7s4d9v", giftName: "Next Level" },
    },
    {
      code: "previous_level",
      name: "Previous Level",
      description:
        "Rewind the streamer to the previous level. The structure is sucked into a vortex and the earlier level rebuilds. On the first level it replays that level.",
      category: "Levels",
      fields: [nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "A VHS-style REWIND overlay appears, the structure spirals up into a vortex and the previous level's blocks fly back out of it to rebuild under its name banner.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Rewind! The streamer is sent back to the previous level.",
        streamerSensitive: true,
      },
      webhook: { path: "/pv6m1x8h3c", giftName: "Previous Level" },
    },
    {
      code: "boxed",
      name: "Boxed",
      description:
        "Trap the streamer in a glowing box of blocks, as many layers thick as set. They have to shoot their way out; once they escape, the rest of the box vanishes.",
      category: "Disrupt",
      fields: [boxLayers, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Glowing panel blocks fly in and slam shut around the streamer, lit from inside; every block takes five planet hits (flashing and darkening as it wears), and walking out through a hole dissolves the rest.",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is boxed in and has to blast their way out.",
        streamerSensitive: true,
      },
      webhook: { path: "/pq3z8b5n1k", giftName: "Boxed" },
    },
    timedEffect({
      code: "jail",
      name: "Jail",
      description:
        "Lock the streamer in a floating jail cell themed to the level, unable to shoot, for the set time, then put them back where they were. More jail while locked up adds time.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "high",
      hint: "The streamer teleports into a themed cell high above the arena as the bars slam down; a JAILED timer counts down at the bottom and rolls up with a +Ns when more time is added.",
      viewerFacing: "Straight to jail: no shooting until the timer runs out.",
      path: "/pj7c2x9m4f",
      defaultSeconds: 12,
    }),
    timedEffect({
      code: "upside_down",
      name: "Upside Down",
      description: "Flips the streamer's view upside down for the duration.",
      category: "Screen",
      intent: "chaos",
      intensity: "medium",
      hint: "The whole view rolls over until the sky is at the bottom; it rolls back when the Upside Down chip runs out.",
      viewerFacing: "The streamer's world flips upside down.",
      path: "/pz5u1d8w3q",
      defaultSeconds: 12,
    }),
    timedEffect({
      code: "spin_screen",
      name: "Spin Screen",
      description: "Spins the streamer's view round and round for the duration.",
      category: "Screen",
      intent: "chaos",
      intensity: "medium",
      hint: "The view rotates continuously and finishes its turn smoothly when the Spin Screen chip runs out.",
      viewerFacing: "The streamer's screen spins round and round.",
      path: "/ps9n4r2v7j",
      defaultSeconds: 12,
    }),
    timedEffect({
      code: "high_fov",
      name: "Super High FOV",
      description: "Stretches the streamer's view to an extreme wide angle for the duration.",
      category: "Screen",
      intent: "chaos",
      intensity: "medium",
      hint: "The view widens into a fisheye stretch around the edges; it waits in the queue if Super Low FOV is running.",
      viewerFacing: "Super wide, stretched-out vision for a few seconds.",
      path: "/ph6f3k8y1c",
      defaultSeconds: 12,
    }),
    timedEffect({
      code: "low_fov",
      name: "Super Low FOV",
      description: "Zooms the streamer's view right in, like a scope, for the duration.",
      category: "Screen",
      intent: "chaos",
      intensity: "medium",
      hint: "The view zooms in tight on whatever the streamer aims at; it waits in the queue if Super High FOV is running.",
      viewerFacing: "Tunnel vision: the streamer's view zooms way in.",
      path: "/pl2g7t5b9x",
      defaultSeconds: 12,
    }),
    timedEffect({
      code: "small_planets",
      name: "Small Planets",
      description: "The planet gun fires tiny planets that knock out only one block each, for the duration.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "medium",
      hint: "Planets leave the gun at a fraction of their size and each hit removes a single block; it waits in the queue if Mega Planets is running.",
      viewerFacing: "Tiny planets that only chip off one block each.",
      path: "/pn8s3m6q2h",
      defaultSeconds: 12,
    }),
    {
      code: "reset_game",
      name: "Reset Game",
      description:
        "Warp the whole game back in time to level 1, overriding everything else going on. Events still waiting in the queue play afterwards.",
      category: "Levels",
      fields: [nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "A sepia clock tunnel with spinning numerals fills the screen, the view rolls round twice as the structure collapses into it, and level 1 materialises under a TIME RESET banner.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Time warp: the streamer is sent all the way back to level 1.",
        streamerSensitive: true,
      },
      webhook: { path: "/pr4t9e1g6w", giftName: "Reset Game" },
    },
    {
      code: "reset_timer",
      name: "Reset Game Timer",
      description:
        "Start a countdown asking viewers to save the streamer. If it reaches zero the game resets to level 1; a Reset Game Save stops it.",
      category: "Levels",
      fields: [resetCountdown, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "A big red GAME RESET IN dial with SAVE ME? fills the middle of a dimmed screen and the streamer is frozen; the clock ticks and a heartbeat vignette pounds harder in the last ten seconds.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A doomsday clock: save the streamer before it hits zero or the game resets.",
        streamerSensitive: true,
      },
      webhook: { path: "/pt1c5v8r3n", giftName: "Reset Game Timer" },
    },
    {
      code: "reset_save",
      name: "Reset Game Save",
      description: "Stop a running Reset Game Timer and save the streamer's progress.",
      category: "Levels",
      fields: [nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The countdown freezes and turns gold, a SAVED! stamp lands with light rays behind it, confetti bursts and the red vignette clears.",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "Save the day: stops the reset countdown.",
        streamerSensitive: false,
      },
      webhook: { path: "/pv2s7a4d9m", giftName: "Reset Game Save" },
    },
    timedEffect({
      code: "multiplier_plus",
      name: "Multiplier +",
      description:
        "Spin a reel of planets that lands on 2x to 5x. For the duration every shot takes that many times the blocks.",
      category: "Boost",
      intent: "help",
      intensity: "high",
      hint: "A big gold reel of planets spins in the middle of the screen and lands on x2 to x5, then craters get that much bigger; a rainbow MULTIPLIER badge counts down under the level bar. Waits in the queue while another multiplier or a reset timer runs.",
      viewerFacing: "Spin the multiplier: every shot takes up to five times the blocks.",
      path: "/pm9x2p5l7t",
      defaultSeconds: 15,
    }),
    timedEffect({
      code: "multiplier_minus",
      name: "Multiplier -",
      description:
        "Spin a reel of planets that lands on 2x to 5x. For the duration the blocks are hardened and take that many hits to break.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "high",
      hint: "A big steel reel of armoured planets lands on x2 to x5, steel armour sweeps up the structure, and hits that don't break a block flash it and darken it; a rainbow HARDENED badge counts down under the level bar.",
      viewerFacing: "Spin the multiplier: the blocks turn to steel and take up to five hits each.",
      path: "/pw6h1r8k3z",
      defaultSeconds: 15,
    }),
    timedEffect({
      code: "nebula_fog",
      name: "Nebula Fog",
      description: "A thick nebula fog rolls in and the streamer can only see a few metres for the duration.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "medium",
      hint: "Thick fog tinted to the level rolls over the arena and the sky and soft wisps drift past; from the spawn point the structure all but disappears until the streamer walks in close, and the fog lifts when the Nebula Fog chip runs out.",
      viewerFacing: "Fog rolls in and the streamer can barely see the structure.",
      path: "/pg3f8n1w6d",
      defaultSeconds: 15,
    }),
    timedEffect({
      code: "moving_structure",
      name: "Moving Structure",
      description:
        "Thrusters lift the structure off the ground and it cruises around the arena, turning as it goes, for the duration.",
      category: "Disrupt",
      intent: "hinder",
      intensity: "high",
      hint: "Thrusters fire under the structure, it lifts off and glides in a figure-eight while slowly turning, then lands back where it was in a burst of dust when the Moving Structure chip runs out.",
      viewerFacing: "The structure takes off and flies around, so every shot is harder to land.",
      path: "/pm5c2t9x4a",
      defaultSeconds: 15,
    }),
    timedEffect({
      code: "reverse_controls",
      name: "Reverse Controls",
      description: "Reverses the streamer's movement keys and mouse look for the duration.",
      category: "Screen",
      intent: "chaos",
      intensity: "medium",
      hint: "The screen glitches, a CONTROLS REVERSED tag pulses under the crosshair, and walking and aiming both go backwards until the Reverse Controls chip runs out.",
      viewerFacing: "Everything is backwards: left is right and up is down.",
      path: "/pr7x4k2v9e",
      defaultSeconds: 12,
    }),
  ],
};

export default manifest;
