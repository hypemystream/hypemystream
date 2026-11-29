import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// CRACK (Steam 4312190, Rafoli; Unity 6000.3 Mono / BepInEx 5, Mirror). Mine a giant living egg at Hatch Corp.
// Design brief: games/unity/CRACK/docs/event-design.md. Commands land here only once their handler is real and
// verified in-game; every one runs only in a game this player hosts (Solo, or a lobby they created).

// Every command credits its gifter on the mod's HUD feed; timed ones also on their countdown chip.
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

const seconds = (value: number, minimum: number, maximum: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(value),
  exampleValue: String(value),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const amount = (label: string, value: number, minimum: number, maximum: number, suffix: string): Field => ({
  name: "amount",
  label,
  type: "number",
  defaultValue: String(value),
  exampleValue: String(value),
  minimum,
  maximum,
  step: 1,
  ui: { control: "input", suffix },
});

const autoSell: Field = {
  name: "autoSell",
  label: "Auto-sell the shell",
  type: "boolean",
  defaultValue: "true",
  exampleValue: "true",
};

const paintStyle: Field = {
  name: "style",
  label: "Paint",
  type: "select",
  defaultValue: "random",
  exampleValue: "rainbow",
  options: [
    { label: "Random", value: "random" },
    { label: "Rainbow", value: "rainbow" },
    { label: "Gold", value: "gold" },
    { label: "Zebra", value: "zebra" },
    { label: "Polka dots", value: "polka" },
    { label: "Pumpkin", value: "pumpkin" },
  ],
  ui: { control: "select" },
};

const multiplier: Field = {
  name: "multiplier",
  label: "Price multiplier",
  type: "number",
  defaultValue: "2",
  exampleValue: "2",
  minimum: 1.25,
  maximum: 5,
  step: 0.25,
  ui: { control: "slider", suffix: "×" },
};

const state = (assert: string, settleMs = 600): Verify => ({ kind: "state-diff", settleMs, assert });
// A timed gift is live once its timer is running in /api/state.
const timer = (code: string, settleMs = 600): Verify => state(`(after.timers["${code}"] || 0) > 0`, settleMs);
// Queued commands: the gift either landed (the effect assert) or joined its channel's queue to land when it can.
const queued = (code: string) =>
  `((after.commands["${code}"] || {}).queued || 0) > ((before.commands["${code}"] || {}).queued || 0)`;
const ranOrQueued = (code: string, assert: string, settleMs = 600): Verify =>
  state(`(${assert}) || ${queued(code)}`, settleMs);

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const SHELL = "Shell";
const EGG = "Egg";
const HAZARDS = "Hazards";
const LAB = "Lab";
const TOOLS = "Tools";
const JAIL = "Jail";
const SCREEN = "Screen";
const MONEY = "Money";
const BOOSTS = "Boosts";

const commands: Command[] = [
  command(
    "shell/add",
    "Shell Drop",
    "Break shell pieces off the egg where the streamer is working. With auto-sell on they're sold the moment they land.",
    SHELL,
    [amount("Pieces", 5, 1, 200, "pieces"), autoSell],
    state("after.gifts.peels > before.gifts.peels", 2500),
    {
      intent: "help",
      intensity: "low",
      viewerFacing:
        "Shell cracks off the egg and clatters to the floor; with auto-sell, cash pops in credited to the gifter.",
      streamerSensitive: false,
    },
  ),
  command(
    "shell/remove",
    "Shell Thief",
    "Make the loose shell pieces nearest the streamer vanish before they can be scooped up and sold.",
    SHELL,
    [amount("Pieces", 5, 1, 50, "pieces")],
    state("after.gifts.removed > before.gifts.removed || before.shell.looseShells === 0"),
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "The shell on the floor disappears right in front of the streamer.",
      streamerSensitive: false,
    },
  ),
  command(
    "shell/sell_loose",
    "Sell Loose Shells",
    "Scoop up the loose shell pieces nearest the streamer and pay for them on the spot, credited to the gifter.",
    SHELL,
    [amount("Pieces", 20, 1, 200, "pieces")],
    state("after.gifts.looseSold > before.gifts.looseSold || before.shell.looseShells === 0"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The shell on the floor vanishes and a 'Loose shell sold' cash popup names the gifter.",
      streamerSensitive: false,
    },
  ),
  command(
    "shell/crack",
    "Crack the Shell",
    "Spread cracks across the egg like pickaxe hits, without breaking anything off.",
    SHELL,
    [amount("Hits", 9, 1, 60, "hits")],
    state("after.gifts.crackHits > before.gifts.crackHits", 2000),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "Crack lines race across the egg's shell where the streamer is facing.",
      streamerSensitive: false,
    },
  ),
  command(
    "shell/uncrack",
    "Shell Regrowth",
    "The egg heals the patch the streamer is working on: cracks and holes seal back into whole shell.",
    SHELL,
    [],
    state("after.gifts.heals > before.gifts.heals || before.shell.operations === 0", 1500),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The hole the streamer just dug seals itself shut and the cracks vanish.",
      streamerSensitive: false,
    },
  ),
  command(
    "hazard/dynamite",
    "Dynamite",
    "A lit stick of dynamite lands at the streamer's feet with the gifter's name on it. Five-second fuse; at most three at once, extras queue.",
    HAZARDS,
    [],
    ranOrQueued("hazard/dynamite", "after.hazard.dynamiteSpawned > before.hazard.dynamiteSpawned"),
    {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "A fizzing stick drops in front of the streamer; they run or get blown off their feet.",
      streamerSensitive: false,
    },
  ),
  command(
    "egg/calm",
    "Sedate the Egg",
    "Halve the egg's agitation: its breathing slows and the hazard meter drops.",
    EGG,
    [],
    state("after.egg.agitation < before.egg.agitation || before.egg.agitation < 1"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The agitation gauge falls and the egg's breathing settles.",
      streamerSensitive: false,
    },
  ),
  command(
    "egg/anger",
    "Poke the Egg",
    "Raise the egg's agitation. When the meter fills, the egg sets off one of its own hazards.",
    EGG,
    [amount("Agitation", 25, 5, 100, "%")],
    ranOrQueued("egg/anger", "after.egg.agitation > before.egg.agitation"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The agitation gauge jumps and the egg breathes faster.",
      streamerSensitive: false,
    },
  ),
  command(
    "egg/mystery_egg",
    "Mystery Egg",
    "Drop a mini yolk sack in front of the streamer. Crack it open for random loot.",
    EGG,
    [],
    state("after.hazard.mysteryEggs > before.hazard.mysteryEggs"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A pulsing red sack lands at the streamer's feet, tagged with the gifter's name.",
      streamerSensitive: false,
    },
  ),
  command(
    "egg/paint",
    "Paint the Egg",
    "Reskin the whole egg for a while: rainbow, gold, zebra, polka dots or pumpkin.",
    EGG,
    [paintStyle, seconds(60, 10, 600)],
    timer("egg/paint"),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The giant egg turns rainbow, gold or zebra-striped; a countdown shows who painted it.",
      streamerSensitive: false,
    },
  ),
  command(
    "economy/price_surge",
    "Price Surge",
    "Shell sells for a multiple of its price for a while.",
    SHELL,
    [multiplier, seconds(60, 10, 600)],
    ranOrQueued("economy/price_surge", `(after.timers["economy/price_surge"] || 0) > 0`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A Shell Price x2 countdown appears; every sale pays double.",
      streamerSensitive: false,
    },
  ),
  command(
    "tool/shatter",
    "Shatter Tool",
    "The tool in the streamer's hands breaks on the spot. Empty hands: the next tool they pick up breaks.",
    TOOLS,
    [],
    ranOrQueued("tool/shatter", "after.tool.shattered > before.tool.shattered"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The pickaxe or chisel shatters mid-swing.",
      streamerSensitive: false,
    },
  ),
  command(
    "tool/repair",
    "Repair Tool",
    "Restore the tool in the streamer's hands to full durability.",
    TOOLS,
    [],
    state(
      'after.tool.repaired > before.tool.repaired || before.tool.held === "" || before.tool.durability < 0 || before.tool.durability >= before.tool.maxDurability',
    ),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The tool's durability bar snaps back to full.",
      streamerSensitive: false,
    },
  ),
  command(
    "lab/lights_out",
    "Lights Out",
    "Cut the lab's power: only the emergency signs stay lit.",
    LAB,
    [seconds(30, 5, 300)],
    timer("lab/lights_out"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The lab drops into darkness with red emergency lighting.",
      streamerSensitive: false,
    },
  ),
  command(
    "lab/flood",
    "Flood the Lab",
    "Water floods the lab floor, then drains when the timer ends.",
    LAB,
    [seconds(30, 5, 300)],
    state('(after.timers["lab/flood"] || 0) > 0 && after.lab.floodDepth > 0', 4000),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Teal water rises across the lab floor around the egg.",
      streamerSensitive: false,
    },
  ),
  command(
    "lab/false_alarm",
    "False Alarm",
    "Set off the lab's sirens and warning lights. Nothing is actually wrong.",
    LAB,
    [seconds(10, 3, 60)],
    ranOrQueued("lab/false_alarm", "after.lab.alarm === true"),
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "Sirens wail and the spinning warning lights come on.",
      streamerSensitive: false,
    },
  ),
  command(
    "lab/slam_doors",
    "Lockdown",
    "Every door in the facility slams shut and stays locked until the timer runs out.",
    LAB,
    [seconds(15, 5, 120)],
    state('(after.timers["lab/slam_doors"] || 0) > 0 && after.lab.lockdown === true'),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Garage doors slam down and nothing will open until the lockdown lifts.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/jail",
    "Jail Player",
    "Lock the streamer in a Hatch Corp containment cell. Repeats add time.",
    JAIL,
    [seconds(30, 5, 300)],
    state("after.jail.jailed === true && after.jail.remaining > 0"),
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing:
        "A barred cell with a flashing beacon drops around the streamer; a countdown card shows the sentence.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/jail_reduce",
    "Early Parole",
    "Cut time off the streamer's containment sentence. Cutting it all frees them.",
    JAIL,
    [seconds(10, 1, 300)],
    state("after.jail.remaining < before.jail.remaining || before.jail.jailed === false"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The containment countdown drops; at zero the cell opens.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/jailbreak",
    "Jailbreak",
    "Break the streamer out of containment right now.",
    JAIL,
    [],
    state("after.jail.jailed === false"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The containment cell vanishes and the streamer walks free.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/upside_down",
    "Upside Down",
    "Flip the streamer's view upside down. Screen effects take turns: a second one queues until this ends.",
    SCREEN,
    [seconds(20, 5, 120)],
    ranOrQueued("camera/upside_down", `(after.timers["camera/upside_down"] || 0) > 0`),
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The whole view rolls over and the streamer has to work the egg upside down.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/spin",
    "Screen Spin",
    "The streamer's view slowly rolls round and round.",
    SCREEN,
    [seconds(15, 5, 120)],
    ranOrQueued("camera/spin", `(after.timers["camera/spin"] || 0) > 0`),
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The view keeps rolling in a slow circle while the HUD stays upright.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/drunk",
    "Drunk Cam",
    "The streamer's view sways and lurches like they've had one too many.",
    SCREEN,
    [seconds(20, 5, 120)],
    ranOrQueued("camera/drunk", `(after.timers["camera/drunk"] || 0) > 0`),
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "The camera wobbles and leans from side to side.",
      streamerSensitive: false,
    },
  ),
  command(
    "camera/fisheye",
    "Fisheye",
    "Stretch the streamer's view into an extreme wide-angle fisheye.",
    SCREEN,
    [seconds(20, 5, 120)],
    ranOrQueued("camera/fisheye", `(after.timers["camera/fisheye"] || 0) > 0`),
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "Everything bulges into a huge wide-angle view.",
      streamerSensitive: false,
    },
  ),
  command(
    "money/add",
    "Cash Bonus",
    "Pay the streamer a cash bonus, credited to the gifter on the money popup.",
    MONEY,
    [amount("Amount", 25, 1, 100000, "$")],
    state("after.world.balanceCents > before.world.balanceCents"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A '+$25 Bonus from <name>' popup and the balance goes up.",
      streamerSensitive: false,
    },
  ),
  command(
    "money/remove",
    "Pay Cut",
    "Fine the streamer. Never takes them below zero.",
    MONEY,
    [amount("Amount", 25, 1, 100000, "$")],
    state("after.world.balanceCents < before.world.balanceCents || before.world.balanceCents <= 0"),
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "A '-$25 Fined by <name>' popup and the balance drops.",
      streamerSensitive: false,
    },
  ),
  command(
    "boost/speed",
    "Speed Boost",
    "The streamer runs much faster for a while, using the game's own sprint pill. Boosts take turns: a different one queues until this ends.",
    BOOSTS,
    [seconds(30, 5, 300)],
    ranOrQueued("boost/speed", `(after.timers["boost/speed"] || 0) > 0`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The pill icon and timer pop up and the streamer zooms around the lab.",
      streamerSensitive: false,
    },
  ),
  command(
    "boost/jump",
    "Super Jump",
    "The streamer jumps much higher for a while, with no fall damage, using the game's own jump pill.",
    BOOSTS,
    [seconds(30, 5, 300)],
    ranOrQueued("boost/jump", `(after.timers["boost/jump"] || 0) > 0`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The pill icon and timer pop up and every jump launches the streamer into the air.",
      streamerSensitive: false,
    },
  ),
  command(
    "boost/fast_swings",
    "Fast Swings",
    "The streamer's tools swing twice as fast for a while, so the shell comes off quicker. Uses the game's own swing pill.",
    BOOSTS,
    [seconds(30, 5, 300)],
    ranOrQueued("boost/fast_swings", `(after.timers["boost/fast_swings"] || 0) > 0`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The pill icon and timer pop up and the pickaxe hammers the egg at double speed.",
      streamerSensitive: false,
    },
  ),
];

// Each family registers in its own file; handlerSources maps prefix -> file for verify-game T2.
const handlerFiles: [family: string, file: string][] = [
  ["shell", "ShellCommands.cs"],
  ["egg", "EggCommands.cs"],
  ["egg", "HazardCommands.cs"],
  ["hazard", "HazardCommands.cs"],
  ["economy", "ToolCommands.cs"],
  ["tool", "ToolCommands.cs"],
  ["lab", "LabCommands.cs"],
  ["player", "Jail.cs"],
  ["camera", "CameraCommands.cs"],
  ["money", "CameraCommands.cs"],
  ["boost", "BoostCommands.cs"],
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "crack",
  gameId: "game-crack",
  name: "CRACK",
  engine: "unity",
  steamAppId: "4312190",
  mod: {
    stagingAutopublish: true,
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6143,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: handlerFiles.map(([family, file]) => ({
      path: `games/unity/CRACK/src/EmbeddedServer.Mod/${file}`,
      prefix: `${family}/`,
      pattern: `Command\\("${family}/([a-z_]+)"`,
    })),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4312190",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
