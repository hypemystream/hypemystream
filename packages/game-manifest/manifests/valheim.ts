import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Valheim (Steam 892970, Unity 6000.0 Mono / BepInExPack_Valheim 5.4.2351, game 1.0.20).
// Design brief: games/unity/Valheim/docs/event-design.md.
//
// One command per effect — every code reads on its own (`mob/troll`, `raid/jotuns`, `player/burn`,
// `world/blizzard`, `world/midnight`). The tables below mirror the mod's (EffectModule.Mobs/Player/World.cs);
// verify-game T2 matches each code against the mod's table entry, so the two can't drift.
//
// Every effect calls the game directly — never a console command. Valheim 1.0 refuses cheat commands on a
// never-cheated character, and running one permanently marks the character as cheated.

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

const duration = (defaultSeconds: number, minimum: number, maximum: number): Field => ({
  name: "duration",
  label: "Duration",
  type: "number",
  defaultValue: String(defaultSeconds),
  exampleValue: String(Math.min(maximum, defaultSeconds * 2)),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "s" },
});

const countField: Field = {
  name: "count",
  label: "How many",
  type: "number",
  defaultValue: "1",
  exampleValue: "1",
  minimum: 1,
  maximum: 5,
  step: 1,
  ui: { control: "slider" },
};

const percentField: Field = {
  name: "percent",
  label: "Damage",
  type: "number",
  defaultValue: "30",
  exampleValue: "60",
  minimum: 5,
  maximum: 90,
  step: 5,
  ui: { control: "slider", suffix: "% of max HP" },
};

function design(intent: Design["intent"], intensity: Design["intensity"], viewerFacing: string): Design {
  return { intent, intensity, viewerFacing, streamerSensitive: false };
}

// A credited miss (a raid already running, a joined client, the gifted-creature cap…) counts as handled.
const missed = (code: string) => `(after.missed["${code}"] || 0) > (before.missed["${code}"] || 0)`;
const live = (key: string) => `(after.effects["${key}"] || 0) > 0`;

function stateDiff(assert: string, settleMs = 1200): Verify {
  return { kind: "state-diff", settleMs, assert: `after.ready === true && (${assert})` };
}

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  commandDesign: Design,
): Command => ({
  code,
  name,
  description,
  category,
  fields: [...fields, attributionField],
  enabled: true,
  verify,
  design: commandDesign,
});

const CREATURES = "Creatures";
const RAIDS = "Raids";
const PLAYER = "Player";
const STATUS = "Status Effects";
const WEATHER = "Weather";
const TIME = "Time of Day";
const SCREEN = "Screen";
const CONTROLS = "Controls";
const WORLD = "World";

// ── Creatures: one command per creature ──────────────────────────────────────────

type Biome = "Meadows" | "Black Forest" | "Swamp" | "Mountain" | "Plains" | "Mistlands" | "Ashlands" | "Deep North";

const SPAWN_RULES =
  "spawns 1–5 of them 8–10 m in front of the streamer. Gifted creatures leave after 3 minutes; at most 15 roam at once.";

const creatureDescription = (biome: Biome | "harmless") =>
  biome === "harmless"
    ? `A harmless critter: ${SPAWN_RULES}`
    : `${biome === "Ashlands" ? "An" : "A"} ${biome} creature — pick one that matches the streamer's progress: ${SPAWN_RULES}`;

// slug → [display name, biome tier]. Mirrors EffectModule.Mobs.cs Creatures.
const CREATURE_TABLE: [slug: string, name: string, biome: Biome | "harmless"][] = [
  ["boar", "Boar", "Meadows"],
  ["neck", "Neck", "Meadows"],
  ["deer", "Deer", "harmless"],
  ["hen", "Hen", "harmless"],
  ["greydwarf", "Greydwarf", "Black Forest"],
  ["greydwarf_brute", "Greydwarf Brute", "Black Forest"],
  ["greydwarf_shaman", "Greydwarf Shaman", "Black Forest"],
  ["skeleton", "Skeleton", "Black Forest"],
  ["troll", "Troll", "Black Forest"],
  ["bear", "Bear", "Black Forest"],
  ["draugr", "Draugr", "Swamp"],
  ["blob", "Blob", "Swamp"],
  ["wolf", "Wolf", "Mountain"],
  ["fenring", "Fenring", "Mountain"],
  ["deathsquito", "Deathsquito", "Plains"],
  ["fuling", "Fuling", "Plains"],
  ["fuling_berserker", "Fuling Berserker", "Plains"],
  ["seeker", "Seeker", "Mistlands"],
  ["gjall", "Gjall", "Mistlands"],
  ["dvergr_mage", "Dvergr Mage", "Mistlands"],
  ["charred_warrior", "Charred Warrior", "Ashlands"],
  ["krigen", "Krigen", "Deep North"],
];

const creatureCommands: Command[] = CREATURE_TABLE.map(([slug, name, biome]) =>
  command(
    `mob/${slug}`,
    `Spawn ${name}`,
    creatureDescription(biome),
    CREATURES,
    [countField],
    stateDiff(`after.mobs.spawnedTotal > before.mobs.spawnedTotal || ${missed(`mob/${slug}`)}`, 1500),
    design(
      biome === "harmless" ? "chaos" : "hinder",
      biome === "harmless" ? "low" : "medium",
      `A ${name} wearing the gifter's name charges out of the treeline at the streamer.`,
    ),
  ),
);

// ── Raids: one command per raid ──────────────────────────────────────────────────

const raidDescription = (biome: Biome) =>
  `One of Valheim's own ${biome} raids, with its banner, music and waves. Only works when the streamer hosts the world; one raid at a time.`;

// slug → [display name, biome tier, RandomEvent id]. Mirrors EffectModule.Mobs.cs Raids.
const RAID_TABLE: [slug: string, name: string, biome: Biome, eventId: string][] = [
  ["eikthyr", "Eikthyr's Herd", "Meadows", "army_eikthyr"],
  ["the_elder", "The Forest Is Moving", "Black Forest", "army_theelder"],
  ["trolls", "Troll Attack", "Black Forest", "foresttrolls"],
  ["skeletons", "Skeleton Surprise", "Black Forest", "skeletons"],
  ["blobs", "Swamp Blobs", "Swamp", "blobs"],
  ["surtlings", "Surtlings", "Swamp", "surtlings"],
  ["wolves", "Wolf Hunt", "Mountain", "wolves"],
  ["bats", "Bats", "Mountain", "bats"],
  ["fulings", "Fuling Horde", "Plains", "army_goblin"],
  ["seekers", "Seekers", "Mistlands", "army_seekers"],
  ["charred", "Charred Army", "Ashlands", "army_charred"],
  ["jotuns", "Jotun Invasion", "Deep North", "army_jotuns"],
];

const raidCommands: Command[] = RAID_TABLE.map(([slug, name, biome, eventId]) =>
  command(
    `raid/${slug}`,
    `Raid: ${name}`,
    raidDescription(biome),
    RAIDS,
    [],
    stateDiff(`after.mobs.raid === "${eventId}" || ${missed(`raid/${slug}`)}`, 2000),
    design("chaos", "high", `The "${name}" raid banner drops and waves of creatures close in on the streamer.`),
  ),
);

// ── Status effects: one command per effect ───────────────────────────────────────

// slug → [name, description, ObjectDB id, intent]. Mirrors EffectModule.Player.cs Statuses.
const STATUS_TABLE: [slug: string, name: string, description: string, id: string, intent: Design["intent"]][] = [
  ["burn", "Set on Fire", "The streamer catches fire and burns for a fifth of their max health.", "Burning", "hinder"],
  ["poison", "Poison", "Poisons the streamer for a fifth of their max health over time.", "Poison", "hinder"],
  ["freeze", "Freeze", "Frost slows the streamer right down for a while.", "Frost", "hinder"],
  ["soak", "Soak", "The streamer is soaked — wet, slower stamina regen.", "Wet", "hinder"],
  ["slime", "Slime", "Covers the streamer in slime.", "Slimed", "hinder"],
  ["tar", "Tar", "Covers the streamer in sticky tar — slower movement.", "Tared", "hinder"],
  ["puke", "Throw Up", "The streamer throws up their dinner — the food bar empties.", "Puke", "hinder"],
  ["root", "Root in Place", "The streamer is rooted to the spot and can't walk for a while.", "Immobilized", "hinder"],
  ["rest", "Well Rested", "Gives the streamer the Rested buff.", "Rested", "help"],
];

const statusCommands: Command[] = STATUS_TABLE.map(([slug, name, description, id, intent]) =>
  command(
    `player/${slug}`,
    name,
    description,
    STATUS,
    [duration(15, 5, 60)],
    stateDiff(`after.player.statuses.includes("${id}") || ${missed(`player/${slug}`)}`),
    design(intent, "medium", `The ${name.toLowerCase()} status icon appears and the effect hits the streamer.`),
  ),
);

// ── Weather: one command per weather ─────────────────────────────────────────────

// slug → [name, description, EnvSetup id]. Mirrors EffectModule.World.cs Weathers.
const WEATHER_TABLE: [slug: string, name: string, description: string, id: string][] = [
  ["thunderstorm", "Thunderstorm", "A thunderstorm rolls in over the streamer — they get wet.", "ThunderStorm"],
  ["rain", "Rain", "It starts raining on the streamer — they get wet.", "Rain"],
  ["fog", "Fog", "Thick fog rolls in around the streamer.", "Misty"],
  ["snow", "Snow", "It starts snowing — the streamer gets cold.", "Snow"],
  ["blizzard", "Blizzard", "A blizzard hits — the streamer starts freezing.", "SnowStorm"],
  [
    "twilight_storm",
    "Twilight Storm",
    "The Deep North's twilight storm — the streamer starts freezing.",
    "Twilight_SnowStorm",
  ],
  ["clear_skies", "Clear Skies", "Clears the sky around the streamer.", "Clear"],
];

const WEATHER_RULE =
  " Lasts a minute; a new weather gift replaces the current one, the same weather again adds a minute.";

const weatherCommands: Command[] = WEATHER_TABLE.map(([slug, name, description, id]) =>
  command(
    `world/${slug}`,
    name,
    description + WEATHER_RULE,
    WEATHER,
    [],
    stateDiff(`after.world.forcedWeather === "${id}"`, 1500),
    design("chaos", "low", `The sky turns: ${name.toLowerCase()} over the streamer.`),
  ),
);

// ── Time of day: one command per target ──────────────────────────────────────────

// slug → [name, the sky's rescaled day fraction]. Mirrors EffectModule.World.cs Times.
const TIME_TABLE: [slug: string, name: string, shown: number][] = [
  ["dawn", "Skip to Dawn", 0.26],
  ["noon", "Skip to Noon", 0.5],
  ["dusk", "Skip to Dusk", 0.74],
  ["midnight", "Skip to Midnight", 0],
];

const TIME_RULE =
  "Skips the world clock forward (night brings night creatures). Only works when the streamer hosts the world.";

const timeCommands: Command[] = TIME_TABLE.map(([slug, name, shown]) =>
  command(
    `world/${slug}`,
    name,
    TIME_RULE,
    TIME,
    [],
    stateDiff(
      `${missed(`world/${slug}`)} || Math.min(Math.abs(after.world.timeOfDay - ${shown}), 1 - Math.abs(after.world.timeOfDay - ${shown})) < 0.05`,
      1500,
    ),
    design("chaos", "medium", `The sky snaps to ${slug} around the streamer.`),
  ),
);

// ── Player + screen ──────────────────────────────────────────────────────────────

const playerCommands: Command[] = [
  command(
    "player/heal",
    "Heal",
    "Restores the streamer to full health.",
    PLAYER,
    [],
    // Rose, or was already full (Freezing and poison keep draining during the settle window, so "full after" is too strict).
    stateDiff("after.player.health > before.player.health || before.player.health >= before.player.maxHealth - 0.5"),
    design("help", "low", "The health bar refills in the middle of a fight."),
  ),
  command(
    "player/hurt",
    "Hurt",
    "Takes a share of the streamer's max health. Never lethal on its own: it stops at 1 HP. Blocked by god mode.",
    PLAYER,
    [percentField],
    stateDiff(`after.player.health < before.player.health || ${missed("player/hurt")}`),
    design("hinder", "medium", "A hit flashes and the health bar drops."),
  ),
  command(
    "player/god",
    "God Mode",
    "The streamer takes no damage for a while. Another gift extends it.",
    PLAYER,
    [duration(20, 5, 60)],
    stateDiff(`after.player.god === true && ${live("player/god")}`),
    design("help", "medium", "Hits land but the health bar doesn't move."),
  ),
];

const screenCommands: Command[] = [
  command(
    "screen/drunk",
    "Too Much Mead",
    "The camera sways and rolls slowly for a while. Another gift extends it. No flashing.",
    SCREEN,
    [duration(20, 5, 60)],
    stateDiff(live("screen/drunk")),
    design("hinder", "low", "The streamer's view lurches like they've had one horn of mead too many."),
  ),
  command(
    "screen/shake",
    "Earthquake",
    "The camera shakes for a few seconds, like a Troll stomping past. Another gift extends it.",
    SCREEN,
    [duration(6, 2, 20)],
    stateDiff(live("screen/shake")),
    design("hinder", "low", "The whole view rattles."),
  ),
  command(
    "screen/zoom_in",
    "Eagle Eye",
    "The view zooms right in like a spyglass for a while. Another gift extends it.",
    SCREEN,
    [duration(15, 5, 60)],
    stateDiff(live("screen/zoom_in")),
    design("hinder", "low", "The streamer's view tunnels in until they can barely see around them."),
  ),
  command(
    "screen/zoom_out",
    "Fish-Eye",
    "The view stretches out into a wide fish-eye for a while. Another gift extends it.",
    SCREEN,
    [duration(15, 5, 60)],
    stateDiff(live("screen/zoom_out")),
    design("hinder", "low", "The whole world bends into a fish-eye lens."),
  ),
  command(
    "screen/upside_down",
    "Upside Down",
    "The camera rolls over and stays upside down for a while. Another gift extends it.",
    SCREEN,
    [duration(10, 5, 60)],
    stateDiff(live("screen/upside_down")),
    design("hinder", "medium", "The streamer's view flips upside down mid-fight."),
  ),
  command(
    "screen/mirror",
    "Mirror World",
    "The picture flips left to right for a while. Another gift extends it.",
    SCREEN,
    [duration(15, 5, 60)],
    stateDiff(live("screen/mirror")),
    design("hinder", "medium", "Everything is suddenly mirrored left to right."),
  ),
];

const controlCommands: Command[] = [
  command(
    "controls/reverse",
    "Reverse Controls",
    "Movement is reversed for a while: forward walks back, left goes right. Another gift extends it.",
    CONTROLS,
    [duration(15, 5, 60)],
    stateDiff(live("controls/reverse")),
    design("hinder", "medium", "The streamer tries to run away and walks straight back in."),
  ),
  command(
    "controls/twitchy_aim",
    "Twitchy Aim",
    "Mouse look becomes four times as sensitive for a while. Another gift extends it.",
    CONTROLS,
    [duration(15, 5, 60)],
    stateDiff(live("controls/twitchy_aim")),
    design("hinder", "low", "The camera whips around at the slightest mouse movement."),
  ),
];

const worldCommands: Command[] = [
  command(
    "world/slow_motion",
    "Slow Motion",
    "The whole game runs at half speed for a few seconds. Only works in a solo world.",
    WORLD,
    [duration(10, 3, 30)],
    stateDiff(`${live("world/slow_motion")} || ${missed("world/slow_motion")}`),
    design("chaos", "medium", "Everything — the streamer, the creatures, the arrows — slows to a crawl."),
  ),
  command(
    "world/fast_forward",
    "Fast Forward",
    "The whole game runs at nearly double speed for a few seconds. Only works in a solo world.",
    WORLD,
    [duration(10, 3, 30)],
    stateDiff(`${live("world/fast_forward")} || ${missed("world/fast_forward")}`),
    design("chaos", "medium", "The world goes into fast-forward around the streamer."),
  ),
];

const nearbyCommands: Command[] = [
  command(
    "mob/tame_nearby",
    "Tame Nearby",
    "Instantly tames every wild tameable creature (boars, wolves, lox…) within 25 m of the streamer and names them after the gifter.",
    CREATURES,
    [],
    stateDiff(`after.mobs.tamedTotal > before.mobs.tamedTotal || ${missed("mob/tame_nearby")}`),
    design("help", "medium", "Hearts pop over the boars around the streamer — they're friends now."),
  ),
  command(
    "mob/smite_nearby",
    "Smite Nearby",
    "Strikes down every hostile creature (not bosses) within 25 m of the streamer.",
    CREATURES,
    [],
    stateDiff(`after.mobs.smittenTotal > before.mobs.smittenTotal || ${missed("mob/smite_nearby")}`),
    design("help", "high", "Every enemy around the streamer drops at once."),
  ),
];

const commands: Command[] = [
  ...creatureCommands,
  ...nearbyCommands,
  ...raidCommands,
  ...playerCommands,
  ...statusCommands,
  ...weatherCommands,
  ...timeCommands,
  ...worldCommands,
  ...screenCommands,
  ...controlCommands,
];

// verify-game T2: every code must have its handler — a literal Register(...) or a table entry in the mod.
const MOD = "games/unity/Valheim/src/EmbeddedServer.Mod";
const handlerSources = [
  { path: `${MOD}/EffectModule.Mobs.cs`, prefix: "mob/", pattern: 'Creature\\("mob/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.Mobs.cs`, prefix: "raid/", pattern: 'Raid\\("raid/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.Player.cs`, prefix: "player/", pattern: 'Status\\("player/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.World.cs`, prefix: "world/", pattern: 'Weather\\("world/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.World.cs`, prefix: "world/", pattern: 'TimeOfDay\\("world/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.cs`, prefix: "screen/", pattern: 'Register\\("screen/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.cs`, prefix: "controls/", pattern: 'Register\\("controls/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.Mobs.cs`, prefix: "mob/", pattern: 'Register\\("mob/([a-z_]+)"' },
  { path: `${MOD}/EffectModule.World.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z_]+)"' },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "valheim",
  gameId: "game-valheim",
  name: "Valheim",
  engine: "unity",
  steamAppId: "892970",
  mod: {
    stagingAutopublish: true,
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources,
  },
  // BepInEx plugin: we own the EmbeddedServer plugin folder under BepInEx/plugins and ship the shared
  // BepInEx runtime (BepInExPack_Valheim) alongside it.
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:892970",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
