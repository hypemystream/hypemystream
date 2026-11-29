import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Moon Sweepers (Steam 5335510, DragDrop Games, Unity 6000.6 IL2CPP / BepInEx 6 be.788 with a patched loader; Mono /
// BepInEx 5 until the game's 2026-10-24 update).
// Sweep lunar dust with a toothbrush, sell it, buy bigger tools. No fail state; the one danger is a ragdoll knock.
// Design brief: games/unity/Moon Sweepers/docs/event-design.md. Gifts land only in the streamer's own moon (solo or
// host); a joined crew client refuses them.

// No maximum by default: timed effects take any duration and a repeat adds to the time left without a cap.
function secondsField(defaultValue: number, maximum?: number, minimum = 3): Field {
  return {
    name: "seconds",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum ?? Number.POSITIVE_INFINITY, defaultValue * 2)),
    minimum,
    maximum,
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

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
}

/** A timed effect took the gift (started, queued behind another on its lane, or extended). */
function timedAccepted(code: string): Verify {
  return stateDiff(`(after.effects.accepted["${code}"] || 0) > (before.effects.accepted["${code}"] || 0)`, 600);
}

/** Either the effect landed or the gift was an honest, credited miss (nothing to act on right now). */
function orMissed(assert: string, code: string): string {
  return `(${assert}) || (after.commands.misses["${code}"] || 0) > (before.commands.misses["${code}"] || 0)`;
}

function design(
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design {
  return { intent, intensity, viewerFacing, streamerSensitive };
}

function radiusField(defaultValue: number): Field {
  return {
    name: "radius",
    label: "Radius",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue * 2),
    minimum: 1,
    maximum: 13000,
    step: 1,
    ui: { control: "input", suffix: "metres" },
  };
}

// How many whole sectors (the game's hexes) a sector gift covers, nearest the streamer first.
const sectorsField: Field = {
  name: "sectors",
  label: "Sectors",
  type: "number",
  defaultValue: "1",
  exampleValue: "3",
  minimum: 1,
  maximum: 100,
  step: 1,
  ui: { control: "input" },
};

const PLAYER = "Player";
const TOOLS = "Tools";
const WORLD = "World";
const SCREEN = "Screen";
const VEHICLE = "Vehicle";
const GAME = "Game";

const commands: Command[] = [
  {
    code: "player/knock",
    name: "Knock Flying",
    description:
      "Launches the streamer into a low-gravity ragdoll tumble, credited by name. If they are driving, they hop out first.",
    category: PLAYER,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.knock.landed > before.knock.landed || after.knock.pending > before.knock.pending", 800),
    design: design(
      "chaos",
      "medium",
      "The astronaut cartwheels across the moon in slow motion: knocked flying by the gifter.",
    ),
  },
  {
    code: "world/mug-rain",
    name: "Mug Rain",
    description:
      "Coffee mugs from the station kitchen rain down around the streamer. They tidy themselves away after 40 seconds.",
    category: WORLD,
    fields: [
      {
        name: "amount",
        label: "Amount",
        type: "number",
        defaultValue: "12",
        exampleValue: "30",
        minimum: 1,
        maximum: 1000,
        step: 1,
        ui: { control: "input", suffix: "mugs" },
      },
      attributionField,
    ],
    enabled: true,
    verify: stateDiff("after.mugs.spawned > before.mugs.spawned", 1500),
    design: design(
      "chaos",
      "low",
      "A shower of real coffee mugs tumbles out of the black sky and bounces off the dust.",
    ),
  },
  {
    code: "world/add-dirt",
    name: "Add Dust",
    description:
      "Dust settles back over a circle of ground the streamer has already cleaned, finished sectors included. Station pads stay clean.",
    category: WORLD,
    fields: [radiusField(4), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.dirt.added > before.dirt.added", "world/add-dirt"), 600),
    design: design(
      "hinder",
      "medium",
      "Grey moon dust creeps back over the patch the streamer just swept, pebbles and all.",
      true,
    ),
  },
  {
    code: "world/remove-dirt",
    name: "Remove Dust",
    description: "Sweeps a circle of dust around the streamer clean and sells the dust straight away.",
    category: WORLD,
    fields: [radiusField(4), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.dirt.removed > before.dirt.removed", "world/remove-dirt"), 600),
    design: design("help", "low", "A clean circle sweeps itself out around the astronaut and the money pops up."),
  },
  {
    code: "world/fill-sector",
    name: "Fill Sector",
    description:
      "Dust fills back in over the sectors nearest the streamer that they have already cleaned or swept into, right up to the sector edges. Finished sectors come off the SECTORS CLEAN count.",
    category: WORLD,
    fields: [sectorsField, attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.sectors.fills > before.sectors.fills", "world/fill-sector"), 1500),
    design: design(
      "hinder",
      "medium",
      "A whole hex the streamer just cleaned turns grey again, edge to edge, in a heartbeat.",
      true,
    ),
  },
  {
    code: "world/clean-sector",
    name: "Clean Sector",
    description:
      "Finishes the unfinished sectors nearest the streamer, starting with the one they stand in, pays the sector bonus and sells the dust straight away.",
    category: WORLD,
    fields: [sectorsField, attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.sectors.cleans > before.sectors.cleans", "world/clean-sector"), 1500),
    design: design(
      "help",
      "low",
      "The hex under the astronaut flashes finished, the money pops up and the counter ticks on.",
    ),
  },
  {
    code: "cleaner/spawn",
    name: "Spawn Cleaner",
    description:
      "A robot vacuum with the gifter's name above it rolls out in front of the streamer and cleans for the duration, selling its dust straight away. Faster robots cover more ground and earn more.",
    category: TOOLS,
    fields: [
      secondsField(20),
      {
        name: "speed",
        label: "Speed",
        type: "number",
        defaultValue: "1",
        exampleValue: "3",
        minimum: 1,
        maximum: 5,
        step: 1,
        ui: { control: "input", suffix: "x" },
      },
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.cleaners.spawned > before.cleaners.spawned", "cleaner/spawn"), 800),
    design: design(
      "help",
      "medium",
      "A little robot vacuum with the viewer's name over it rolls out, then trundles off to the nearest dust, popping out money as it cleans.",
    ),
  },
  {
    code: "cleaner/remove",
    name: "Remove Cleaner",
    description: "Sends the newest gift cleaner robot home early. The game's own robots are never touched.",
    category: TOOLS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.cleaners.removed > before.cleaners.removed", "cleaner/remove"), 800),
    design: design("hinder", "low", "The newest gift robot shrinks away and its last earnings are counted."),
  },
  {
    code: "player/jail",
    name: "Jail",
    description:
      "Locks the streamer in a moon quarantine cell of safety barriers and a red force field. A countdown shows how long is left; more Jail adds time.",
    category: PLAYER,
    fields: [secondsField(20, undefined, 5), attributionField],
    enabled: true,
    verify: stateDiff(
      'after.jail.active === true && after.jail.jailed > before.jail.jailed || (after.effects.accepted["player/jail"] || 0) > (before.effects.accepted["player/jail"] || 0)',
      800,
    ),
    design: design(
      "chaos",
      "high",
      "A ring of safety barriers and a red striped force field go up round the astronaut; a MOON JAIL countdown shows the sentence.",
      true,
    ),
  },
  {
    code: "player/release",
    name: "Release From Jail",
    description: "Drops the quarantine field and frees the streamer from jail straight away.",
    category: PLAYER,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.jail.released > before.jail.released", "player/release"), 800),
    design: design("help", "low", "The force field fades and the barriers vanish: the streamer walks free."),
  },
  {
    code: "player/fast",
    name: "Fast Speed",
    description: "The streamer runs about four times faster. A Slow Speed sent meanwhile waits its turn.",
    category: PLAYER,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("player/fast"),
    design: design("help", "low", "The astronaut zooms across the dunes."),
  },
  {
    code: "player/slow",
    name: "Slow Speed",
    description: "The streamer crawls at a fifth of normal speed. A Fast Speed sent meanwhile waits its turn.",
    category: PLAYER,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("player/slow"),
    design: design("hinder", "medium", "The astronaut wades through the dust in slow motion."),
  },
  {
    code: "player/freeze",
    name: "Freeze",
    description:
      "The streamer cannot walk or jump but can still look around. Frost creeps in at the edges of the screen.",
    category: PLAYER,
    fields: [secondsField(10), attributionField],
    enabled: true,
    verify: timedAccepted("player/freeze"),
    design: design("hinder", "medium", "The astronaut is frozen in place while frost frames the screen.", true),
  },
  {
    code: "player/low-gravity",
    name: "Low Gravity",
    description:
      "Gravity drops to a third of the moon's: every jump floats over three times higher. High Gravity waits its turn.",
    category: PLAYER,
    fields: [secondsField(30), attributionField],
    enabled: true,
    verify: timedAccepted("player/low-gravity"),
    design: design("chaos", "low", "Every hop becomes a slow eight-metre moonwalk into the stars."),
  },
  {
    code: "player/high-gravity",
    name: "High Gravity",
    description: "Gravity triples: jumps barely leave the ground. Low Gravity waits its turn.",
    category: PLAYER,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("player/high-gravity"),
    design: design("hinder", "low", "The astronaut is pinned to the dust; jumps are tiny hops."),
  },
  {
    code: "tool/big-brush",
    name: "Big Brush",
    description:
      "The streamer's cleaning tool grows huge and sweeps a strip four times wider. Tiny Brush sent meanwhile waits its turn.",
    category: TOOLS,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("tool/big-brush"),
    design: design("help", "low", "The toothbrush balloons to giant size and clears a wide stripe of dust."),
  },
  {
    code: "tool/tiny-brush",
    name: "Tiny Brush",
    description:
      "The streamer's cleaning tool shrinks to a pinprick and barely cleans. Big Brush sent meanwhile waits its turn.",
    category: TOOLS,
    fields: [secondsField(20), attributionField],
    enabled: true,
    verify: timedAccepted("tool/tiny-brush"),
    design: design("hinder", "medium", "The toothbrush shrinks to a speck and the dust barely moves."),
  },
  {
    code: "world/night",
    name: "Night",
    description:
      "The sun sets over the moon and it turns pitch black until the effect ends, then day comes back. The mod keeps the moon in daylight the rest of the time.",
    category: WORLD,
    fields: [secondsField(45, undefined, 10), attributionField],
    enabled: true,
    verify: stateDiff(
      orMissed(
        '(after.effects.accepted["world/night"] || 0) > (before.effects.accepted["world/night"] || 0)',
        "world/night",
      ),
      600,
    ),
    design: design(
      "hinder",
      "medium",
      "The sun sweeps below the horizon, the stars come out and the streamer sweeps by helmet lamp.",
    ),
  },
  {
    code: "player/depot",
    name: "Back To Depot",
    description: "Sends the streamer back to the nearest depot station, far from wherever they were sweeping.",
    category: PLAYER,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.depot.moved > before.depot.moved", "player/depot"), 1200),
    design: design(
      "hinder",
      "high",
      "The streamer is whisked back to the depot doors, hundreds of metres from their work.",
      true,
    ),
  },
  {
    code: "screen/upside-down",
    name: "Upside Down",
    description:
      "The streamer's view slowly rolls over and hangs upside down, then rolls back. Other screen effects wait their turn.",
    category: SCREEN,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("screen/upside-down"),
    design: design("chaos", "medium", "The whole moon turns over: sky below, dust above.", true),
  },
  {
    code: "screen/spin",
    name: "Spin Screen",
    description:
      "The streamer's view rolls round and round, then settles level again. Other screen effects wait their turn.",
    category: SCREEN,
    fields: [secondsField(12), attributionField],
    enabled: true,
    verify: timedAccepted("screen/spin"),
    design: design("chaos", "high", "The picture slowly cartwheels round.", true),
  },
  {
    code: "screen/drunk",
    name: "Drunk Screen",
    description:
      "The streamer's view sways slowly from side to side like a seasick astronaut. Other screen effects wait their turn.",
    category: SCREEN,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("screen/drunk"),
    design: design("chaos", "medium", "The view rocks gently left and right.", false),
  },
  {
    code: "screen/zoom-in",
    name: "Zoom In",
    description:
      "The streamer's view zooms right in, like looking through binoculars. Zoom Out sent meanwhile waits its turn.",
    category: SCREEN,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("screen/zoom-in"),
    design: design("hinder", "low", "Everything is suddenly close up and hard to steer.", false),
  },
  {
    code: "screen/zoom-out",
    name: "Zoom Out",
    description: "The streamer's view goes extra wide, like a fisheye lens. Zoom In sent meanwhile waits its turn.",
    category: SCREEN,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: timedAccepted("screen/zoom-out"),
    design: design("cosmetic", "low", "A wide fisheye view of the moon.", false),
  },
  {
    code: "crew/crewmate",
    name: "Crewmate",
    description:
      "An astronaut with the gifter's name over them joins the streamer's shift, heads off to the nearest dust and sweeps it for the duration, selling what they sweep.",
    category: WORLD,
    fields: [secondsField(30), attributionField],
    enabled: true,
    verify: stateDiff("after.crew.spawned > before.crew.spawned", 800),
    design: design(
      "help",
      "medium",
      "An astronaut wearing the viewer's name walks in and sweeps beside the streamer, money popping up as they go.",
    ),
  },
  {
    code: "world/flag",
    name: "Plant Flag",
    description:
      "Plants a lunar flag with the gifter's name beside the streamer, with confetti. Pick a two-letter country code or get a random country.",
    category: WORLD,
    fields: [
      {
        name: "country",
        label: "Country code",
        type: "string",
        defaultValue: "random",
        exampleValue: "gb",
      },
      secondsField(180, 3600, 10),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff("after.crew.planted > before.crew.planted", 800),
    design: design(
      "social",
      "low",
      "A lunar flag with the viewer's name pops up next to the streamer in a burst of confetti.",
    ),
  },
  {
    code: "vehicle/ride",
    name: "Free Ride",
    description:
      "One of the game's vehicles parks beside the streamer and puts them in the driving seat for the duration; sweepers start cleaning and their dust is sold.",
    category: VEHICLE,
    fields: [
      secondsField(45),
      {
        name: "vehicle",
        label: "Vehicle",
        type: "select",
        defaultValue: "random",
        exampleValue: "lunar-sweeper",
        options: [
          { label: "Random", value: "random" },
          { label: "Push Sweeper", value: "push-sweeper" },
          { label: "Ride-On Sweeper", value: "ride-on-sweeper" },
          { label: "Crew Van", value: "crew-van" },
          { label: "Lunar Sweeper", value: "lunar-sweeper" },
          { label: "Mega Vacuum Rover", value: "mega-vacuum-rover" },
        ],
      },
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(
      orMissed(
        '(after.effects.accepted["vehicle/ride"] || 0) > (before.effects.accepted["vehicle/ride"] || 0)',
        "vehicle/ride",
      ),
      800,
    ),
    design: design(
      "help",
      "medium",
      "A real moon vehicle rolls up and the streamer is suddenly driving it, brushes down.",
    ),
  },
  {
    code: "vehicle/flip",
    name: "Flip Vehicle",
    description:
      "Whatever the streamer is driving gets shoved up and rolls over in moon gravity. On foot, they get knocked flying instead.",
    category: VEHICLE,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(
      orMissed(
        "after.vehicle.flips > before.vehicle.flips || after.knock.landed > before.knock.landed || after.knock.pending > before.knock.pending",
        "vehicle/flip",
      ),
      800,
    ),
    design: design("chaos", "medium", "The streamer's vehicle tumbles slowly onto its roof in moon gravity."),
  },
  {
    code: "game/reset_timer",
    name: "Reset Game Timer",
    description:
      "Starts a large countdown to a fresh game. Gifts while it runs add no time. Reset Game Save cancels it.",
    category: GAME,
    fields: [secondsField(60, 3600, 1)],
    enabled: true,
    verify: stateDiff(
      "after.reset.countdown.active === true && after.reset.countdown.seconds > 0 && (after.reset.countdowns > before.reset.countdowns || after.reset.repeats > before.reset.repeats)",
      400,
    ),
    design: design("hinder", "high", "A huge station dial counts down to wiping the moon clean of progress.", true),
  },
  {
    code: "game/reset_save",
    name: "Reset Game Save",
    description: "Cancels an active reset countdown and displays Game Saved. Your current progress continues.",
    category: GAME,
    fields: [],
    enabled: true,
    verify: stateDiff(
      "after.reset.saves > before.reset.saves && after.reset.countdown.active === false && (!before.reset.countdown.active || after.reset.countdown.saved === true)",
      400,
    ),
    design: design("help", "high", "GAME SAVED fills the middle of the screen and the reset countdown is called off."),
  },
  {
    code: "game/reset",
    name: "Reset Game",
    description: "Immediately replaces the current save with a fresh game, losing all progress in that slot.",
    category: GAME,
    fields: [],
    enabled: true,
    // Never fired by verify-game: it deletes the active save slot. Fire it by hand on a scratch slot.
    verify: {
      kind: "none",
      reason: "destructive: deletes the active save slot and starts a fresh moon; test by hand on a scratch slot",
    },
    design: design(
      "hinder",
      "high",
      "MOON RESET: the streamer is sent back to their very first shift on a fresh moon.",
      true,
    ),
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "moon-sweepers",
  gameId: "game-moon-sweepers",
  name: "Moon Sweepers",
  engine: "unity",
  steamAppId: "5335510",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6148,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Player.cs",
        prefix: "player/",
        pattern: 'Register\\("player/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Jail.cs",
        prefix: "player/",
        pattern: 'Register\\("player/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/World.cs",
        prefix: "world/",
        pattern: 'Register\\("world/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Dirt.cs",
        prefix: "world/",
        pattern: 'Register\\("world/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Cleaners.cs",
        prefix: "cleaner/",
        pattern: 'Register\\("cleaner/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Brush.cs",
        prefix: "tool/",
        pattern: 'Register\\("tool/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Crew.cs",
        prefix: "crew/",
        pattern: 'Register\\("crew/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Crew.cs",
        prefix: "world/",
        pattern: 'Register\\("world/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Vehicles.cs",
        prefix: "vehicle/",
        pattern: 'Register\\("vehicle/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Screen.cs",
        prefix: "screen/",
        pattern: 'Register\\("screen/([a-z-]+)"',
      },
      {
        path: "games/unity/Moon Sweepers/src/EmbeddedServer.Mod/Reset.cs",
        prefix: "game/",
        pattern: 'Register\\("game/([a-z_]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5335510",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
