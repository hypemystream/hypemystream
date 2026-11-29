import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Design, Field, GameManifest } from "../src/schema";

/**
 * Infinite Pizza (Toco Games itch.io jam game, UE 4.24, project `Centrified`, Blueprint-only, no anti-cheat,
 * no Steam listing). Generic Unreal integration: UE4SS Lua mod + `rarvibe_http` bridge on port 6136. The
 * streamer downloads the game themselves and points the app at the folder; the root `InfinitePizza.exe`
 * stub is what loads the project. Design brief: `games/unreal/Infinite-Pizza/docs/event-design.md`.
 */

const attributionField: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  exampleValue: "TestViewer",
  options: [
    { label: "Hidden", value: "hidden" },
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
  ],
  ui: { control: "segmented" },
};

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

const numberField = (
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
  ui: suffix ? { control: "slider", suffix } : { control: "slider" },
});

// Commands fire whenever the rider exists (intro or riding); the verify rig rides a fresh run first.
const READY = (code: string) =>
  `after.inWorld === true && (after.phase === "riding" || after.phase === "pre-run") && after.runtime.lastResult.command === "${code}" && after.runtime.lastResult.status !== "error" && after.runtime.lastResult.status !== "miss"`;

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
  verify: { kind: "state-diff", settleMs: 1500, assert: `${READY(code)} && (${assert})` },
  design,
});

const hazard = (code: string, name: string, kind: "tin" | "tomato", noun: string, viewerFacing: string): Command =>
  command(
    code,
    name,
    `Drops ${noun} into the lane ahead of the streamer. One touch ends the run, but there is always a gap.`,
    "Hazards",
    [numberField("count", "Count", 3, 1, 5, 1), attributionField],
    `after.hazards.spawned.${kind} > before.hazards.spawned.${kind} && after.hazards.live.${kind} > 0`,
    { intent: "hinder", intensity: "high", viewerFacing, streamerSensitive: false },
  );

const speed = (
  code: "ride/faster" | "ride/slower",
  name: string,
  description: string,
  multiplier: Field,
  viewerFacing: string,
  design: Pick<Design, "intent" | "intensity">,
): Command =>
  command(
    code,
    name,
    description,
    "Ride",
    [
      numberField("duration", "Duration (seconds)", 10, 5, 30, 1, "seconds"),
      multiplier,
      showTimerField,
      attributionField,
    ],
    code === "ride/faster"
      ? `after.active["${code}"] > 0 && after.run.dilation > 1 && (before.phase !== "riding" || after.run.pace > before.run.pace * 1.3)`
      : `after.active["${code}"] > 0 && after.run.dilation < 1 && (before.phase !== "riding" || after.run.pace < before.run.pace * 0.8)`,
    { ...design, viewerFacing, streamerSensitive: false },
  );

const commands: Command[] = [
  hazard(
    "hazard/tins",
    "Drop Tins",
    "tin",
    "tomato-sauce tins",
    "Tomato-sauce tins drop into the lane ahead; the feed credits the gifter.",
  ),
  hazard(
    "hazard/tomatoes",
    "Drop Tomatoes",
    "tomato",
    "giant tomatoes",
    "Giant tomatoes drop into the lane ahead; the feed credits the gifter.",
  ),
  speed(
    "ride/faster",
    "Ride Faster",
    "Speeds up the ride for a while. Repeat gifts add time; Ride Slower cancels it.",
    numberField("multiplier", "Speed multiplier", 2, 1.5, 2.5, 0.5, "x"),
    "The pizza blurs past; a HUD timer counts the boost down.",
    { intent: "chaos", intensity: "medium" },
  ),
  speed(
    "ride/slower",
    "Ride Slower",
    "Slows the ride for a while, making it easier to dodge. Repeat gifts add time; Ride Faster cancels it.",
    numberField("multiplier", "Speed multiplier", 0.5, 0.3, 0.7, 0.1, "x"),
    "The ride slows to a crawl; a HUD timer counts it down.",
    { intent: "help", intensity: "low" },
  ),
  // ---- Wave 2 ------------------------------------------------------------------------------------------
  command(
    "hazard/giant-tin",
    "Giant Tin",
    "Drops one huge tomato-sauce tin dead ahead. Steer around it.",
    "Hazards",
    [attributionField],
    `after.hazards.spawned["giant-tin"] > (before.hazards.spawned["giant-tin"] || 0) && after.hazards.live["giant-tin"] > 0`,
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "A giant tin slams down in the middle of the lane.",
      streamerSensitive: false,
    },
  ),
  command(
    "hazard/wall",
    "Dough Wall",
    "Walls off the lane ahead with dough blocks, leaving one gap on open floor to squeeze through.",
    "Hazards",
    [attributionField],
    "after.hazards.spawned.wall > (before.hazards.spawned.wall || 0) && after.hazards.live.wall >= 1",
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "A wall of dough blocks rises ahead with one gap.",
      streamerSensitive: false,
    },
  ),
  command(
    "hazard/clear-path",
    "Clear Path",
    "Pops every obstacle in the lane ahead with the game's own cutting effect.",
    "Hazards",
    [attributionField],
    `after.hazards.cleared >= before.hazards.cleared && after.runtime.lastResult.status === "applied"`,
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "Obstacles ahead burst apart, leaving a clean lane.",
      streamerSensitive: false,
    },
  ),
  command(
    "control/invert",
    "Invert Steering",
    "Flips left and right for a while. Repeat gifts add time.",
    "Control",
    [numberField("duration", "Duration (seconds)", 10, 5, 20, 1, "seconds"), attributionField],
    `after.active["control/invert"] > 0 && after.fx.inverted.includes("MoveRight")`,
    {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "The streamer's steering goes backwards.",
      streamerSensitive: false,
    },
  ),
  command(
    "world/lights-out",
    "Lights Out",
    "Plunges the pizza into darkness for a while.",
    "World",
    [numberField("duration", "Duration (seconds)", 12, 5, 30, 1, "seconds"), attributionField],
    `after.active["world/lights-out"] > 0 && after.fx.exposureBias < -2`,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The screen drops into gloom; obstacles loom out of the dark.",
      streamerSensitive: false,
    },
  ),
  // ---- Whacky ------------------------------------------------------------------------------------------
  command(
    "hazard/tomato-rain",
    "Tomato Rain",
    "Tomatoes fall from the sky ahead, bounce and roll. Don't get hit.",
    "Hazards",
    [numberField("count", "Count", 6, 3, 10, 1), attributionField],
    "after.hazards.spawned.rain > (before.hazards.spawned.rain || 0) && after.hazards.live.rain > 0",
    {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "A shower of tomatoes pelts down and tumbles across the lane.",
      streamerSensitive: false,
    },
  ),
  command(
    "hazard/tomato-bowling",
    "Tomato Bowling",
    "A giant tomato comes rolling straight down the lane at the streamer.",
    "Hazards",
    [attributionField],
    "after.hazards.spawned.bowl > (before.hazards.spawned.bowl || 0) && after.hazards.live.bowl > 0",
    {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "A huge tomato barrels toward the rider like a bowling ball.",
      streamerSensitive: false,
    },
  ),
  command(
    "ride/moon-bounce",
    "Moon Bounce",
    "Moon gravity: the rider pogo-hops in huge floaty arcs for a while.",
    "Ride",
    [numberField("duration", "Duration (seconds)", 10, 5, 20, 1, "seconds"), attributionField],
    `after.active["ride/moon-bounce"] > 0 && after.fx.gravity < 0.5`,
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The rider bounces in slow, floaty moon hops.",
      streamerSensitive: false,
    },
  ),
  command(
    "rider/random-gun-size",
    "Random Gun Size",
    "The streamer's sauce gun turns tiny or huge and stays that way. Every gift flips it again, so it suits a frequent gift.",
    "Rider",
    [attributionField],
    "after.fx.gunScale !== before.fx.gunScale",
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "The sauce gun shrinks to a toy or balloons across the screen.",
      streamerSensitive: false,
    },
  ),
  command(
    "rider/random-gun-color",
    "Random Gun Color",
    "Repaints the streamer's sauce gun in a random bright color that stays. Every gift picks a new one.",
    "Rider",
    [attributionField],
    "after.fx.gunPaints > (before.fx.gunPaints || 0)",
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The sauce gun is repainted in a random bright color.",
      streamerSensitive: false,
    },
  ),
  command(
    "world/disco",
    "Pizza Disco",
    "The whole pizza world slowly cycles through party colours. Smooth fades, no flashing.",
    "World",
    [numberField("duration", "Duration (seconds)", 15, 5, 30, 1, "seconds"), attributionField],
    `after.active["world/disco"] > 0 && after.fx.tint === "on"`,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The pizza glows through slow rainbow colours.",
      streamerSensitive: false,
    },
  ),
];

// verify-game fires in manifest order and an unsteered rider dies to a hazard in its lane, so the hazards go
// last: Ride Slower leaves the rider at half pace, which puts each hazard ~3 s out, past the 1.5 s settle.
const LETHAL_LAST = [
  "hazard/tomatoes",
  "hazard/tins",
  "hazard/giant-tin",
  "hazard/wall",
  "hazard/tomato-rain",
  "hazard/tomato-bowling",
  // Moon Bounce hops the rider off the path (the point of it), so it goes after everything else.
  "ride/moon-bounce",
];
const orderedCommands: Command[] = [
  ...commands.filter((c) => !LETHAL_LAST.includes(c.code)),
  ...LETHAL_LAST.map((code) => {
    const found = commands.find((c) => c.code === code);
    if (!found) throw new Error(`infinite-pizza: missing command ${code}`);
    return found;
  }),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "infinite-pizza",
  gameId: "game-infinite-pizza",
  name: "Infinite Pizza",
  engine: "unreal",
  mod: {
    port: 6136,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    sourceDir: "games/unreal/Infinite-Pizza",
    handlerSources: ["hazard", "ride"].map((prefix) => ({
      path: "games/unreal/Infinite-Pizza/lua/ip_handlers.lua",
      prefix: `${prefix}/`,
      pattern: `handlers\\["${prefix}/([a-z-]+)"\\]`,
    })),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: { ipcChannels: ["infinite-pizza:status"] },
  engineConfig: {
    engine: "unreal",
    port: 6136,
    binariesPath: "Engine/Binaries/Win64",
    exeName: "UE4Game-Win64-Shipping.exe",
    launcherExe: "InfinitePizza.exe",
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
