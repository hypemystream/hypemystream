import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Design, Field, GameManifest } from "../src/schema";

/**
 * Choo-Choo Charles (UE 4.26, module `Obscure`, no anti-cheat, Blueprint-only). Generic Unreal
 * integration: UE4SS Lua mod + `rarvibe_http` bridge on port 6112. Design brief and agreed slate live in
 * `games/unreal/Choo-Choo-Charles/docs/`; naming rule is literal one-or-two-word effects with the subject
 * first (`Charles …` is the monster and `Train …` is the streamer's train).
 */

const durationField = (defaultSeconds: number, minimum: number, maximum: number): Field => ({
  name: "duration",
  label: "Duration (seconds)",
  type: "number",
  defaultValue: String(defaultSeconds),
  exampleValue: String(defaultSeconds),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const showTimerField: Field = {
  name: "showTimer",
  label: "Show timer",
  type: "select",
  defaultValue: "true",
  exampleValue: "true",
  options: [
    { label: "Hide", value: "false" },
    { label: "Show", value: "true" },
  ],
  ui: { control: "segmented" },
};

const attributionField = (defaultValue: "hidden" | "{nickname}"): Field => ({
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue,
  exampleValue: "TestViewer",
  options: [
    { label: "Hidden", value: "hidden" },
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
  ],
  ui: { control: "segmented" },
});

const numberField = (
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
  step = 1,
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
  ui: suffix ? { control: "slider", suffix } : { control: "slider" },
});

const timed = (defaultSeconds: number, minimum: number, maximum: number, attribution: "hidden" | "{nickname}") => [
  durationField(defaultSeconds, minimum, maximum),
  showTimerField,
  attributionField(attribution),
];

const READY = (code: string) =>
  `after.inWorld === true && after.runtime.lastResult.command === "${code}" && after.runtime.lastResult.status !== "error"`;

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  assert: string,
  design: Design,
): Command => ({
  code,
  name,
  description,
  category,
  fields,
  enabled: true,
  verify: {
    kind: "state-diff",
    settleMs: code === "train/engine-off" ? 14000 : code === "train/faster" ? 7000 : 2500,
    assert: `${READY(code)} && (${assert})`,
  },
  design,
});

const fired = (code: string) => `after.fired["${code}"] > (before.fired["${code}"] || 0)`;
const active = (code: string) => `after.active["${code}"] > 0`;

const commands: Command[] = [
  // ---- Charles ---------------------------------------------------------------------------------------
  command(
    "charles/spawn",
    "Spawn Charles",
    "Charles appears near the train and comes for the streamer.",
    "Charles",
    [attributionField("{nickname}")],
    `(${fired("charles/spawn")} && after.charles.distance < 8000) || after.runtime.lastResult.status === "already-hunting"`,
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing: "Charles screams and charges the train from off-screen.",
      streamerSensitive: true,
    },
  ),
  command(
    "charles/leave",
    "Charles Leaves",
    "Charles breaks off the hunt and retreats.",
    "Charles",
    [attributionField("{nickname}")],
    `${fired("charles/leave")} && after.charles.retreating === true`,
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "Charles gives up the chase and leaves.",
      streamerSensitive: false,
    },
  ),
  command(
    "charles/faster",
    "Charles Faster",
    "Charles moves faster for a while.",
    "Charles",
    [
      durationField(30, 10, 90),
      numberField("multiplier", "Multiplier", 1.3, 1.1, 2, 0.1, "x"),
      showTimerField,
      attributionField("{nickname}"),
    ],
    `${active("charles/faster")} && after.charles.chaseSpeed > after.charles.baseChaseSpeed`,
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "Charles closes in noticeably faster during the hunt.",
      streamerSensitive: true,
    },
  ),
  command(
    "charles/freeze",
    "Freeze Charles",
    "Charles freezes and turns cyan until the effect ends.",
    "Charles",
    timed(10, 3, 30, "{nickname}"),
    `${active("charles/freeze")} && after.charles.frozen === true && after.charles.dilation === 0`,
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "Charles stops mid-attack and his train body turns cyan.",
      streamerSensitive: false,
    },
  ),
  command(
    "charles/scream",
    "Charles Screams",
    "Charles roars and the camera shakes. No spawn.",
    "Charles",
    [attributionField("hidden")],
    `${fired("charles/scream")} && after.charles.screamPlaying === true`,
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "A Charles roar and a camera shake, wherever he is.",
      streamerSensitive: false,
    },
  ),
  command(
    "charles/heal",
    "Charles Heal",
    "Charles regains health, so the hunt lasts longer.",
    "Charles",
    [numberField("amount", "Amount", 25, 10, 100, 5, "%"), attributionField("{nickname}")],
    `${fired("charles/heal")} && Math.abs(after.charles.health - Math.min(100, before.charles.health + Number(params.amount))) < 0.1`,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Charles's health bar refills a chunk.",
      streamerSensitive: true,
    },
  ),
  // ---- Train -----------------------------------------------------------------------------------------
  command(
    "train/damage",
    "Train Damage",
    "The train takes damage. Never below 10% health.",
    "Train",
    [numberField("damage", "Amount", 10, 5, 40, 1, "%"), attributionField("{nickname}")],
    'after.train.health < before.train.health || after.runtime.lastResult.status === "floored"',
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Sparks, a screen shake, and the train health bar drops.",
      streamerSensitive: true,
    },
  ),
  command(
    "train/repair",
    "Train Repair",
    "Repairs the train.",
    "Train",
    [numberField("amount", "Amount", 25, 10, 100, 5, "%"), attributionField("{nickname}")],
    "after.train.health > before.train.health || after.train.health >= 100",
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The train health bar fills back up.",
      streamerSensitive: false,
    },
  ),
  command(
    "train/faster",
    "Train Faster",
    "Starts at +100% speed. Repeat gifts add +50% and extend the timer, up to your chosen cap.",
    "Train",
    [numberField("maxBoostPercent", "Maximum speed boost", 250, 100, 250, 50, "%"), ...timed(30, 10, 90, "{nickname}")],
    `${active("train/faster")} && after.train.speedBoostMultiplier <= 1 + Number(params.maxBoostPercent) / 100 && after.train.forwardMax > after.train.baseForwardMax && (after.train.driveState === "Forward" ? after.train.speed > after.train.baseForwardMax * after.train.speedLevel : after.train.driveState === "Backward" ? after.train.speed < after.train.baseBackwardMax * after.train.speedLevel : after.train.driveState === "Stop")`,
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The train pulls away faster than it should.",
      streamerSensitive: false,
    },
  ),
  command(
    "train/engine-off",
    "Engine Off",
    "The engine cuts out and the train coasts to a stop for a while.",
    "Train",
    // Native braking takes longer from boosted cruising speed. Verify with the
    // maximum hold duration; the streamer's default remains eight seconds.
    timed(8, 3, 20, "{nickname}").map((field) =>
      field.name === "duration" ? { ...field, exampleValue: "20" } : field,
    ),
    `${active("train/engine-off")} && after.train.forwardMax === 0 && after.train.backwardMax === 0 && after.train.stopLeverUp === true && after.train.speed > -0.1 && after.train.speed < 0.1`,
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The engine dies and the train grinds to a halt.",
      streamerSensitive: true,
    },
  ),
  command(
    "train/whistle",
    "Train Whistle",
    "Blows the train whistle.",
    "Train",
    [attributionField("hidden")],
    fired("train/whistle"),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The train whistle blows.",
      streamerSensitive: false,
    },
  ),
  command(
    "train/lights-off",
    "Train Lights Off",
    "The train lights go out for a while.",
    "Train",
    timed(15, 5, 45, "{nickname}"),
    `${active("train/lights-off")} && after.train.lightsOn === false`,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The train's headlight and cabin light die.",
      streamerSensitive: true,
    },
  ),
  command(
    "train/paint",
    "Train Paint",
    "Repaints the train. The colour stays.",
    "Train",
    [
      {
        name: "kind",
        label: "Colour",
        type: "select",
        defaultValue: "random",
        exampleValue: "random",
        options: [
          { label: "Random", value: "random" },
          ...Array.from({ length: 12 }, (_, index) => ({ label: `Colour ${index + 1}`, value: String(index) })),
        ],
      },
      attributionField("{nickname}"),
    ],
    fired("train/paint"),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The train changes colour and stays that way.",
      streamerSensitive: false,
    },
  ),
  command(
    "weapon/off",
    "Gun Off",
    "The mounted guns jam for a while.",
    "Train",
    timed(8, 3, 20, "{nickname}"),
    `${active("weapon/off")} && after.train.gunJammed === true`,
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The train's gun jams and refuses to fire.",
      streamerSensitive: true,
    },
  ),
  // ---- Enemies ---------------------------------------------------------------------------------------
  command(
    "cultist/spawn",
    "Spawn Cultists",
    "Cultists arrive next to the streamer and open fire.",
    "Enemies",
    [numberField("count", "Cultists", 2, 1, 3), attributionField("{nickname}")],
    `${fired("cultist/spawn")} && after.cultists.spawned > before.cultists.spawned`,
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing: "Cultists appear nearby and start shooting.",
      streamerSensitive: true,
    },
  ),
  command(
    "enemies/freeze",
    "Enemies Freeze",
    "Charles and every cultist freeze in place for a while.",
    "Enemies",
    timed(5, 2, 15, "{nickname}"),
    `${active("enemies/freeze")} && after.charles.dilation < 1`,
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "Every enemy locks mid-animation.",
      streamerSensitive: false,
    },
  ),
  command(
    "charles/spawn-mini",
    "Spawn Mini-Charles",
    "Spawns a pink, quarter-size Mini-Charles with twice a cultist's health.",
    "Enemies",
    [numberField("count", "Count", 1, 1, 3), attributionField("{nickname}")],
    `${fired("charles/spawn-mini")} && after.miniCharles.alive > before.miniCharles.alive && Math.abs(after.miniCharles.scale - 0.25) < 0.001`,
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing: "A tiny pink Charles rushes the streamer and can be fought independently.",
      streamerSensitive: true,
    },
  ),
  command(
    "enemies/flee",
    "Enemies Flee",
    "Nearby cultists and Mini-Charles flee. Charles is unaffected.",
    "Enemies",
    timed(10, 5, 30, "{nickname}"),
    `${active("enemies/flee")} && (before.cultists.nearest == null || before.cultists.nearest >= 9000 || after.cultists.fleeing > 0)`,
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "Nearby cultists and Mini-Charles turn and run away.",
      streamerSensitive: false,
    },
  ),
  // ---- Player ----------------------------------------------------------------------------------------
  command(
    "player/invincible",
    "Invincible",
    "Protects you and the train from damage while the train flashes colours.",
    "Player",
    timed(15, 5, 30, "{nickname}"),
    `${active("player/invincible")} && after.invincible.active === true && after.invincible.flashes > 0`,
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "The streamer and train take no damage while the train rapidly changes colour.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/faster",
    "Run Faster",
    "The streamer runs faster on foot for a while.",
    "Player",
    timed(15, 5, 45, "{nickname}"),
    `${active("player/faster")} && after.player.walk > after.player.baseWalk`,
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The streamer sprints noticeably faster.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/slower",
    "Run Slower",
    "The streamer crawls on foot for a while.",
    "Player",
    timed(10, 3, 20, "{nickname}"),
    `${active("player/slower")} && after.player.walk < after.player.baseWalk`,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer slows to a crawl.",
      streamerSensitive: true,
    },
  ),
  command(
    "player/shake",
    "Screen Shake",
    "Shakes the screen.",
    "Player",
    [numberField("intensity", "Intensity", 3, 1, 5), attributionField("hidden")],
    fired("player/shake"),
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "The screen shakes hard.",
      streamerSensitive: false,
    },
  ),
  // ---- World -----------------------------------------------------------------------------------------
  command(
    "world/storm",
    "Storm",
    "Rain and lightning roll in for a while.",
    "World",
    timed(30, 10, 90, "{nickname}"),
    `${active("world/storm")} && after.weather.lightning === true`,
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "Rain hammers down and lightning strikes.",
      streamerSensitive: false,
    },
  ),
  // ---- Scraps ----------------------------------------------------------------------------------------
  command(
    "economy/give-scraps",
    "Give Scraps",
    "Gives the streamer scraps.",
    "Scraps",
    [numberField("amount", "Amount", 10, 1, 50), attributionField("{nickname}")],
    "after.scraps > before.scraps",
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The scrap counter ticks up.",
      streamerSensitive: false,
    },
  ),
];

// verify-game fires commands in manifest order. The lethal ones (enemies on an unarmed on-foot streamer) go
// last, followed by the two that undo them, so T3/T4 never verify the rest against a dead world.
const LETHAL_LAST = ["cultist/spawn", "charles/spawn-mini", "charles/spawn", "charles/leave", "enemies/flee"];
const orderedCommands: Command[] = [
  ...commands.filter((c) => !LETHAL_LAST.includes(c.code)),
  ...LETHAL_LAST.map((code) => {
    const found = commands.find((c) => c.code === code);
    if (!found) throw new Error(`choo-choo-charles: missing command ${code}`);
    return found;
  }),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "choo-choo-charles",
  gameId: "game-choo-choo-charles",
  name: "Choo-Choo Charles",
  engine: "unreal",
  steamAppId: "1766740",
  mod: {
    port: 6112,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    sourceDir: "games/unreal/Choo-Choo-Charles",
    handlerSources: ["charles", "train", "weapon", "cultist", "enemies", "player", "world", "economy"].map(
      (prefix) => ({
        path: "games/unreal/Choo-Choo-Charles/lua/ccc_handlers.lua",
        prefix: `${prefix}/`,
        pattern: `handlers\\["${prefix}/([a-z-]+)"\\]`,
      }),
    ),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: { detector: "steam:1766740", ipcChannels: ["choo-choo-charles:status"] },
  engineConfig: {
    engine: "unreal",
    port: 6112,
    binariesPath: "Obscure/Binaries/Win64",
    exeName: "Obscure-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: {
      variant: "stock",
      sourceTag: "experimental-latest",
      settingsPatch: { ...UE4SS_SETTINGS_PATCH, EnableHotReloadSystem: "0", EnableAutoReloadingLuaMods: "0" },
      // Stock UE4SS developer mods: none are needed by the streamer build, and ConsoleEnablerMod / the
      // Keybinds dumper would put debug surfaces one keypress away on a live stream.
      disabledMods: [
        "BPML_GenericFunctions",
        "BPModLoaderMod",
        "CheatManagerEnablerMod",
        "ConsoleCommandsMod",
        "ConsoleEnablerMod",
        "Keybinds",
        "LineTraceMod",
        "SplitScreenMod",
      ],
    },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: orderedCommands,
};
export default manifest;
