import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Field, GameManifest, HandlerSource } from "../src/schema";

const LUA_HANDLERS = "games/unreal/Dont-Drop-The-Cake/lua/cake_handlers.lua";
const source = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  // Matches both direct handlers and the table-driven visual/audio definitions.
  pattern: `\\["${prefix}/([a-z0-9_-]+)"\\]`,
});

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
  ui: { control: "slider", ...(suffix ? { suffix } : {}) },
});

const duration = (maximum = 30, defaultValue = 5): Field =>
  numberField("duration", "Duration", defaultValue, 0.5, maximum, 0.5, "seconds");
const volume = (): Field => ({
  name: "volume",
  label: "Volume",
  type: "select",
  defaultValue: "medium",
  exampleValue: "high",
  options: [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Maximum", value: "max" },
  ],
  ui: { control: "segmented" },
});
const delayed = (): Field[] => [
  numberField("delayMin", "Earliest delay", 5, 0, 120, 1, "seconds"),
  numberField("delayMax", "Latest delay", 15, 0, 120, 1, "seconds"),
];
const nudgeStrength = (): Field => ({
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "low",
  exampleValue: "high",
  options: [
    { label: "Extremely Low", value: "extremely-low" },
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Very High", value: "very-high" },
    { label: "Full Tilt", value: "full" },
  ],
  ui: { control: "segmented" },
});

function command(code: string, name: string, description: string, category: string, fields: Field[] = []): Command {
  const helpful = code === "cake/rescue" || code === "enemy/lose-player";
  const high =
    code.startsWith("enemy/") ||
    code === "balance/reverse-controls" ||
    code === "board/nudge-left" ||
    code === "board/nudge-right";
  return {
    code,
    name,
    description,
    category,
    fields,
    enabled: true,
    verify: { kind: "handler-ok" },
    design: {
      intent: helpful ? "help" : category === "Screen Effects" ? "cosmetic" : "chaos",
      intensity: high ? "high" : category === "Sounds" ? "low" : "medium",
      viewerFacing: description,
      streamerSensitive: high,
    },
  };
}

const visualDefinitions: Array<[string, string]> = [
  ["punching-arm", "Punching Arm"],
  ["shadow", "Shadow Figure"],
  ["hands", "Grabbing Hands"],
  ["face", "Monster Face"],
  ["factory-ceiling", "Factory Ceiling Scare"],
  ["ceiling-face", "Ceiling Face"],
  ["betrayal-hands", "Betrayal Hands"],
  ["skeleton", "Skeleton"],
  ["lunging-face", "Lunging Face"],
  ["window-figure", "Window Figure"],
  ["falling-body", "Falling Body"],
  ["dark-figure", "Dark Figure"],
  ["tv-static", "TV Static"],
];

const soundDefinitions: Array<[string, string]> = [
  ["horror-accent", "Horror Accent"],
  ["wood-creaking", "Wood Creaking"],
  ["heartbeat", "Heartbeat"],
  ["glass-breaking", "Glass Breaking"],
  ["door-slam", "Door Slam"],
  ["enemy-footsteps", "Enemy Footsteps"],
  ["clown-laughter", "Clown Laughter"],
  ["whispering", "Whispering"],
  ["door-pounding", "Door Pounding"],
  ["factory-scare", "Factory Scare Sound"],
  ["scream", "Scream"],
  ["rushing-scare", "Rushing Scare"],
  ["jumpscare-hit", "Jumpscare Hit"],
  ["knocking", "Knocking"],
];

const commands: Command[] = [
  ...visualDefinitions.map(([code, name]) =>
    command(`scare/${code}`, name, `Show the ${name.toLowerCase()} jumpscare in front of the player.`, "Jumpscares", [
      duration(5, 2),
      volume(),
    ]),
  ),
  command(
    "scare/factory-blackout",
    "Factory Blackout",
    "Black out the room and trigger the factory scare.",
    "Jumpscares",
    [duration(5, 2), volume()],
  ),
  command("scare/random", "Random Jumpscare", "Trigger one random jumpscare immediately.", "Jumpscares", [
    duration(5, 2),
    volume(),
  ]),
  command(
    "scare/random-delayed",
    "Delayed Random Jumpscare",
    "Trigger one random jumpscare after an unpredictable delay.",
    "Jumpscares",
    [...delayed(), duration(5, 2), volume()],
  ),
  ...soundDefinitions.map(([code, name]) =>
    command(`sound/${code}`, name, `Play the game's ${name.toLowerCase()} sound.`, "Sounds", [volume()]),
  ),
  command("sound/random", "Random Scary Sound", "Play one random scary sound immediately.", "Sounds", [volume()]),
  command(
    "sound/random-delayed",
    "Delayed Random Sound",
    "Play one random scary sound after an unpredictable delay.",
    "Sounds",
    [...delayed(), volume()],
  ),
  command(
    "balance/reverse-controls",
    "Reverse Controls",
    "Reverse the cake board's left and right controls.",
    "Cake & Controls",
    [duration()],
  ),
  command("board/nudge-left", "Nudge Cake Left", "Nudge or fully tilt the cake board to the left.", "Cake & Controls", [
    nudgeStrength(),
  ]),
  command(
    "board/nudge-right",
    "Nudge Cake Right",
    "Nudge or fully tilt the cake board to the right.",
    "Cake & Controls",
    [nudgeStrength()],
  ),
  command("cake/rescue", "Rescue Cake", "Catch and level the cake before it falls.", "Cake & Controls"),
  command("player/light-out", "Lights Out", "Turn the player's carried lights off temporarily.", "Player", [
    duration(),
  ]),
  command("player/failing-light", "Failing Light", "Make the player's light flicker unpredictably.", "Player", [
    duration(),
    numberField("frequency", "Flicker frequency", 1.5, 0.5, 3, 0.1),
  ]),
  command("player/panic-run", "Panic Run", "Force the player into a frantic run temporarily.", "Player", [
    duration(15),
  ]),
  command("enemy/notice-player", "Enemy Notices You", "Alert a nearby supported enemy to the player.", "Enemy"),
  command(
    "enemy/lose-player",
    "Enemy Loses You",
    "Make a nearby supported enemy lose the player temporarily.",
    "Enemy",
    [duration(10, 4)],
  ),
  command("screen/upside-down", "Upside Down Screen", "Turn the game view upside down temporarily.", "Screen Effects", [
    duration(),
  ]),
  command("screen/spin", "Spinning Screen", "Continuously spin the game view temporarily.", "Screen Effects", [
    duration(),
    numberField("speed", "Spin speed", 90, 15, 360, 15, "degrees/sec"),
  ]),
  command("screen/darkness", "Dark Screen", "Darken the game view by an adjustable amount.", "Screen Effects", [
    numberField("darkness", "Darkness", 60, 0, 100, 5, "%"),
    duration(),
  ]),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "dont-drop-the-cake",
  gameId: "game-dont-drop-the-cake",
  name: "Don't Drop The Cake",
  engine: "unreal",
  steamAppId: "3160640",
  mod: {
    port: 6110,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    sourceDir: "games/unreal/Dont-Drop-The-Cake",
    handlerSources: ["scare", "sound", "balance", "board", "player", "cake", "enemy", "screen"].map(source),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    detector: "steam:3160640",
    ipcChannels: ["dont-drop-the-cake:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6110,
    binariesPath: "BalanceHorror/Binaries/Win64",
    exeName: "BalanceHorror-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  commands,
};

export default manifest;
