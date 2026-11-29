import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Playrooms (Steam 5037510, Two Pixels UG, Unity 6000.6.3 IL2CPP HDRP / BepInEx 6 be.788 with the patched loader from
// games/unity/Moon Sweepers/loader). Single-player: collect balls, fill pits, get home before the lights go out.
// Design brief: games/unity/Playrooms/docs/event-design.md.
//
// Mode rules: Hardcore deletes the save when the player is caught, so events that can lead to a catch are credited misses
// there. Cozy is the streamer opting out of horror, so scares are misses there. Balls are moved, never minted.

const BALLS = "Balls";
const PITS = "Pits";
const ROOMS = "Rooms";
const MONEY = "Money";
const SHIFT = "Shift";
const HORROR = "Horror";
const LIGHTS = "Lights";
const PLAYER = "Player";
const WORLD = "World";
const JAIL = "Jail";
const RESET = "Reset";
const SCREEN = "Screen";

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

// Drop/remove across every room in the area instead of the streamer's own section. Default false keeps the gift local.
const wideAreaField: Field = {
  name: "wideArea",
  label: "Wide Area",
  type: "boolean",
  defaultValue: "false",
  exampleValue: "true",
};

function numberField(
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number | undefined,
  suffix: string,
): Field {
  return {
    name,
    label,
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(maximum === undefined ? defaultValue * 2 : Math.min(maximum, defaultValue * 2)),
    minimum,
    ...(maximum === undefined ? {} : { maximum }),
    step: 1,
    ui: { control: "input", suffix },
  };
}

// No upper limit: the streamer sets any duration they like.
function secondsField(defaultValue: number, minimum = 1): Field {
  return numberField("seconds", "Duration", defaultValue, minimum, undefined, "seconds");
}

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
}

/** A timed effect took the gift (started, queued behind another on its lane, or extended). */
function timedAccepted(code: string): string {
  return `(after.effects.accepted["${code}"] || 0) > (before.effects.accepted["${code}"] || 0)`;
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

const commands: Command[] = [
  {
    code: "balls/rain",
    name: "Ball Rain",
    description:
      "Balls rain down around the streamer and add to the room. Big amounts also pile up around them. They can all be collected.",
    category: BALLS,
    fields: [numberField("count", "Balls", 40, 5, undefined, "balls"), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.balls.rainedCount > before.balls.rainedCount", "balls/rain")),
    design: design("chaos", "medium", "Balls pour out of the ceiling around the streamer and the room counter climbs."),
  },
  {
    code: "balls/explode",
    name: "Scatter Balls",
    description: "Every loose ball around the streamer blasts outward, undoing their tidying.",
    category: BALLS,
    fields: [
      numberField("radius", "Radius", 8, 2, undefined, "metres"),
      numberField("force", "Force", 9, 1, undefined, "force"),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.balls.blastedCount > before.balls.blastedCount", "balls/explode")),
    design: design("hinder", "medium", "The ball pile around the streamer erupts in every direction."),
  },
  {
    code: "balls/pickpocket",
    name: "Drop Balls",
    description: "A share of the balls the streamer is carrying spills back onto the floor, ready to collect again.",
    category: BALLS,
    fields: [numberField("percent", "Share of carried balls", 50, 1, 100, "%"), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.balls.carried < before.balls.carried", "balls/pickpocket")),
    design: design("hinder", "medium", "The carried-ball counter drops and balls scatter around the streamer's feet."),
  },
  {
    code: "balls/empty_vacuum",
    name: "Empty Vacuum",
    description: "Every ball in the streamer's hand vacuum spills back onto the floor, ready to collect again.",
    category: BALLS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.balls.tank < before.balls.tank", "balls/empty_vacuum")),
    design: design("hinder", "medium", "The vacuum's tank empties and its balls scatter around the streamer's feet."),
  },
  {
    code: "balls/magnet",
    name: "Grab Balls",
    description: "Nearby balls fly into the streamer's pockets, up to their carrying limit.",
    category: BALLS,
    fields: [
      numberField("radius", "Radius", 6, 1, undefined, "metres"),
      numberField("max", "Most balls", 25, 1, undefined, "balls"),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.balls.carried > before.balls.carried", "balls/magnet")),
    design: design("help", "low", "Balls around the streamer jump into their pockets and the counter climbs."),
  },
  // Pits and rooms. Every ball these deposit, or put back into play to be deposited again, also advances the game's
  // community_balls_credited figure, so gifted balls never reach the community event's world total.
  {
    code: "pit/top_up",
    name: "Fill Pit",
    description: "A small batch of balls drops into the pit nearest the streamer that has space.",
    category: PITS,
    fields: [numberField("count", "Balls", 25, 1, undefined, "balls"), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.pits.toppedUp > before.pits.toppedUp", "pit/top_up")),
    design: design("help", "medium", "Balls rain into a ball pit and its counter jumps."),
  },
  {
    code: "pit/leak",
    name: "Empty Pit",
    description:
      "The unfinished pit nearest the streamer loses some balls. They land beside it, or around the streamer when it's far away, ready to collect again.",
    category: PITS,
    fields: [numberField("count", "Balls", 25, 1, undefined, "balls"), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.pits.leaked > before.pits.leaked", "pit/leak")),
    design: design("hinder", "high", "Balls spill over the rim of a ball pit and its counter drops."),
  },
  {
    code: "room/clean_up",
    name: "Auto Collect",
    description: "Loose balls in sight of the streamer fly into a pit with space. Misses outside a room.",
    category: ROOMS,
    fields: [numberField("count", "Balls", 150, 10, undefined, "balls"), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.pits.cleaned > before.pits.cleaned", "room/clean_up"), 1500),
    design: design("help", "medium", "Balls lift off the floor and stream into the nearest pit."),
  },
  {
    code: "room/sweep",
    name: "Remove Balls",
    description:
      "Loose balls vanish, count as collected and pay the streamer what they're worth: those in sight first, then others in the room or in rooms already reached. Misses outside a room.",
    category: ROOMS,
    fields: [numberField("count", "Balls", 150, 10, undefined, "balls"), wideAreaField, attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.pits.swept > before.pits.swept", "room/sweep"), 1500),
    design: design(
      "help",
      "medium",
      "Balls around the streamer disappear, the room's progress climbs and the cash goes up.",
    ),
  },
  {
    code: "room/unclean",
    name: "Add Balls",
    description: "Balls drop into the room the streamer is in, ready to collect. Misses outside a room.",
    category: ROOMS,
    fields: [numberField("count", "Balls", 60, 5, undefined, "balls"), wideAreaField, attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.pits.uncleaned > before.pits.uncleaned", "room/unclean")),
    design: design("hinder", "medium", "A pile of balls falls from the ceiling around the streamer."),
  },
  {
    code: "money/tip",
    name: "Give Money",
    description: "Pays the streamer a tip towards tools, upgrades and the next key.",
    category: MONEY,
    fields: [numberField("amount", "Amount", 100, 1, undefined, "balls"), attributionField],
    enabled: true,
    verify: stateDiff("after.economy.balance > before.economy.balance"),
    design: design("help", "low", "A tip card names the gifter and the streamer's balance goes up."),
  },
  {
    code: "money/fine",
    name: "Remove Money",
    description: "Fines the streamer. Takes what they have and never goes below zero.",
    category: MONEY,
    fields: [numberField("amount", "Amount", 100, 1, undefined, "balls"), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.economy.balance < before.economy.balance", "money/fine")),
    design: design("hinder", "low", "A fine card names the gifter and the streamer's balance goes down."),
  },
  {
    code: "shift/overtime",
    name: "Stop Clock",
    description: "Stops the day clock for a while. Only works in daylight.",
    category: SHIFT,
    fields: [secondsField(20, 5), attributionField],
    enabled: true,
    verify: stateDiff(orMissed(timedAccepted("shift/overtime"), "shift/overtime"), 600),
    design: design("help", "low", "The shift timer freezes and an Overtime bar counts down instead."),
  },
  {
    code: "horror/scare",
    name: "Ghost",
    description:
      "One of the game's own apparitions appears near the streamer. It can't catch them. Misses on Cozy, where the streamer chose no horror.",
    category: HORROR,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.horror.scareCount > before.horror.scareCount", "horror/scare")),
    design: design("chaos", "medium", "A figure appears somewhere near the streamer, watching them work."),
  },
  {
    code: "horror/jumpscare",
    name: "Jumpscare",
    description:
      "The Creature's full-screen jumpscare, with no death. Misses on Cozy, and while the last one is still cooling down.",
    category: HORROR,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.horror.jumpscareCount > before.horror.jumpscareCount", "horror/jumpscare")),
    design: design("chaos", "high", "The Creature lunges at the camera with a scream, then the shift carries on."),
  },
  {
    code: "creature/banish",
    name: "Banish Monster",
    description: "Sends the Creature away for the rest of the night. Misses if it isn't out.",
    category: HORROR,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.horror.banishCount > before.horror.banishCount", "creature/banish")),
    design: design("help", "medium", "The Creature gives up the chase and retreats into the dark."),
  },
  {
    code: "light/flicker",
    name: "Flashlight Flicker",
    description: "The streamer's flashlight stutters for a few seconds. Misses if the flashlight is off or not owned.",
    category: LIGHTS,
    fields: [secondsField(3, 1), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.lights.flickerCount > before.lights.flickerCount", "light/flicker")),
    design: design("hinder", "low", "The flashlight beam dips in and out while the streamer tries to see."),
  },
  {
    code: "light/blackout",
    name: "Blackout",
    description:
      "The lights in the streamer's room die for a while, then come back. Daylight only, and misses on Hardcore.",
    category: LIGHTS,
    fields: [secondsField(8, 3), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.lights.blackoutCount > before.lights.blackoutCount", "light/blackout")),
    design: design("hinder", "high", "Every light in the room cuts out and the streamer is left in the dark."),
  },
  {
    code: "player/fast",
    name: "Speed Up",
    description: "The streamer moves much faster for a while.",
    category: PLAYER,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: stateDiff(timedAccepted("player/fast"), 600),
    design: design("help", "low", "The streamer zooms through the rooms."),
  },
  {
    code: "player/slow",
    name: "Slow Down",
    description: "The streamer moves at half speed for a while.",
    category: PLAYER,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: stateDiff(timedAccepted("player/slow"), 600),
    design: design("hinder", "medium", "The streamer wades through treacle, usually at the worst moment."),
  },
  {
    code: "player/freeze",
    name: "Freeze",
    description: "The streamer can't move for a few seconds.",
    category: PLAYER,
    fields: [secondsField(3, 1), attributionField],
    enabled: true,
    verify: stateDiff(orMissed(timedAccepted("player/freeze"), "player/freeze"), 600),
    design: design("hinder", "medium", "The streamer stops dead, with a Freeze bar counting down."),
  },
  {
    code: "player/send_home",
    name: "Back to Break Room",
    description:
      "Teleports the streamer back to the break room, keeping the balls they carry. Misses if they're close.",
    category: PLAYER,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.player.sendHomeCount > before.player.sendHomeCount", "player/send_home"), 1800),
    design: design("hinder", "medium", "The streamer vanishes mid-task and reappears back at the start."),
  },
  {
    code: "door/slam",
    name: "Lock Door",
    description:
      "The nearest usable door slams and seals for a while. It never seals a door near dusk, or while the Creature is out.",
    category: WORLD,
    fields: [secondsField(10, 3), attributionField],
    enabled: true,
    verify: stateDiff(orMissed(timedAccepted("door/slam"), "door/slam"), 600),
    design: design("hinder", "medium", "A nearby door bangs shut and won't open for a few seconds."),
  },
  // Jail: an iron-bar cell around the streamer, its sentence shown bottom centre. Gifts stack time.
  {
    code: "jail/lock",
    name: "Jail",
    description:
      "Locks the streamer in an iron-bar cell where they stand. More gifts add more time. Misses after dark on Hardcore.",
    category: JAIL,
    fields: [secondsField(30), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.jail.jailFires > before.jail.jailFires", "jail/lock")),
    design: design("hinder", "medium", "Iron bars slam down around the streamer and a sentence starts counting down."),
  },
  {
    code: "jail/release",
    name: "Free from Jail",
    description: "Frees the streamer from jail straight away. Misses if they aren't in jail.",
    category: JAIL,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.jail.releases > before.jail.releases", "jail/release")),
    design: design("help", "low", "The cell vanishes and the streamer walks free."),
  },
  {
    code: "jail/reduce",
    name: "Less Jail Time",
    description:
      "Takes time off the streamer's jail sentence, freeing them if it runs out. Misses if they aren't in jail.",
    category: JAIL,
    fields: [secondsField(12), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.jail.reduces > before.jail.reduces", "jail/reduce")),
    design: design("help", "low", "The jail countdown drops by a chunk."),
  },
  {
    code: "camera/upside_down",
    name: "Flip Screen",
    description: "The streamer's view turns upside down for a while. Aiming and pickups still work.",
    category: SCREEN,
    fields: [secondsField(15), attributionField],
    enabled: true,
    verify: stateDiff(timedAccepted("camera/upside_down"), 600),
    design: design("chaos", "medium", "The whole screen rolls over and stays inverted."),
  },
  {
    code: "camera/shake",
    name: "Earthquake",
    description: "Heavy camera shake for a few seconds. Gentler if the streamer has reduced camera motion on.",
    category: SCREEN,
    fields: [secondsField(6), attributionField],
    enabled: true,
    verify: stateDiff(timedAccepted("camera/shake"), 600),
    design: design("chaos", "low", "The room rattles around the streamer as if the building is coming down."),
  },
  // Last on purpose: it ends the day, so a verify pass runs everything else in daylight first.
  {
    code: "shift/lights_out",
    name: "End Day",
    description:
      "Ends the day now, and the lights start dying row by row. Misses on Hardcore, because getting caught there deletes the save.",
    category: SHIFT,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.shift.dusksForced > before.shift.dusksForced", "shift/lights_out")),
    design: design("hinder", "high", "The lights start going out row by row and the streamer has to run for home."),
  },
  // Reset: the only commands that touch the save. Never fired by a verify pass, because a reset deletes it for good.
  {
    code: "game/reset",
    name: "Reset Game",
    description:
      "Deletes the streamer's current save and starts that slot again from a brand-new save, in the same mode. The old save is gone for good.",
    category: RESET,
    fields: [attributionField],
    enabled: true,
    verify: {
      kind: "none",
      reason:
        "Deletes the streamer's save: verified by hand on a scratch slot (dev/smoke.ps1 -Reset), never by a pass.",
    },
    design: design("hinder", "high", "The loading screen drops and the streamer is back at the desk on day one.", true),
  },
  {
    code: "game/reset_timer",
    name: "Reset Game Timer",
    description:
      "Freezes the game behind a large SAVE ME? countdown in the middle of the screen. More gifts add more time. At zero the game resets: the save is deleted and a new one starts.",
    category: RESET,
    fields: [secondsField(60), attributionField],
    enabled: true,
    verify: {
      kind: "none",
      reason:
        "Resets the game when it runs out: verified by hand on a scratch slot (dev/smoke.ps1 -Reset), never by a pass.",
    },
    design: design(
      "hinder",
      "high",
      "The game freezes behind a huge SAVE ME? countdown while chat decides whether to save the run.",
      true,
    ),
  },
  {
    code: "game/reset_save",
    name: "Reset Game Save",
    description:
      "Stops a running Reset Game Timer, shows GAME SAVED! and unfreezes the game, so the streamer carries on where they were. Misses if no countdown is running.",
    category: RESET,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.reset.saveMe.saves > before.reset.saveMe.saves", "game/reset_save")),
    design: design("help", "medium", "The countdown turns green, GAME SAVED! pops up and play resumes"),
  },
];

const handlerSource = (file: string, prefix: string) => ({
  path: `games/unity/Playrooms/src/EmbeddedServer.Mod/${file}`,
  prefix,
  pattern: `Register\\("${prefix}([a-z_]+)"`,
});

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "playrooms",
  gameId: "game-playrooms",
  name: "Playrooms",
  engine: "unity",
  steamAppId: "5037510",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6161,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      handlerSource("Balls.cs", "balls/"),
      handlerSource("Pits.cs", "pit/"),
      handlerSource("Pits.cs", "room/"),
      handlerSource("Economy.cs", "money/"),
      handlerSource("Shift.cs", "shift/"),
      handlerSource("Horror.cs", "horror/"),
      handlerSource("Horror.cs", "creature/"),
      handlerSource("Lights.cs", "light/"),
      handlerSource("PlayerFx.cs", "player/"),
      handlerSource("World.cs", "door/"),
      handlerSource("Jail.cs", "jail/"),
      handlerSource("ResetGame.cs", "game/"),
      handlerSource("ScreenFx.cs", "camera/"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5037510",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
