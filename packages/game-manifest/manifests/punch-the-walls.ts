import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Punch The Walls (BoomGames; Unity 6000.3.10 Mono / BepInEx 5). Punch out of a prison through 59 m of voxel walls,
// vacuum the cubes, shred them for cash, buy upgrades, find the notes and escape. Single-player, no health and no death.
// Steam 5455340, built against 1.0.2 (build 26568850); the developer patches every couple of days, so the mod checks
// every by-name member at load and turns a renamed one into a credited miss (README "Game updates").
// Design brief: games/unity/Punch The Walls/docs/event-design.md. Staging publishes from mod.staging-autopublish.lock.
//
// The block family works on the game's own voxels: Add Blocks and Undo Digging only refill space the player dug, with the
// rock that was there; Remove Blocks drills with the game's own blast and drops normal, sellable cubes.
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
// Every timed command defaults to 15 s. A repeat gift extends the running one and never stacks strength.
const seconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "15",
  exampleValue: "15",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
// 0.125 m cells: 1,500 is about 1.5 m of a one-person tunnel.
const blocks: Field = {
  name: "blocks",
  label: "Blocks",
  type: "number",
  defaultValue: "1500",
  exampleValue: "800",
  minimum: 50,
  maximum: 30000,
  step: 50,
};
// Remove Blocks counts cells too (user call at the showcase): 50 is a fist-sized bite, 5,000 bores about 2 m.
const removeBlocks: Field = {
  name: "blocks",
  label: "Blocks",
  type: "number",
  defaultValue: "50",
  exampleValue: "200",
  minimum: 1,
  maximum: 5000,
  step: 1,
};
const rewind: Field = {
  name: "seconds",
  label: "Rewind",
  type: "number",
  defaultValue: "10",
  exampleValue: "10",
  minimum: 5,
  maximum: 600,
  step: 5,
  ui: { control: "input", suffix: "seconds" },
};
const money: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "2500",
  exampleValue: "1000",
  minimum: 1,
  step: 1,
};
const count: Field = {
  name: "count",
  label: "Count",
  type: "number",
  defaultValue: "1",
  exampleValue: "1",
  minimum: 1,
  maximum: 20,
  step: 1,
};
// Jail time has no upper limit (user call): each gift adds, the mod clamps one gift only at int.MaxValue seconds.
const jailSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "12",
  exampleValue: "12",
  minimum: 1,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const resetSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 5,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
// Earthquake strength (bench feedback: the first version was far too weak). High is the default.
const strength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "high",
  exampleValue: "medium",
  options: [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Extreme", value: "extreme" },
  ],
  ui: { control: "segmented" },
};
const quakeSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "6",
  exampleValue: "4",
  minimum: 2,
  maximum: 60,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
const ok = (code: string) => `(after.commands.ok["${code}"] ?? 0) > (before.commands.ok["${code}"] ?? 0)`;
const missed = (code: string) => `(after.commands.misses["${code}"] ?? 0) > (before.commands.misses["${code}"] ?? 0)`;
// Started, queued behind its lane, or extending the running one.
const timed = (code: string, effect: string) =>
  `(after.effects.accepted["${code}"] ?? 0) > (before.effects.accepted["${code}"] ?? 0) && (${effect} || after.effects.pending > 0)`;
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MOD = "games/unity/Punch The Walls/src/EmbeddedServer.Mod";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "punch-the-walls",
  gameId: "game-punch-the-walls",
  name: "Punch The Walls",
  engine: "unity",
  steamAppId: "5455340",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6164,
    pathPrefix: "/api",
    hmacRequired: true,
    // One file per event family. A new family adds its file here.
    handlerSources: [
      { path: `${MOD}/Blocks.cs`, prefix: "blocks/", pattern: 'Register\\("blocks/([a-z-]+)"' },
      { path: `${MOD}/Blasts.cs`, prefix: "blast/", pattern: 'Register\\("blast/([a-z0-9-]+)"' },
      { path: `${MOD}/Money.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Money.cs`, prefix: "item/", pattern: 'Register\\("item/([a-z0-9-]+)"' },
      { path: `${MOD}/Money.cs`, prefix: "upgrade/", pattern: 'Register\\("upgrade/([a-z-]+)"' },
      { path: `${MOD}/Fists.cs`, prefix: "fists/", pattern: 'Register\\("fists/([a-z-]+)"' },
      { path: `${MOD}/Treasure.cs`, prefix: "treasure/", pattern: 'Register\\("treasure/([a-z-]+)"' },
      { path: `${MOD}/Player.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Screen.cs`, prefix: "screen/", pattern: 'Register\\("screen/([a-z-]+)"' },
      { path: `${MOD}/Screen.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z-]+)"' },
      { path: `${MOD}/Jail.cs`, prefix: "jail/", pattern: 'Register\\("jail/([a-z-]+)"' },
      { path: `${MOD}/Reset.cs`, prefix: "game/", pattern: 'Register\\("game/([a-z-]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5455340",
    ipcChannels: [],
  },
  commands: [
    // ── Blocks ──────────────────────────────────────────────────────────
    command(
      "blocks/add",
      "Add Blocks",
      "Fills the space around the streamer with rock, leaving only room to stand, then keeps filling the tunnels they dug until the gift's blocks run out.",
      "Blocks",
      [blocks],
      // A miss when nothing dug is in reach (a fresh prison).
      state(`${missed("blocks/add")} || (after.blocks.placed > before.blocks.placed && !after.player.inRock)`, 3500),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Rock slams shut around the streamer and they have to punch their way back out.",
        streamerSensitive: false,
      },
    ),
    command(
      "blocks/remove",
      "Remove Blocks",
      "Breaks the chosen number of blocks out of the wall in front of the streamer, boring into it. Each block drops as a cube they can vacuum and sell.",
      "Blocks",
      [removeBlocks],
      state(`${missed("blocks/remove")} || after.blocks.removed > before.blocks.removed`, 2500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The wall ahead explodes open into a fresh tunnel.",
        streamerSensitive: false,
      },
    ),
    command(
      "blocks/undo",
      "Undo Digging",
      "Rewinds the streamer's recent digging: every block they broke in that time comes back, and they are walked back to where they stood.",
      "Blocks",
      [rewind],
      state(`${missed("blocks/undo")} || (after.blocks.placed > before.blocks.placed && !after.player.inRock)`, 4500),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer's tunnel fills back in as they slide back to where they were.",
        streamerSensitive: false,
      },
    ),
    // ── Blasts ──────────────────────────────────────────────────────────
    command(
      "blast/dynamite",
      "Gifted Blast",
      "A free dynamite blast on the wall the streamer is facing.",
      "Blasts",
      [],
      state(`${missed("blast/dynamite")} || after.economy.cubesBroken > before.economy.cubesBroken`, 800),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Dynamite blows a crater in the wall right in front of the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "blast/c4",
      "Mega Blast",
      "A free C4 blast on the wall the streamer is facing, much bigger than dynamite.",
      "Blasts",
      [],
      state(`${missed("blast/c4")} || after.economy.cubesBroken > before.economy.cubesBroken`, 800),
      {
        intent: "help",
        intensity: "high",
        viewerFacing: "A huge C4 explosion rips a chunk out of the wall.",
        streamerSensitive: false,
      },
    ),
    command(
      "blast/lit",
      "Lit Dynamite",
      "A lit stick of dynamite appears on the wall in front of the streamer, labelled with the gifter's name, and goes off after 3 seconds.",
      "Blasts",
      [],
      state(`${missed("blast/lit")} || ${ok("blast/lit")}`, 500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A fizzing stick of dynamite with a viewer's name on it sticks to the wall, then boom.",
        streamerSensitive: false,
      },
    ),
    // ── Money and supplies ──────────────────────────────────────────────
    command(
      "money/add",
      "Add Money",
      "Gives the streamer cash.",
      "Money",
      [money],
      state("after.economy.money > before.economy.money"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer's cash counter jumps up.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/remove",
      "Remove Money",
      "Takes cash from the streamer. It never goes below zero.",
      "Money",
      [money],
      state(`${missed("money/remove")} || after.economy.money < before.economy.money`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's cash counter drops.",
        streamerSensitive: false,
      },
    ),
    command(
      "item/dynamite",
      "Give Dynamite",
      "Puts dynamite in the streamer's toolbar.",
      "Supplies",
      [count],
      state("after.player.items.dynamite > before.player.items.dynamite"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Dynamite appears in the streamer's toolbar.",
        streamerSensitive: false,
      },
    ),
    command(
      "item/c4",
      "Give C4",
      "Puts C4 in the streamer's toolbar.",
      "Supplies",
      [count],
      state("after.player.items.c4 > before.player.items.c4"),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "C4 appears in the streamer's toolbar.",
        streamerSensitive: false,
      },
    ),
    command(
      "item/drink",
      "Give Energy Drink",
      "Puts an energy drink in the streamer's toolbar. Drinking it starts Rage.",
      "Supplies",
      [count],
      state("after.player.items.drink > before.player.items.drink"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "An energy drink appears in the streamer's toolbar.",
        streamerSensitive: false,
      },
    ),
    command(
      "item/take",
      "Take Item",
      "Takes one dynamite, C4 or energy drink from the streamer.",
      "Supplies",
      [],
      state(
        `${missed("item/take")} || (after.player.items.dynamite + after.player.items.c4 + after.player.items.drink) < (before.player.items.dynamite + before.player.items.c4 + before.player.items.drink)`,
      ),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "One of the streamer's explosives vanishes from the toolbar.",
        streamerSensitive: false,
      },
    ),
    command(
      "upgrade/free",
      "Free Upgrade",
      "Gives the streamer the next level of a random upgrade for free.",
      "Supplies",
      [],
      state(`${missed("upgrade/free")} || ${ok("upgrade/free")}`),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "One of the streamer's upgrades levels up for free.",
        streamerSensitive: false,
      },
    ),
    // ── Fists ───────────────────────────────────────────────────────────
    command(
      "fists/super",
      "Super Punch",
      "Punches hit 4 times harder for the chosen time, enough to crack rock the streamer couldn't before. Repeat gifts add time.",
      "Fists",
      [seconds],
      state(timed("fists/super", "after.fists.damageMult === 4")),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Every punch smashes huge chunks out of the wall.",
        streamerSensitive: false,
      },
    ),
    command(
      "fists/weak",
      "Weak Fists",
      "Punches do a quarter of their damage for the chosen time. Repeat gifts add time.",
      "Fists",
      [seconds],
      state(timed("fists/weak", "after.fists.damageMult === 0.25")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's punches barely scratch the wall.",
        streamerSensitive: false,
      },
    ),
    command(
      "fists/fast",
      "Fast Fists",
      "The streamer punches twice as fast for the chosen time. Repeat gifts add time.",
      "Fists",
      [seconds],
      state(timed("fists/fast", "after.fists.intervalMult === 0.5")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer's fists turn into a blur.",
        streamerSensitive: false,
      },
    ),
    command(
      "fists/slow",
      "Slow Fists",
      "Each punch takes more than twice as long for the chosen time. Repeat gifts add time.",
      "Fists",
      [seconds],
      state(timed("fists/slow", "after.fists.intervalMult === 2.2")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer punches in slow motion.",
        streamerSensitive: false,
      },
    ),
    command(
      "fists/reach",
      "Long Reach",
      "The streamer's punches reach twice as far for the chosen time. Repeat gifts add time.",
      "Fists",
      [seconds],
      state(timed("fists/reach", "after.fists.reachMult === 2")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer can punch walls from twice as far away.",
        streamerSensitive: false,
      },
    ),
    command(
      "fists/rage",
      "Rage Mode",
      "Starts the game's Rage with extra power for the chosen time: double punch speed, double damage and the red rage screen. Weak or slow fists are suspended while it lasts.",
      "Fists",
      [seconds],
      state(`${missed("fists/rage")} || after.player.rage`),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The screen goes red and the streamer punches in a fury.",
        streamerSensitive: false,
      },
    ),
    command(
      "fists/calm",
      "Calm Down",
      "Cancels the streamer's Rage.",
      "Fists",
      [],
      state(`${missed("fists/calm")} || (before.player.rage && !after.player.rage)`),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer's rage fizzles out.",
        streamerSensitive: false,
      },
    ),
    // ── Treasure ────────────────────────────────────────────────────────
    command(
      "treasure/spawn",
      "Spawn Treasure",
      "Drops a treasure (gold, a watch, a crown and so on) in front of the streamer, labelled with the gifter's name. It sells at the shredder like any other.",
      "Treasure",
      [],
      state(`${missed("treasure/spawn")} || ${ok("treasure/spawn")}`),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A shiny treasure with a viewer's name on it falls at the streamer's feet.",
        streamerSensitive: false,
      },
    ),
    command(
      "treasure/reveal",
      "Reveal Treasure",
      "The nearest treasure buried in the walls glows through the rock for the chosen time.",
      "Treasure",
      [seconds],
      state(`${missed("treasure/reveal")} || ${ok("treasure/reveal")}`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A buried treasure lights up inside the wall.",
        streamerSensitive: false,
      },
    ),
    // ── Player ──────────────────────────────────────────────────────────
    command(
      "player/fast",
      "Speed Boost",
      "The streamer walks 1.7 times faster for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/fast", "after.player.walkSpeed > before.player.walkSpeed")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer zooms through the tunnels.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/slow",
      "Slow Walk",
      "The streamer walks at under half speed for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/slow", "after.player.walkSpeed < before.player.walkSpeed")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer trudges along at a crawl.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/moon-jump",
      "Moon Jump",
      "The streamer jumps much higher with floaty gravity for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/moon-jump", "after.player.jumpHeight > before.player.jumpHeight")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer floats around like they're on the moon.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/heavy",
      "Heavy Gravity",
      "The streamer can barely jump for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/heavy", "after.player.jumpHeight < before.player.jumpHeight")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer's jumps barely leave the ground.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/spin",
      "Spin Around",
      "Turns the streamer to face the other way.",
      "Player",
      [],
      state(`${ok("player/spin")} && after.player.yaw !== before.player.yaw`),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer suddenly faces the wrong way.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/home",
      "Send Home",
      "Teleports the streamer back to the cell they started in.",
      "Player",
      [],
      state(`${missed("player/home")} || ${ok("player/home")}`, 800),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer is zapped back to the start and has to walk all the way back.",
        streamerSensitive: false,
      },
    ),
    // ── Screen and world ────────────────────────────────────────────────
    command(
      "screen/blackout",
      "Blackout",
      "The screen goes almost black for the chosen time. Repeat gifts add time.",
      "Screen",
      [seconds],
      state(timed("screen/blackout", "after.screen.blackout > 0"), 700),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The lights go out and the streamer punches blind.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/earthquake",
      "Earthquake",
      "The prison shakes hard and rubble breaks off the walls and ceiling around the streamer. Pick how strong: low, medium, high or extreme.",
      "World",
      [strength, quakeSeconds],
      state(timed("world/earthquake", "after.screen.quake")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole prison lurches, rubble rains down and the cubes on the floor bounce.",
        streamerSensitive: false,
      },
    ),
    // ── Jail ────────────────────────────────────────────────────────────
    command(
      "jail/put",
      "Jail",
      "Locks the streamer in a cell where they stand: they can't walk out or break anything until the time runs out. More jail gifts add time, with no limit.",
      "Jail",
      [jailSeconds],
      state(timed("jail/put", "after.jail.active && after.jail.cell")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Bars slam down around the streamer and a jail countdown appears.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/release",
      "Release from Jail",
      "Frees the streamer from jail straight away.",
      "Jail",
      [],
      state(`${missed("jail/release")} || (before.jail.active && !after.jail.active)`),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The jail bars vanish and the streamer is free.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/reduce",
      "Reduce Jail Time",
      "Takes time off the streamer's jail sentence. If it runs out, they're free.",
      "Jail",
      [jailSeconds],
      state(`${missed("jail/reduce")} || after.jail.remaining < before.jail.remaining`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The jail countdown drops.",
        streamerSensitive: false,
      },
    ),
    // ── Reset ───────────────────────────────────────────────────────────
    command(
      "game/reset",
      "Reset Game",
      "Starts a brand new prison in the streamer's save slot. Their money, upgrades and progress are gone.",
      "Reset",
      [],
      // Reloads the scene into a new prison, which would break every state-diff after it.
      { kind: "none", reason: "Reloads the scene into a brand new prison; checked by hand on the bench." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer is thrown back to a fresh prison with nothing.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Freezes the game with a huge SAVE ME? countdown. If nobody saves the streamer before it hits zero, the game resets to a new prison. More gifts add time.",
      "Reset",
      [resetSeconds],
      state("after.reset.active && after.reset.frozen && after.reset.timers > before.reset.timers", 800),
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
      "Calls off a reset countdown and saves the game, so the streamer can play on. With no countdown running it just saves.",
      "Reset",
      [],
      state("after.reset.saves > before.reset.saves && !after.reset.active && !after.reset.frozen", 800),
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
