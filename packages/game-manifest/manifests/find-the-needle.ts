import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Find The Needle (Steam demo 5165210) — a Godot 4 game. The mod is GDScript loaded through one `[autoload]` line in
// the game's override.cfg (the loader community mods use too); everything it ships lives in `mods/hms`.
// See games/godot/Find-The-Needle/docs/event-design.md and README.md.
const MOD = "games/godot/Find-The-Needle/mod";
const PORT = 6140;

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
const money = (defaultValue: number, exampleValue: number): Field => ({
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(exampleValue),
  minimum: 1,
  step: 1,
});
// No upper limit: 1,000 strands take 3 s, bigger gifts take longer up to 8 s (10,000,000+), and can clear or refill
// the whole pile.
const hay = (defaultValue: number, exampleValue: number): Field => ({
  name: "amount",
  label: "Hay strands",
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(exampleValue),
  minimum: 1,
  step: 1,
});
// The house reset-countdown field (Too Many Balls, Hamster Ballers, Better Mart, Waterpark, Shelves and Sorcery).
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
// Jump apex in metres (a normal jump is about 0.8 m; Fast Speed's rush jumps reach 3 m).
const jumpHeight: Field = {
  name: "height",
  label: "Height",
  type: "number",
  defaultValue: "5",
  exampleValue: "4",
  minimum: 1,
  maximum: 20,
  step: 0.5,
  ui: { control: "slider", suffix: "metres" },
};
const duration = (seconds: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(seconds),
  exampleValue: "8",
  minimum: 3,
  maximum: 120,
  ui: { control: "slider", suffix: "seconds" },
});

const state = (assert: string, settleMs = 600): Verify => ({ kind: "state-diff", settleMs, assert });
const fired = (code: string) => `(after.fireCounts["${code}"] ?? 0) > (before.fireCounts["${code}"] ?? 0)`;
// A credited miss (no money to take, no buried needles left, the pile already full) is an accepted gift too.
const okOrMiss = (code: string, effect: string) =>
  `(${effect}) || (after.missCounts["${code}"] ?? 0) > (before.missCounts["${code}"] ?? 0)`;
const running = (code: string) => `after.effects.some((e) => e.code === "${code}")`;
// Hay gifts play one at a time in arrival order, so the pile total can move the other way while an earlier gift's
// job runs; the per-kind counters only grow when this kind of job is actually carving or refilling.

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MONEY = "Money";
const PLAYER = "Player";
const HAYSTACK = "Haystack";
const NEEDLES = "Needles";
const GAME = "Game";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "find-the-needle",
  gameId: "game-find-the-needle",
  name: "Find The Needle",
  engine: "godot",
  steamAppId: "5165210",
  mod: {
    port: PORT,
    pathPrefix: "/api",
    hmacRequired: true,
    sourceDir: "games/godot/Find-The-Needle",
    handlerSources: [
      { path: `${MOD}/effects.gd`, prefix: "money/", pattern: '_reg\\("money/([a-z_]+)"' },
      { path: `${MOD}/effects.gd`, prefix: "player/", pattern: '_reg\\("player/([a-z_]+)"' },
      { path: `${MOD}/effects.gd`, prefix: "hay/", pattern: '_reg\\("hay/([a-z_]+)"' },
      { path: `${MOD}/effects.gd`, prefix: "needle/", pattern: '_reg\\("needle/([a-z_]+)"' },
      { path: `${MOD}/reset.gd`, prefix: "game/", pattern: '_reg\\("game/([a-z_]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "mods/hms",
  },
  desktop: {
    detector: "steam:5165210",
    ipcChannels: [],
  },
  engineConfig: {
    engine: "godot",
    port: PORT,
    exeName: "FindTheNeedle.exe",
    modFolder: "mods/hms",
    autoload: { name: "HmsMod", script: "hms.gd" },
    antiCheat: null,
  },
  commands: [
    command(
      "money/add",
      "Add Money",
      "Adds money to the streamer's balance.",
      MONEY,
      [money(100, 50)],
      state(`${fired("money/add")} && after.stats.moneyAdded > before.stats.moneyAdded`),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The money counter jumps up and a green '+$' line names the viewer.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/remove",
      "Remove Money",
      "Takes money from the streamer's balance. Never goes below $0.",
      MONEY,
      [money(100, 50)],
      state(
        okOrMiss("money/remove", `${fired("money/remove")} && after.stats.moneyRemoved > before.stats.moneyRemoved`),
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The money counter drops and a red '-$' line names the viewer.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/launch",
      "Launch Player",
      "Flings the streamer high into the air. Stays under the shed roof.",
      PLAYER,
      [],
      state(okOrMiss("player/launch", `${fired("player/launch")} && after.stats.launches > before.stats.launches`)),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer shoots up above the yard and falls back down.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/fast",
      "Fast Speed",
      "The game's own extra-life rush: faster running, higher jumps and a full stamina bar while it lasts.",
      PLAYER,
      [duration(30)],
      state(`${fired("player/fast")} && ${running("player/fast")}`, 800),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The stamina bar turns rainbow and the streamer sprints and leaps across the yard.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/slow",
      "Slow Speed",
      "The streamer crawls at a quarter of normal speed. Waits for Fast Speed to finish if that is running.",
      PLAYER,
      [duration(20)],
      state(`${fired("player/slow")} && ${running("player/slow")}`, 800),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer slows to a crawl, sprinting included.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/jump",
      "Super Jump",
      "Every jump launches the streamer to the chosen height while it lasts.",
      PLAYER,
      [jumpHeight, duration(20)],
      state(`${fired("player/jump")} && ${running("player/jump")}`, 800),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Every hop sends the streamer flying metres into the air.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/stamina",
      "Infinite Stamina",
      "The stamina bar glows and stays full: sprint and dig nonstop while it lasts.",
      PLAYER,
      [duration(20)],
      state(`${fired("player/stamina")} && ${running("player/stamina")}`, 800),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The stamina bar glows rainbow and never runs out.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/jail",
      "Jail",
      "Locks the streamer in an iron-barred cell: they can walk around inside but can't dig, build or click their way out. A countdown shows the time left; more jail adds time.",
      PLAYER,
      [duration(20)],
      state(`${fired("player/jail")} && ${running("player/jail")}`, 800),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Iron bars drop around the streamer and a JAILED countdown appears at the bottom of the screen.",
        streamerSensitive: false,
      },
    ),
    command(
      "hay/remove",
      "Remove Hay",
      "Digs a crater out of the pile where the streamer is looking and sells the hay at the current hay price.",
      HAYSTACK,
      [hay(10000, 3000)],
      state(okOrMiss("hay/remove", "after.stats.hayRemoved > before.stats.hayRemoved"), 4500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A crater opens up in the pile, HAY LEFT drops and a '+$' sale names the viewer.",
        streamerSensitive: false,
      },
    ),
    command(
      "hay/add",
      "Add Hay",
      "Fills dug holes back in towards the pile's original shape, spread over every dug area.",
      HAYSTACK,
      [hay(10000, 3000)],
      state(okOrMiss("hay/add", "after.stats.hayAdded > before.stats.hayAdded"), 4500),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Straws rain into the holes, the pile fills back in and HAY LEFT climbs.",
        streamerSensitive: false,
      },
    ),
    command(
      "hay/fire",
      "Hay Fire",
      "Sets the pile alight where the streamer is looking. The fire spreads until the time runs out; needles in burnt hay fall loose.",
      HAYSTACK,
      [duration(20)],
      state(okOrMiss("hay/fire", `${fired("hay/fire")} && ${running("hay/fire")}`), 1000),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Flames and smoke catch on the pile and a named fire label floats above them.",
        streamerSensitive: false,
      },
    ),
    command(
      "needle/hint",
      "Needle Hint",
      "A gold beam rises out of the pile above the nearest buried needle until the time runs out or the needle is found.",
      NEEDLES,
      [duration(20)],
      state(okOrMiss("needle/hint", `${fired("needle/hint")} && ${running("needle/hint")}`), 800),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A glowing beam shoots up out of the pile right over a hidden needle.",
        streamerSensitive: false,
      },
    ),
    command(
      "game/reset",
      "Reset Game",
      "Erase this run and restart from the very beginning with a fresh save and a fresh run timer.",
      GAME,
      [],
      {
        kind: "none",
        reason: "Destructive by design (erases the run after a backup); covered live in a test slot, see README Reset.",
      },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A RESET GAME sign drops in, then a brand-new yard starts: a fresh pile, $0 and no upgrades.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/timer",
      "Reset Game Timer",
      "The game freezes behind a big Save Me? countdown and resets when it reaches zero, unless someone saves it.",
      GAME,
      [countdown],
      state(
        okOrMiss(
          "game/timer",
          "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.frozen === true",
        ),
      ),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing:
          "Everything freezes under a hanging SAVE ME? sign; chat has until zero to send Reset Game Save or the yard starts over.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/save",
      "Reset Game Save",
      "Cancels a running reset countdown, play resumes and Game Saved! shows for a few seconds.",
      GAME,
      [],
      state(
        okOrMiss(
          "game/save",
          "after.reset.phase === 'idle' && after.reset.frozen === false && after.reset.saves > before.reset.saves",
        ),
      ),
      {
        intent: "help",
        intensity: "high",
        viewerFacing:
          "The SAVE ME? sign turns into GAME SAVED! and the yard moves again; with no countdown the game just saves.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
