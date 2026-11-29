import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// GRASS.EXE (Unity 6000.0.48 Mono / BepInEx 5). Mow a 358 m hill of 1,048,576 grass blades for Bytes, pick up data cubes
// for the folders, quarantine the viruses that mess with your mowing. Single-player, no health and no death.
// Steam 5459380, built against build 26468973. Design brief: games/unity/GRASS.EXE/docs/event-design.md.
//
// The mod shows a Grass Left counter under the game's top HUD. Add Grass regrows mown blades nearest the streamer through
// the game's own regrow (they come back as its red regrown grass and pay nothing when mown again); Remove Grass mows the
// standing blades nearest the streamer and pays the Bytes the game would have. Popup Ads and Lag Attack are the game's
// own Popup.exe and Lag.exe effects.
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
  exampleValue: "10",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
});
// A blade is one 0.35 m cell: 2,000 is a patch about 18 m across, 0.19% of the field.
const blades: Field = {
  name: "blades",
  label: "Grass",
  type: "number",
  defaultValue: "2000",
  exampleValue: "500",
  minimum: 1,
  maximum: 20000,
  step: 100,
};
const amount: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "250",
  exampleValue: "100",
  minimum: 1,
  maximum: 1000000,
  step: 1,
};
// Walking speed as a percentage of normal (bench call: a variable for speed).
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
// Moon Jump height as a percentage of a normal jump (bench call: a variable). Floaty half gravity either way.
const jumpHeight: Field = {
  name: "height",
  label: "Jump height (%)",
  type: "number",
  defaultValue: "300",
  exampleValue: "300",
  minimum: 120,
  maximum: 1000,
  step: 10,
};
// Undo Mowing: how far back to rewind the streamer's own mowing.
const rewind: Field = {
  name: "seconds",
  label: "Rewind",
  type: "number",
  defaultValue: "10",
  exampleValue: "10",
  minimum: 3,
  maximum: 120,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const pattern: Field = {
  name: "pattern",
  label: "Pattern",
  type: "select",
  defaultValue: "rings",
  exampleValue: "spiral",
  options: [
    { label: "Rings", value: "rings" },
    { label: "Spiral", value: "spiral" },
    { label: "Smiley", value: "smiley" },
  ],
  ui: { control: "segmented" },
};
// Crop circle radius in metres; it is mown a few metres ahead of the streamer.
const size: Field = {
  name: "size",
  label: "Size",
  type: "number",
  defaultValue: "14",
  exampleValue: "14",
  minimum: 6,
  maximum: 40,
  step: 1,
  ui: { control: "input", suffix: "m" },
};
// Jail time has no upper limit: each gift adds.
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
// The SAVE ME? countdown; more gifts add time.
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
const spinSpeed: Field = {
  name: "speed",
  label: "Spin speed",
  type: "number",
  defaultValue: "120",
  exampleValue: "180",
  minimum: 20,
  maximum: 720,
  step: 10,
};
const pushDirection: Field = {
  name: "direction",
  label: "Direction",
  type: "select",
  defaultValue: "random",
  exampleValue: "left",
  options: [
    { label: "Random", value: "random" },
    { label: "Left", value: "left" },
    { label: "Right", value: "right" },
  ],
  ui: { control: "segmented" },
};
// Push strength in m/s: 14 carries the streamer about 10 m.
const pushForce: Field = {
  name: "force",
  label: "Force",
  type: "number",
  defaultValue: "14",
  exampleValue: "14",
  minimum: 3,
  maximum: 40,
  step: 1,
};
const ads: Field = {
  name: "ads",
  label: "Ad windows",
  type: "number",
  defaultValue: "3",
  exampleValue: "2",
  minimum: 1,
  maximum: 100,
  step: 1,
};
const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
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

const MOD = "games/unity/GRASS.EXE/src/EmbeddedServer.Mod";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "grass-exe",
  gameId: "game-grass-exe",
  name: "GRASS.EXE",
  engine: "unity",
  steamAppId: "5459380",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6166,
    pathPrefix: "/api",
    hmacRequired: true,
    // One file per event family. A new family adds its file here.
    handlerSources: [
      { path: `${MOD}/Grass.cs`, prefix: "grass/", pattern: 'Register\\("grass/([a-z-]+)"' },
      { path: `${MOD}/Mower.cs`, prefix: "mower/", pattern: 'Register\\("mower/([a-z-]+)"' },
      { path: `${MOD}/Mower.Robo.cs`, prefix: "mower/", pattern: 'Register\\("mower/([a-z-]+)"' },
      { path: `${MOD}/Virus.cs`, prefix: "virus/", pattern: 'Register\\("virus/([a-z-]+)"' },
      { path: `${MOD}/Player.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Bytes.cs`, prefix: "bytes/", pattern: 'Register\\("bytes/([a-z-]+)"' },
      { path: `${MOD}/Screen.cs`, prefix: "screen/", pattern: 'Register\\("screen/([a-z-]+)"' },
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
    detector: "steam:5459380",
    ipcChannels: [],
  },
  commands: [
    // ── Grass ───────────────────────────────────────────────────────────
    command(
      "grass/add",
      "Add Grass",
      "Grows mown grass back around the streamer as the game's red regrown grass, so they have to mow it again. Re-mowing it pays nothing. The Grass Left counter goes up.",
      "Grass",
      [blades],
      state(`${missed("grass/add")} || after.grass.remaining > before.grass.remaining`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "Red grass shoots up around the streamer, labelled with the gifter; the Grass Left counter jumps up.",
        streamerSensitive: false,
      },
    ),
    command(
      "grass/remove",
      "Remove Grass",
      "Mows the grass nearest the streamer in one go and pays the Bytes they would have earned. The Grass Left counter goes down.",
      "Grass",
      [blades],
      state(`${missed("grass/remove")} || after.grass.remaining < before.grass.remaining`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A patch around the streamer is mown in a burst of clippings; the Grass Left counter drops.",
        streamerSensitive: false,
      },
    ),
    command(
      "grass/undo",
      "Undo Mowing",
      "Grows back everything the streamer mowed in the last few seconds, as the game's red regrown grass.",
      "Grass",
      [rewind],
      state(`${missed("grass/undo")} || after.grass.remaining > before.grass.remaining`),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The strip the streamer just mowed springs back up in red behind them.",
        streamerSensitive: false,
      },
    ),
    command(
      "grass/crop-circle",
      "Crop Circle",
      "Mows a giant crop circle into the field in front of the streamer and pays the Bytes for it: rings, a spiral or a smiley.",
      "Grass",
      [pattern, size],
      state(`${missed("grass/crop-circle")} || after.grass.remaining < before.grass.remaining`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A huge crop circle appears in the grass ahead, signed by the gifter.",
        streamerSensitive: false,
      },
    ),
    // ── Mower ───────────────────────────────────────────────────────────
    command(
      "mower/big",
      "Big Mower",
      "Lends the streamer the game's push mower for a while, even if they haven't bought it, and makes it cut wider.",
      "Mower",
      [seconds("30")],
      state(timed("mower/big", "after.mower.factor > 1")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing:
          "The streamer suddenly pushes the game's red-and-blue mower, cutting wide strips with every swing.",
        streamerSensitive: false,
      },
    ),
    command(
      "mower/tiny",
      "Tiny Mower",
      "Hands the streamer a tiny toy push mower for a while: it cuts only a few blades at a time, and slowly.",
      "Mower",
      [seconds("30")],
      state(timed("mower/tiny", "after.mower.factor < 1")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A toy-sized mower rolls in front of the streamer, nibbling a few blades at a time.",
        streamerSensitive: false,
      },
    ),
    command(
      "mower/robo",
      "Robo Mower",
      "A self-driving copy of the game's push mower drives to uncut grass around the streamer for a while, mowing it and paying the Bytes. Every gift sends another one.",
      "Mower",
      [seconds("20")],
      state(`${missed("mower/robo")} || after.robo.spawned > before.robo.spawned`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Driverless mowers with gifters' names on them zoom around mowing strips, one per gift.",
        streamerSensitive: false,
      },
    ),
    command(
      "mower/jam",
      "Mower Jam",
      "The streamer's mower jams: nothing gets cut for a few seconds.",
      "Mower",
      [seconds("8")],
      state(timed("mower/jam", "after.jam.active")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every swing gets a Windows error ding and a MOWER JAMMED toast.",
        streamerSensitive: false,
      },
    ),
    // ── Viruses ─────────────────────────────────────────────────────────
    command(
      "virus/popups",
      "Popup Ads",
      "Throws the game's own pop-up ad windows over the screen. The streamer can't move until they close every one. Up to five are open at a time; the rest pop up one by one as windows are closed.",
      "Viruses",
      [ads],
      state(
        `${missed("virus/popups")} || after.ads.open > before.ads.open || after.ads.spawned > before.ads.spawned || after.ads.queuedTotal > before.ads.queuedTotal`,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Cursed retro ad windows pop up all over the screen and the streamer scrambles to close them.",
        streamerSensitive: false,
      },
    ),
    command(
      "virus/lag",
      "Lag Attack",
      "Hits the streamer with the game's Lag.exe effect: the picture stutters, walking slows right down and the mower swings slower.",
      "Viruses",
      [seconds("15")],
      state(timed("virus/lag", "after.lag.gift > 0")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The game stutters like an overloaded PC and the streamer crawls.",
        streamerSensitive: false,
      },
    ),
    // ── Player ──────────────────────────────────────────────────────────
    command(
      "player/speed",
      "Speed Boost",
      "The streamer walks much faster for a while.",
      "Player",
      [speed("180", 110, 500), seconds("30")],
      state(timed("player/speed", "after.movement.factor > 1")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer zooms across the hill.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/slow",
      "Slow Walk",
      "The streamer walks much slower for a while.",
      "Player",
      [speed("45", 10, 90), seconds("30")],
      state(timed("player/slow", "after.movement.factor < 1")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer crawls across the field.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/moon-jump",
      "Moon Jump",
      "Jumps go higher and float down slowly for a while.",
      "Player",
      [jumpHeight, seconds("30")],
      state(timed("player/moon-jump", "after.movement.moonJump")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Huge floaty jumps over the hill.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/send-home",
      "Send Home",
      "Teleports the streamer back to the start point at the foot of the hill.",
      "Player",
      [],
      state(`${missed("player/send-home")} || after.movement.sentHome > before.movement.sentHome`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer blinks back to where the game started them.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/turn-around",
      "Turn Around",
      "Spins the streamer around to face the other way.",
      "Player",
      [],
      state("after.push.turns > before.push.turns"),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer's view whips round 180 degrees.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/push",
      "Push",
      "Shoves the streamer to the left, the right or a random side. Set how hard.",
      "Player",
      [pushDirection, pushForce],
      state(`${missed("player/push")} || after.push.pushes > before.push.pushes`),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer gets launched sideways across the field.",
        streamerSensitive: false,
      },
    ),
    // ── Bytes ───────────────────────────────────────────────────────────
    command(
      "bytes/add",
      "Add Bytes",
      "Gives the streamer Bytes, the game's money.",
      "Bytes",
      [amount],
      state(`${missed("bytes/add")} || after.economy.wallet > before.economy.wallet`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The game's toast shows +Bytes and the wallet goes up.",
        streamerSensitive: false,
      },
    ),
    command(
      "bytes/remove",
      "Remove Bytes",
      "Takes Bytes from the streamer. The wallet never goes below zero.",
      "Bytes",
      [amount],
      state(`${missed("bytes/remove")} || after.economy.wallet < before.economy.wallet`),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The game's toast shows −Bytes and the wallet drops.",
        streamerSensitive: false,
      },
    ),
    // ── Screen ──────────────────────────────────────────────────────────
    command(
      "screen/flip",
      "Upside Down",
      "Turns the streamer's view upside down for a while.",
      "Screen",
      [seconds("15")],
      state(timed("screen/flip", `after.screen.view === "flip"`)),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The whole view rolls over: sky below, grass above.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/spin",
      "Screen Spin",
      "The streamer's view keeps spinning round for a while. Set how fast.",
      "Screen",
      [spinSpeed, seconds("10")],
      state(timed("screen/spin", `after.screen.view === "spin"`)),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The view rotates round and round like a washing machine.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/drunk",
      "Drunk",
      "The streamer's view sways and tilts slowly for a while.",
      "Screen",
      [seconds("20")],
      state(timed("screen/drunk", `after.screen.view === "drunk"`)),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The camera wobbles around like the streamer had one too many.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/fisheye",
      "Fisheye",
      "Warps the streamer's view into a super-wide fish-eye lens for a while.",
      "Screen",
      [seconds("15")],
      state(timed("screen/fisheye", "after.screen.fov > 0")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "Everything bends into a huge fish-eye view.",
        streamerSensitive: false,
      },
    ),
    // ── Jail ────────────────────────────────────────────────────────────
    command(
      "jail/put",
      "Jail",
      "Quarantines the streamer in a glowing cage where they stand: they can't walk out, mow or pick anything up until the time runs out. More jail gifts add time, with no limit.",
      "Jail",
      [jailSeconds],
      state(timed("jail/put", "after.jail.active && after.jail.cell")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A blue quarantine cage slams down around the streamer with a Quarantine.exe countdown.",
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
        viewerFacing: "The cage vanishes and the streamer is free.",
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
        viewerFacing: "The Quarantine.exe countdown drops.",
        streamerSensitive: false,
      },
    ),
    // ── Reset ───────────────────────────────────────────────────────────
    command(
      "game/reset",
      "Reset Game",
      "Deletes the streamer's save and starts a brand new game: all their mowing, Bytes, tools and folders are gone.",
      "Reset",
      [],
      // Deletes the save and reloads the scene, which would break every state-diff after it.
      { kind: "none", reason: "Deletes the save and reloads the scene into a new game; checked by hand on the bench." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The game reloads into a brand new, uncut lawn.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Freezes the streamer behind a big System Restore countdown. If nobody saves them before it hits zero, the save is deleted and a new game starts. More gifts add time.",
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
