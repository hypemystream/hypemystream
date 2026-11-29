import type { Command, Field, GameManifest } from "../src/schema";

/**
 * Minecraft - Survival (v2): a Minecraft local game. It runs on the private Paper 26.3 server the desktop app hosts
 * on the streamer's own PC (one streamer, the world persists) as a plugin built on HMS core (games/minecraft/core),
 * with no custom map: the server generates a normal survival world. The spec is
 * docs/plans/minecraft-survival-v2-events.md (184 events in 17 categories).
 *
 * This manifest is the contract with the plugin (games/minecraft/survival): command codes are
 * `survival/<command>`, the plugin answers `hms survival/<command> {json}`, and field names are the params
 * SurvivalPlugin reads. Select option values are lower snake_case strings (areas and distances are plain numbers
 * of blocks, e.g. "5" = a 5×5 area); booleans arrive as "true"/"false"; durations are seconds. The same concept
 * always uses the same field name (count, armor, weapon, enchanted, baby, size, where, name, duration, strength,
 * area, radius, ...). Every gift-spawned mob, TNT and creeper carries `name` (default "{nickname}", swapped for the
 * gifter's name by the desktop; empty = no name tag).
 *
 * The 59 old `survival:*` codes (the archived v1 plugin) are gone: gift mappings to them stop firing and streamers
 * re-map to the new codes.
 */

const VERIFY = {
  kind: "none",
  reason: "local game: smoke-tested over RCON on a Paper 26.3 dev server (games/minecraft/survival)",
} as const;

// ---------------------------------------------------------------- field helpers

function num(name: string, label: string, min: number, max: number, defaultValue: number, suffix?: string): Field {
  return {
    name,
    label,
    type: "number",
    defaultValue: String(defaultValue),
    minimum: min,
    maximum: max,
    step: 1,
    ui: suffix ? { control: "slider", suffix } : { control: "slider" },
  };
}

function select(
  name: string,
  label: string,
  defaultValue: string,
  options: [string, string][],
  control: "select" | "segmented" = "select",
): Field {
  return {
    name,
    label,
    type: "select",
    defaultValue,
    options: options.map(([value, optionLabel]) => ({ label: optionLabel, value })),
    ui: { control },
  };
}

function bool(name: string, label: string, defaultValue = false): Field {
  return { name, label, type: "boolean", defaultValue: defaultValue ? "true" : "false" };
}

/** Seconds slider. `min` 0 is used only where the spec says 0 = permanent / stays. */
const duration = (min: number, max: number, defaultValue: number, label = "Duration"): Field =>
  num("duration", label, min, max, defaultValue, "seconds");

/** How many of a thing; mobs top out at 10 unless the spec says otherwise, items at 64. */
const count = (min: number, max: number, defaultValue: number, label = "Count"): Field =>
  num("count", label, min, max, defaultValue);

const radius = (min: number, max: number, defaultValue: number, label = "Radius"): Field =>
  num("radius", label, min, max, defaultValue, "blocks");

/** Gifter name shown above everything a gift spawns. */
const NAME: Field = { name: "name", label: "Name", type: "both", defaultValue: "{nickname}" };

const ARMOR_TIERS: [string, string][] = [
  ["none", "None"],
  ["leather", "Leather"],
  ["chainmail", "Chainmail"],
  ["iron", "Iron"],
  ["gold", "Gold"],
  ["diamond", "Diamond"],
  ["netherite", "Netherite"],
  ["random", "Random"],
];
const ARMOR = select("armor", "Armour", "none", ARMOR_TIERS);

const WEAPON = select("weapon", "Weapon", "none", [
  ["none", "None"],
  ["wooden_sword", "Wooden Sword"],
  ["stone_sword", "Stone Sword"],
  ["iron_sword", "Iron Sword"],
  ["gold_sword", "Gold Sword"],
  ["diamond_sword", "Diamond Sword"],
  ["netherite_sword", "Netherite Sword"],
  ["wooden_axe", "Wooden Axe"],
  ["stone_axe", "Stone Axe"],
  ["iron_axe", "Iron Axe"],
  ["gold_axe", "Gold Axe"],
  ["diamond_axe", "Diamond Axe"],
  ["netherite_axe", "Netherite Axe"],
  ["random", "Random"],
]);

const ENCHANTED = bool("enchanted", "Enchanted");
const BABY = bool("baby", "Baby");
const ANGRY = bool("angry", "Angry");
const CHARGED = bool("charged", "Charged");
const BREAK_BLOCKS = bool("breakBlocks", "Breaks blocks");

/** Mob size; health scales with size. */
const SIZE = select("size", "Mob size", "normal", [
  ["normal", "Normal"],
  ["tiny", "Tiny"],
  ["big", "Big"],
  ["giant", "Giant"],
]);

const WHERE = select(
  "where",
  "Spawn where",
  "near",
  [
    ["near", "Near"],
    ["behind", "Behind"],
    ["around", "Around"],
  ],
  "segmented",
);

const BOW_ENCHANT = select("bowEnchant", "Bow enchant", "none", [
  ["none", "None"],
  ["power", "Power"],
  ["punch", "Punch"],
  ["flame", "Flame"],
]);

const SLIME_SIZE = select("slimeSize", "Slime size", "small", [
  ["small", "Small"],
  ["medium", "Medium"],
  ["big", "Big"],
]);

const STRENGTH = num("strength", "Strength", 1, 5, 1);

/** Mob picked for Spawn Giant Mob / Spawn Tiny Mobs. */
const SIZED_MOB = select("mob", "Mob", "zombie", [
  ["zombie", "Zombie"],
  ["creeper", "Creeper"],
  ["spider", "Spider"],
  ["slime", "Slime"],
  ["random", "Random"],
]);

const ANIMAL = select("animal", "Animal", "random", [
  ["cow", "Cow"],
  ["pig", "Pig"],
  ["sheep", "Sheep"],
  ["chicken", "Chicken"],
  ["random", "Random"],
]);

const AXOLOTL_COLOUR = select("colour", "Colour", "random", [
  ["pink", "Pink"],
  ["brown", "Brown"],
  ["gold", "Gold"],
  ["cyan", "Cyan"],
  ["blue", "Blue"],
  ["random", "Random"],
]);

/** Brown is the only other panda colour; the rest are the vanilla personalities (they change the face). */
const PANDA_TYPE = select("panda", "Panda type", "random", [
  ["normal", "Normal"],
  ["brown", "Brown"],
  ["lazy", "Lazy"],
  ["playful", "Playful"],
  ["worried", "Worried"],
  ["sneezy", "Sneezy"],
  ["aggressive", "Aggressive"],
  ["random", "Random"],
]);

const ARMOR_MATERIAL = select("material", "Material", "iron", [
  ["leather", "Leather"],
  ["chainmail", "Chainmail"],
  ["iron", "Iron"],
  ["gold", "Gold"],
  ["diamond", "Diamond"],
  ["netherite", "Netherite"],
  ["random", "Random"],
]);

const TOOL_MATERIAL = select("material", "Material", "iron", [
  ["wooden", "Wooden"],
  ["stone", "Stone"],
  ["iron", "Iron"],
  ["gold", "Gold"],
  ["diamond", "Diamond"],
  ["netherite", "Netherite"],
  ["random", "Random"],
]);

const LEVELS = num("levels", "Levels", 1, 30, 5);
const STACKS = (max: number) => num("stacks", "Stacks", 1, max, 1);
const HEARTS = (max: number, defaultValue: number) => num("hearts", "Hearts", 1, max, defaultValue);
const POWER = num("power", "Power", 1, 6, 3);

/** Floors and traps: an N×N area under / around the player. */
const FLOOR_AREA = select("area", "Area", "3", [
  ["1", "1×1"],
  ["3", "3×3"],
  ["5", "5×5"],
  ["9", "9×9"],
  ["15", "15×15"],
]);

/** Rains: the N×N area around the player the rain falls on. */
const RAIN_AREA = select("area", "Area", "10", [
  ["5", "5×5"],
  ["10", "10×10"],
  ["20", "20×20"],
  ["30", "30×30"],
]);

/** Every rain: Count + Area + Duration (how long it keeps falling). Count 1 with a short duration = one drop. */
const RAIN = [count(1, 50, 10), RAIN_AREA, duration(1, 60, 10)];

const TREE_TYPES: [string, string][] = [
  ["oak", "Oak"],
  ["birch", "Birch"],
  ["spruce", "Spruce"],
  ["jungle", "Jungle"],
  ["acacia", "Acacia"],
  ["dark_oak", "Dark Oak"],
  ["cherry", "Cherry"],
  ["pale_oak", "Pale Oak"],
  ["mangrove", "Mangrove"],
  ["azalea", "Azalea"],
  ["random", "Random"],
];

/** Count (1–10 mobs) + Mob size + Spawn where, then the event's extras, then the gifter Name. */
const spawn = (...extras: Field[]): Field[] => [count(1, 10, 1), SIZE, WHERE, ...extras, NAME];

/** Effects: Duration 5–300 s (stacks) + Strength 1–5. */
const EFFECT = [duration(5, 300, 30), STRENGTH];

/** Timed player-control events with nothing but a duration. */
const CONTROL = [duration(5, 300, 30)];

// ---------------------------------------------------------------- command helper

/** Big events: no default-off mechanism exists in the schema (`enabled: false` hides the command from the
 * catalog entirely, and `design.streamerSensitive` is planning intent, not wired to the app). They ship
 * enabled and carry `streamerSensitive: true` so default-off can key off it once the app supports opt-in. */
const BIG_EVENT = (viewerFacing: string) =>
  ({ design: { intent: "chaos", intensity: "high", viewerFacing, streamerSensitive: true } }) as const;

function command(
  code: string,
  name: string,
  category: string,
  description: string,
  fields: Field[] = [],
  extra: Partial<Command> = {},
): Command {
  return {
    code: `survival/${code}`,
    name,
    description,
    category,
    fields,
    enabled: true,
    verify: VERIFY,
    ...extra,
  };
}

// ---------------------------------------------------------------- categories

const HOSTILE = "Hostile Mobs";
const NETHER = "Nether and Raid Mobs";
const BIG = "Big Events";
const ADVANCED = "Advanced Mobs";
const FRIENDLY = "Friendly Mobs";
const REMOVE = "Remove Mobs";
const GIVE = "Give Items";
const TAKE = "Take Items";
const HEALTH = "Health and Hunger";
const EFFECTS = "Effects";
const JAIL = "Jail and Player Control";
const MOVE = "Movement and Teleport";
const FLOORS = "Floors and Traps";
const RAINS = "Rains";
const BUILD = "Trees and Building";
const WORLD = "World and Weather";
const RESET = "Reset";

const effect = (code: string, name: string, description: string) => command(code, name, EFFECTS, description, EFFECT);

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "minecraft-survival",
  gameId: "97510268-8c95-4571-a0e1-11c227624084",
  name: "Minecraft - Survival",
  engine: "minecraft",
  mod: {
    port: 9876,
    pathPrefix: "",
    hmacRequired: false,
    handlerSources: [],
    sourceDir: "games/minecraft/survival",
    stagingAutopublish: true,
  },
  engineConfig: { engine: "minecraft", hosting: "local", serverVersion: "26.3" },
  commands: [
    // ---- 1. Hostile Mobs (19) ----
    command(
      "spawn_zombie",
      "Spawn Zombie",
      HOSTILE,
      "Spawn zombies near the player",
      spawn(ARMOR, WEAPON, ENCHANTED, BABY),
    ),
    command("spawn_husk", "Spawn Husk", HOSTILE, "Spawn husks near the player", spawn(ARMOR, WEAPON, BABY)),
    command(
      "spawn_drowned",
      "Spawn Drowned",
      HOSTILE,
      "Spawn drowned near the player",
      spawn(ARMOR, bool("trident", "Trident"), BABY),
    ),
    command(
      "spawn_zombie_villager",
      "Spawn Zombie Villager",
      HOSTILE,
      "Spawn zombie villagers near the player",
      spawn(ARMOR, WEAPON, BABY),
    ),
    command(
      "spawn_skeleton",
      "Spawn Skeleton",
      HOSTILE,
      "Spawn skeletons near the player",
      spawn(ARMOR, BOW_ENCHANT, bool("ridingSpider", "Riding spider")),
    ),
    command("spawn_stray", "Spawn Stray", HOSTILE, "Spawn strays near the player", spawn(ARMOR, BOW_ENCHANT)),
    command("spawn_bogged", "Spawn Bogged", HOSTILE, "Spawn bogged near the player", spawn(ARMOR)),
    command(
      "spawn_wither_skeleton",
      "Spawn Wither Skeleton",
      HOSTILE,
      "Spawn wither skeletons near the player",
      spawn(ARMOR, WEAPON),
    ),
    command("spawn_creeper", "Spawn Creeper", HOSTILE, "Spawn creepers near the player", spawn(CHARGED)),
    command(
      "spawn_spider",
      "Spawn Spider",
      HOSTILE,
      "Spawn spiders near the player",
      spawn(bool("skeletonRider", "Skeleton rider")),
    ),
    command("spawn_cave_spider", "Spawn Cave Spider", HOSTILE, "Spawn cave spiders near the player", spawn()),
    command("spawn_slime", "Spawn Slime", HOSTILE, "Spawn slimes near the player", spawn(SLIME_SIZE)),
    command("spawn_magma_cube", "Spawn Magma Cube", HOSTILE, "Spawn magma cubes near the player", spawn(SLIME_SIZE)),
    command(
      "spawn_enderman",
      "Spawn Enderman",
      HOSTILE,
      "Spawn endermen near the player",
      spawn(bool("angry", "Angry at player")),
    ),
    command("spawn_witch", "Spawn Witch", HOSTILE, "Spawn witches near the player", spawn()),
    command("spawn_silverfish", "Spawn Silverfish", HOSTILE, "Spawn silverfish near the player", spawn()),
    command("spawn_phantom", "Spawn Phantom", HOSTILE, "Spawn phantoms above the player", spawn()),
    command("spawn_blaze", "Spawn Blaze", HOSTILE, "Spawn blazes near the player", spawn()),
    command("spawn_breeze", "Spawn Breeze", HOSTILE, "Spawn breezes near the player", spawn()),

    // ---- 2. Nether and Raid Mobs (9) ----
    command(
      "spawn_piglin",
      "Spawn Piglin",
      NETHER,
      "Spawn piglins near the player",
      spawn(
        ARMOR,
        select("weapon", "Weapon", "gold_sword", [
          ["gold_sword", "Gold Sword"],
          ["crossbow", "Crossbow"],
          ["random", "Random"],
        ]),
      ),
    ),
    command("spawn_piglin_brute", "Spawn Piglin Brute", NETHER, "Spawn piglin brutes near the player", spawn(ARMOR)),
    command(
      "spawn_zombified_piglin",
      "Spawn Zombified Piglin",
      NETHER,
      "Spawn zombified piglins near the player",
      spawn(ANGRY, ARMOR),
    ),
    command("spawn_hoglin", "Spawn Hoglin", NETHER, "Spawn hoglins near the player", spawn(BABY)),
    command("spawn_ghast", "Spawn Ghast", NETHER, "Spawn ghasts near the player", spawn()),
    command("spawn_pillager", "Spawn Pillager", NETHER, "Spawn pillagers near the player", spawn(ARMOR)),
    command("spawn_vindicator", "Spawn Vindicator", NETHER, "Spawn vindicators near the player", spawn(ARMOR)),
    command("spawn_evoker", "Spawn Evoker", NETHER, "Spawn evokers near the player", spawn()),
    command(
      "spawn_ravager",
      "Spawn Ravager",
      NETHER,
      "Spawn ravagers near the player",
      spawn(bool("pillagerRider", "Pillager rider")),
    ),

    // ---- 3. Big Events (6, off by default in the spec: see BIG_EVENT) ----
    // Bosses are one at a time, so they have no Count.
    command(
      "spawn_warden",
      "Spawn Warden",
      BIG,
      "Spawn a Warden near the player (one at a time)",
      [SIZE, WHERE, NAME],
      BIG_EVENT("A Warden rises out of the ground next to the streamer"),
    ),
    command(
      "spawn_wither",
      "Spawn Wither",
      BIG,
      "Spawn a Wither near the player (one at a time, never near spawn)",
      [SIZE, WHERE, NAME],
      BIG_EVENT("A Wither boss appears and attacks the streamer"),
    ),
    command(
      "spawn_elder_guardian",
      "Spawn Elder Guardian",
      BIG,
      "Spawn an Elder Guardian near the player",
      [SIZE, WHERE, NAME],
      BIG_EVENT("An Elder Guardian appears next to the streamer"),
    ),
    // Works anywhere (any dimension, near spawn too) with no limit: dragons skip the gift-mob cap and the
    // one-boss rule, and Count has no maximum. Like every gift mob it never breaks blocks.
    command(
      "spawn_ender_dragon",
      "Spawn Ender Dragon",
      BIG,
      "Spawn Ender Dragons that fly around the player and attack (works anywhere, no limit)",
      [
        {
          name: "count",
          label: "Count",
          type: "number",
          defaultValue: "1",
          minimum: 1,
          step: 1,
          ui: { control: "input" },
        },
        WHERE,
        NAME,
      ],
      BIG_EVENT("An Ender Dragon swoops down on the streamer"),
    ),
    command(
      "start_raid",
      "Start Raid",
      BIG,
      "Give the player Bad Omen and start a raid",
      [num("level", "Bad Omen level", 1, 5, 1), NAME],
      BIG_EVENT("A pillager raid starts around the streamer"),
    ),
    command(
      "mob_wave",
      "Mob Wave",
      BIG,
      "Send a wave of mixed hostile mobs at the player",
      [
        count(3, 20, 5),
        select("mix", "Mix", "overworld", [
          ["overworld", "Overworld"],
          ["nether", "Nether"],
          ["raid", "Raid"],
          ["random", "Random"],
        ]),
        ARMOR,
        SIZE,
        WHERE,
        NAME,
      ],
      BIG_EVENT("A wave of hostile mobs charges the streamer"),
    ),

    // ---- 4. Advanced Mobs (8) ----
    command("spawn_giant_mob", "Spawn Giant Mob", ADVANCED, "Spawn an oversized mob near the player", [
      count(1, 5, 1),
      SIZED_MOB,
      select("size", "Mob size", "giant", [
        ["big", "Big"],
        ["giant", "Giant"],
      ]),
      WHERE,
      NAME,
    ]),
    command("spawn_tiny_mobs", "Spawn Tiny Mobs", ADVANCED, "Spawn a swarm of small, fast mobs", [
      count(1, 20, 5),
      SIZED_MOB,
      WHERE,
      NAME,
    ]),
    command("zombie_horde", "Zombie Horde", ADVANCED, "A horde of zombies walks in from about 20 blocks away", [
      count(5, 30, 10),
      select(
        "from",
        "From",
        "random_side",
        [
          ["random_side", "Random side"],
          ["all_sides", "All sides"],
        ],
        "segmented",
      ),
      select("armor", "Armour", "mixed", [["mixed", "Mixed"], ...ARMOR_TIERS]),
      SIZE,
      NAME,
    ]),
    command("creeper_circle", "Creeper Circle", ADVANCED, "Surround the player with a ring of creepers", [
      count(4, 12, 6),
      SIZE,
      NAME,
    ]),
    command("bodyguards", "Bodyguards", ADVANCED, "Tamed wolves or iron golems follow and fight for the player", [
      select(
        "type",
        "Type",
        "wolves",
        [
          ["wolves", "Wolves"],
          ["iron_golems", "Iron Golems"],
        ],
        "segmented",
      ),
      count(1, 10, 2),
      duration(10, 600, 120),
      SIZE,
      WHERE,
      NAME,
    ]),
    command("mobs_to_chickens", "Mobs to Chickens", ADVANCED, "Nearby hostile mobs turn into chickens", [
      radius(5, 64, 16),
    ]),
    command("animals_to_zombies", "Animals to Zombies", ADVANCED, "Nearby animals turn into zombies", [
      radius(5, 64, 16),
      NAME,
    ]),
    command("mob_night", "Mob Night", ADVANCED, "Night falls and extra hostile mobs spawn near the player", [
      duration(30, 600, 120),
      NAME,
    ]),

    // ---- 5. Friendly Mobs (8) ----
    command(
      "spawn_iron_golem",
      "Spawn Iron Golem",
      FRIENDLY,
      "Spawn iron golems that protect the player",
      spawn(duration(0, 600, 0, "Duration (0 = stays)")),
    ),
    command("spawn_snow_golem", "Spawn Snow Golem", FRIENDLY, "Spawn snow golems near the player", spawn()),
    command(
      "spawn_wolf",
      "Spawn Wolf",
      FRIENDLY,
      "Spawn wolves near the player",
      spawn(
        bool("tamed", "Tamed", true),
        bool("wolfArmor", "Wolf armour"),
        duration(0, 600, 0, "Duration (0 = stays)"),
      ),
    ),
    command("spawn_cat", "Spawn Cat", FRIENDLY, "Spawn cats near the player", spawn(bool("tamed", "Tamed", true))),
    command(
      "spawn_horse",
      "Spawn Horse",
      FRIENDLY,
      "Spawn horses near the player",
      spawn(
        bool("saddled", "Saddled", true),
        select("horseArmor", "Horse armour", "none", [
          ["none", "None"],
          ["leather", "Leather"],
          ["iron", "Iron"],
          ["gold", "Gold"],
          ["diamond", "Diamond"],
        ]),
      ),
    ),
    command("spawn_allay", "Spawn Allay", FRIENDLY, "Spawn allays near the player", spawn()),
    command("spawn_bees", "Spawn Bees", FRIENDLY, "Spawn bees near the player", spawn(ANGRY)),
    command("spawn_farm_animals", "Spawn Farm Animals", FRIENDLY, "Spawn farm animals near the player", spawn(ANIMAL)),
    command("spawn_axolotl", "Spawn Axolotl", FRIENDLY, "Spawn axolotls near the player", spawn(AXOLOTL_COLOUR, BABY)),
    command("spawn_panda", "Spawn Panda", FRIENDLY, "Spawn pandas near the player", spawn(PANDA_TYPE, BABY)),

    // ---- 6. Remove Mobs (2) ----
    command("remove_hostile_mobs", "Remove Hostile Mobs", REMOVE, "Remove hostile mobs around the player", [
      radius(8, 64, 32),
    ]),
    command("remove_gift_mobs", "Remove Gift Mobs", REMOVE, "Remove every mob that gifts spawned"),

    // ---- 7. Give Items (20) ----
    command("give_golden_apples", "Give Golden Apples", GIVE, "Give the player golden apples", [
      count(1, 16, 1),
      bool("enchanted", "Enchanted (Notch apple)"),
    ]),
    command("give_food", "Give Food", GIVE, "Give the player food", [
      select("type", "Type", "random", [
        ["steak", "Steak"],
        ["bread", "Bread"],
        ["golden_carrot", "Golden Carrot"],
        ["cooked_chicken", "Cooked Chicken"],
        ["cake", "Cake"],
        ["random", "Random"],
      ]),
      count(1, 64, 8),
    ]),
    command("give_armor", "Give Armour", GIVE, "Give the player armour", [
      ARMOR_MATERIAL,
      select("piece", "Piece", "full_set", [
        ["full_set", "Full Set"],
        ["helmet", "Helmet"],
        ["chestplate", "Chestplate"],
        ["leggings", "Leggings"],
        ["boots", "Boots"],
        ["random", "Random"],
      ]),
      ENCHANTED,
      bool("autoEquip", "Auto-equip"),
    ]),
    command("give_weapon", "Give Weapon", GIVE, "Give the player a weapon", [
      select("type", "Type", "sword", [
        ["sword", "Sword"],
        ["axe", "Axe"],
        ["bow", "Bow"],
        ["crossbow", "Crossbow"],
        ["trident", "Trident"],
        ["mace", "Mace"],
      ]),
      TOOL_MATERIAL,
      ENCHANTED,
    ]),
    command("give_tools", "Give Tools", GIVE, "Give the player tools", [
      select("type", "Type", "pickaxe", [
        ["pickaxe", "Pickaxe"],
        ["shovel", "Shovel"],
        ["axe", "Axe"],
        ["hoe", "Hoe"],
        ["full_set", "Full Set"],
      ]),
      TOOL_MATERIAL,
      ENCHANTED,
    ]),
    command("give_ores", "Give Ores", GIVE, "Give the player ores", [
      select("type", "Type", "diamond", [
        ["coal", "Coal"],
        ["iron", "Iron"],
        ["gold", "Gold"],
        ["diamond", "Diamond"],
        ["emerald", "Emerald"],
        ["netherite_ingot", "Netherite Ingot"],
      ]),
      count(1, 64, 4),
    ]),
    command("give_blocks", "Give Blocks", GIVE, "Give the player building blocks", [
      select("type", "Type", "cobblestone", [
        ["cobblestone", "Cobblestone"],
        ["oak_logs", "Oak Logs"],
        ["planks", "Planks"],
        ["obsidian", "Obsidian"],
        ["glass", "Glass"],
        ["dirt", "Dirt"],
      ]),
      count(1, 64, 32),
    ]),
    command("give_ender_pearls", "Give Ender Pearls", GIVE, "Give the player ender pearls", [count(1, 16, 4)]),
    command("give_totem", "Give Totem", GIVE, "Give the player a Totem of Undying", [count(1, 3, 1)]),
    command("give_elytra", "Give Elytra", GIVE, "Give the player an elytra and fireworks", [
      num("fireworks", "Fireworks", 0, 64, 16),
    ]),
    command("give_shield", "Give Shield", GIVE, "Give the player a shield", [ENCHANTED]),
    command("give_arrows", "Give Arrows", GIVE, "Give the player arrows", [
      select("type", "Type", "normal", [
        ["normal", "Normal"],
        ["spectral", "Spectral"],
        ["poison", "Poison"],
        ["harming", "Harming"],
      ]),
      count(1, 64, 16),
    ]),
    command("give_potion", "Give Potion", GIVE, "Give the player potions", [
      select("type", "Type", "random", [
        ["healing", "Healing"],
        ["regeneration", "Regeneration"],
        ["strength", "Strength"],
        ["speed", "Speed"],
        ["fire_resistance", "Fire Resistance"],
        ["invisibility", "Invisibility"],
        ["random", "Random"],
      ]),
      bool("splash", "Splash"),
      count(1, 16, 1),
    ]),
    command("give_tnt", "Give TNT", GIVE, "Give the player TNT", [
      count(1, 64, 4),
      bool("flintAndSteel", "With Flint and Steel", true),
    ]),
    command("give_xp", "Give XP", GIVE, "Give the player XP levels", [LEVELS]),
    command("give_water_bucket", "Give Water Bucket", GIVE, "Give the player a water bucket"),
    command("give_torches", "Give Torches", GIVE, "Give the player torches", [count(1, 64, 16)]),
    command("give_bed", "Give Bed", GIVE, "Give the player a bed"),
    command("give_random_item", "Give Random Item", GIVE, "Give the player a random item", [
      select(
        "rarity",
        "Rarity",
        "common",
        [
          ["common", "Common"],
          ["rare", "Rare"],
          ["epic", "Epic"],
        ],
        "segmented",
      ),
    ]),
    command("drop_loot_chest", "Drop Loot Chest", GIVE, "A filled chest appears beside the player", [
      select(
        "tier",
        "Tier",
        "iron",
        [
          ["wood", "Wood"],
          ["iron", "Iron"],
          ["diamond", "Diamond"],
        ],
        "segmented",
      ),
    ]),

    // ---- 8. Take Items (8) ----
    command("remove_random_item", "Remove Random Item", TAKE, "Remove random stacks from the inventory", [STACKS(5)]),
    command("drop_held_item", "Drop Held Item", TAKE, "The player drops what they are holding"),
    command("drop_all_items", "Drop All Items", TAKE, "Scatter the whole inventory on the ground", [
      radius(1, 10, 3, "Scatter radius"),
    ]),
    command("clear_inventory", "Clear Inventory", TAKE, "Delete the player's inventory", [
      bool("keepArmor", "Keep armour", true),
      bool("keepHotbar", "Keep hotbar"),
    ]),
    command("shuffle_inventory", "Shuffle Inventory", TAKE, "Mix up the player's inventory"),
    command("damage_armor", "Damage Armour", TAKE, "Wear down the armour the player has on", [
      num("percent", "Durability lost", 10, 90, 30, "%"),
    ]),
    command("remove_xp", "Remove XP", TAKE, "Take XP levels from the player", [LEVELS]),
    command("remove_food", "Remove Food", TAKE, "Take food stacks from the inventory", [STACKS(10)]),

    // ---- 9. Health and Hunger (10) ----
    command("heal_player", "Heal Player", HEALTH, "Heal the player", [HEARTS(10, 5)]),
    command("full_heal", "Full Heal", HEALTH, "Heal the player to full health"),
    command("damage_player", "Damage Player", HEALTH, "Hurt the player", [HEARTS(10, 3), bool("canKill", "Can kill")]),
    command("add_max_hearts", "Add Max Hearts", HEALTH, "Give the player extra max hearts", [
      HEARTS(10, 2),
      duration(0, 600, 120, "Duration (0 = until death)"),
    ]),
    command("remove_max_hearts", "Remove Max Hearts", HEALTH, "Take max hearts away for a while", [
      HEARTS(5, 1),
      duration(5, 600, 60),
    ]),
    command("fill_food", "Fill Food", HEALTH, "Fill the hunger bar"),
    command("empty_food", "Empty Food", HEALTH, "Empty the hunger bar"),
    command("set_on_fire", "Set On Fire", HEALTH, "Set the player on fire", [duration(3, 15, 5)]),
    command("one_heart_mode", "One Heart Mode", HEALTH, "Max health drops to one heart, then comes back", [
      duration(5, 300, 30),
    ]),
    command("kill_player", "Kill Player", HEALTH, "Kill the player", [], BIG_EVENT("The streamer dies on the spot")),

    // ---- 10. Effects (25) ----
    effect("speed_up", "Speed Up", "The player moves faster"),
    effect("jump_boost", "Jump Boost", "The player jumps higher"),
    effect("haste", "Haste", "The player mines faster"),
    effect("strength", "Strength", "The player hits harder"),
    effect("regeneration", "Regeneration", "The player heals over time"),
    effect("resistance", "Resistance", "The player takes less damage"),
    effect("fire_resistance", "Fire Resistance", "The player is immune to fire and lava"),
    effect("water_breathing", "Water Breathing", "The player can breathe underwater"),
    effect("night_vision", "Night Vision", "The player sees in the dark"),
    effect("invisibility", "Invisibility", "The player turns invisible"),
    effect("slow_falling", "Slow Falling", "The player falls slowly and takes no fall damage"),
    effect("absorption", "Absorption", "The player gets extra golden hearts"),
    effect("luck", "Luck", "The player gets better loot"),
    effect("slow_down", "Slow Down", "The player moves slower"),
    effect("mining_fatigue", "Mining Fatigue", "The player mines slower"),
    effect("weakness", "Weakness", "The player hits weaker"),
    effect("poison", "Poison", "The player takes poison damage"),
    effect("wither", "Wither", "The player withers away"),
    effect("hunger", "Hunger", "The player gets hungry fast"),
    effect("nausea", "Nausea", "The player's view wobbles"),
    effect("blindness", "Blindness", "The player can barely see"),
    effect("darkness", "Darkness", "The screen pulses dark"),
    effect("levitate", "Levitate", "The player floats up into the air"),
    effect("glowing", "Glowing", "The player glows through walls"),
    command("clear_effects", "Clear Effects", EFFECTS, "Remove the player's effects", [
      select(
        "kind",
        "Which",
        "all",
        [
          ["good", "Good only"],
          ["bad", "Bad only"],
          ["all", "All"],
        ],
        "segmented",
      ),
    ]),

    // ---- 11. Jail and Player Control (17) ----
    command("jail", "Jail", JAIL, "Lock the player in a cell; more time adds to what is left", [
      {
        name: "duration",
        label: "Duration",
        type: "number",
        defaultValue: "60",
        minimum: 1,
        step: 1,
        ui: { control: "input", suffix: "seconds" },
      },
      select("bars", "Bars", "iron_bars", [
        ["iron_bars", "Iron Bars"],
        ["glass", "Glass"],
        ["obsidian", "Obsidian"],
      ]),
      select(
        "where",
        "Where",
        "here",
        [
          ["here", "Here"],
          ["sky_jail", "Sky Jail"],
        ],
        "segmented",
      ),
    ]),
    command("remove_from_jail", "Remove from Jail", JAIL, "Free the player and clear all jail time"),
    command("remove_jail_time", "Remove Jail Time", JAIL, "Take time off the jail sentence", [
      {
        name: "seconds",
        label: "Seconds",
        type: "number",
        defaultValue: "60",
        minimum: 1,
        step: 1,
        ui: { control: "input", suffix: "seconds" },
      },
    ]),
    command("freeze_player", "Freeze Player", JAIL, "The player can't move but can look around", [duration(3, 60, 10)]),
    command("shrink_player", "Shrink Player", JAIL, "Make the player smaller", [
      select(
        "size",
        "Size",
        "half",
        [
          ["half", "Half"],
          ["tiny", "Tiny"],
        ],
        "segmented",
      ),
      ...CONTROL,
    ]),
    command("grow_player", "Grow Player", JAIL, "Make the player bigger", [
      select(
        "size",
        "Size",
        "big",
        [
          ["big", "Big"],
          ["giant", "Giant"],
        ],
        "segmented",
      ),
      ...CONTROL,
    ]),
    command("low_gravity", "Low Gravity", JAIL, "Floaty jumps", CONTROL),
    command("heavy_gravity", "Heavy Gravity", JAIL, "Low jumps and fast falls", CONTROL),
    command("no_jumping", "No Jumping", JAIL, "The player can't jump", CONTROL),
    command("long_reach", "Long Reach", JAIL, "The player reaches further", [
      num("distance", "Extra reach", 2, 10, 4, "blocks"),
      duration(10, 300, 60),
    ]),
    command("short_reach", "Short Reach", JAIL, "The player can only reach close blocks", CONTROL),
    command("pumpkin_head", "Pumpkin Head", JAIL, "A pumpkin locked on the head blocks the view", CONTROL),
    command("drunk_walk", "Drunk Walk", JAIL, "Small random pushes every second", CONTROL),
    command("double_damage", "Double Damage", JAIL, "The player takes double damage", CONTROL),
    command("time_bomb", "Time Bomb", JAIL, "TNT counts down above the player and blows up where they stand", [
      num("fuse", "Fuse", 5, 30, 10, "seconds"),
      POWER,
      NAME,
    ]),
    command("chaos_mode", "Chaos Mode", JAIL, "A random good or bad effect every few seconds", [
      duration(10, 300, 60),
      num("every", "Every", 3, 15, 5, "seconds"),
    ]),
    command("spin_player", "Spin Player", JAIL, "Spin the player to a random facing", [
      num("turns", "Turns", 1, 10, 3),
    ]),

    // ---- 12. Movement and Teleport (8) ----
    command("launch_up", "Launch Up", MOVE, "Launch the player into the air", [
      select(
        "height",
        "Height",
        "big",
        [
          ["small", "Small"],
          ["big", "Big"],
          ["huge", "Huge"],
        ],
        "segmented",
      ),
    ]),
    command("push_back", "Push Back", MOVE, "Knock the player backwards", [num("strength", "Strength", 1, 5, 2)]),
    command("random_teleport", "Random Teleport", MOVE, "Teleport the player somewhere random", [
      select("distance", "Distance", "500", [
        ["100", "Within 100 blocks"],
        ["500", "Within 500 blocks"],
        ["1000", "Within 1000 blocks"],
        ["5000", "Within 5000 blocks"],
      ]),
      bool("safeLanding", "Safe landing", true),
    ]),
    command("teleport_to_spawn", "Teleport to Spawn", MOVE, "Send the player to world spawn"),
    command("teleport_to_bed", "Teleport to Bed", MOVE, "Send the player to their bed (or spawn)"),
    command("sky_drop", "Sky Drop", MOVE, "Teleport the player high into the sky", [
      num("height", "Height", 20, 100, 50, "blocks"),
      bool("waterBucket", "Give water bucket", true),
    ]),
    command("pillar_up", "Pillar Up", MOVE, "A pillar pushes the player up from below", [
      num("height", "Height", 5, 30, 10, "blocks"),
    ]),
    command("bury_player", "Bury Player", MOVE, "Seal the player in a small air pocket underground", [
      num("depth", "Depth", 5, 60, 15, "blocks"),
      select("distance", "Distance", "here", [
        ["here", "Here"],
        ["100", "Within 100 blocks"],
        ["500", "Within 500 blocks"],
        ["1000", "Within 1000 blocks"],
      ]),
    ]),

    // ---- 13. Floors and Traps (9) ----
    command("floor_is_lava", "Floor is Lava", FLOORS, "The floor under the player turns to lava", [
      FLOOR_AREA,
      duration(5, 60, 10),
    ]),
    command("floor_is_water", "Floor is Water", FLOORS, "The floor under the player turns to water", [
      FLOOR_AREA,
      num("depth", "Depth", 1, 3, 1, "blocks"),
      duration(5, 60, 15),
    ]),
    command("floor_is_ice", "Floor is Ice", FLOORS, "The floor under the player turns to slippery ice", [
      FLOOR_AREA,
      duration(5, 60, 20),
    ]),
    command("floor_is_slime", "Floor is Slime", FLOORS, "The floor under the player turns to bouncy slime", [
      FLOOR_AREA,
      duration(5, 60, 20),
    ]),
    command("floor_is_magma", "Floor is Magma", FLOORS, "The floor turns to magma that burns unless sneaking", [
      FLOOR_AREA,
      duration(5, 60, 20),
    ]),
    command("open_hole", "Open Hole", FLOORS, "A hole opens under the player", [
      select(
        "area",
        "Area",
        "1",
        [
          ["1", "1×1"],
          ["3", "3×3"],
        ],
        "segmented",
      ),
      num("depth", "Depth", 5, 30, 10, "blocks"),
      duration(5, 60, 20),
    ]),
    command("lava_trail", "Lava Trail", FLOORS, "Blocks behind the player turn to magma", [duration(5, 30, 10)]),
    command("cobwebs_at_feet", "Cobwebs at Feet", FLOORS, "Cobwebs appear around the player's feet", [
      FLOOR_AREA,
      duration(5, 60, 10),
    ]),
    command("drop_sand", "Drop Sand", FLOORS, "Sand or gravel falls on and around the player", [
      select(
        "type",
        "Type",
        "sand",
        [
          ["sand", "Sand"],
          ["gravel", "Gravel"],
        ],
        "segmented",
      ),
      num("height", "Height", 1, 20, 5, "blocks"),
      select("area", "Area", "3", [
        ["1", "1×1"],
        ["3", "3×3"],
        ["5", "5×5"],
        ["7", "7×7"],
        ["9", "9×9"],
        ["15", "15×15"],
      ]),
    ]),

    // ---- 14. Rains (10) ----
    command("tnt_rain", "TNT Rain", RAINS, "TNT falls from the sky around the player", [
      ...RAIN,
      num("fuse", "Fuse", 1, 8, 4, "seconds"),
      BREAK_BLOCKS,
      NAME,
    ]),
    command("creeper_rain", "Creeper Rain", RAINS, "Creepers fall from the sky around the player", [
      ...RAIN,
      CHARGED,
      NAME,
    ]),
    command("mob_rain", "Mob Rain", RAINS, "Hostile mobs fall from the sky around the player", [
      ...RAIN,
      select("mob", "Mob", "zombie", [
        ["zombie", "Zombie"],
        ["skeleton", "Skeleton"],
        ["spider", "Spider"],
        ["random", "Random"],
      ]),
      ARMOR,
      NAME,
    ]),
    command("anvil_rain", "Anvil Rain", RAINS, "Anvils fall from the sky around the player", RAIN),
    command("arrow_rain", "Arrow Rain", RAINS, "Arrows fall from the sky around the player", [
      ...RAIN,
      select(
        "type",
        "Type",
        "normal",
        [
          ["normal", "Normal"],
          ["fire", "Fire"],
        ],
        "segmented",
      ),
    ]),
    command("fireball_rain", "Fireball Rain", RAINS, "Fireballs fall from the sky around the player", [
      ...RAIN,
      BREAK_BLOCKS,
    ]),
    command("lightning_strike", "Lightning Strike", RAINS, "Lightning strikes around the player", [
      ...RAIN,
      bool("hitsPlayer", "Hits player"),
    ]),
    command("animal_rain", "Animal Rain", RAINS, "Animals fall from the sky around the player", [
      ...RAIN,
      ANIMAL,
      NAME,
    ]),
    command("item_rain", "Item Rain", RAINS, "Items fall from the sky around the player", [
      ...RAIN,
      select("item", "Item", "random", [
        ["golden_apples", "Golden Apples"],
        ["diamonds", "Diamonds"],
        ["emeralds", "Emeralds"],
        ["iron", "Iron"],
        ["food", "Food"],
        ["random", "Random"],
      ]),
    ]),
    command("potion_rain", "Potion Rain", RAINS, "Splash potions fall from the sky around the player", [
      ...RAIN,
      select(
        "kind",
        "Kind",
        "random",
        [
          ["good", "Good"],
          ["bad", "Bad"],
          ["random", "Random"],
        ],
        "segmented",
      ),
    ]),

    // ---- 15. Trees and Building (11) ----
    command("grow_tree", "Grow Tree", BUILD, "A tree grows at the player's feet", [
      select("type", "Type", "random", TREE_TYPES),
      select(
        "size",
        "Size",
        "big",
        [
          ["small", "Small"],
          ["big", "Big"],
          ["huge", "Huge"],
        ],
        "segmented",
      ),
    ]),
    command("grow_forest", "Grow Forest", BUILD, "A forest grows around the player", [
      select("type", "Type", "mixed", [["mixed", "Mixed"], ...TREE_TYPES]),
      select("area", "Area", "50", [
        ["25", "25×25"],
        ["50", "50×50"],
        ["100", "100×100"],
        ["200", "200×200"],
      ]),
      select(
        "density",
        "Density",
        "normal",
        [
          ["light", "Light"],
          ["normal", "Normal"],
          ["thick", "Thick"],
        ],
        "segmented",
      ),
    ]),
    command("grow_giant_mushroom", "Grow Giant Mushroom", BUILD, "A giant mushroom grows next to the player", [
      select(
        "color",
        "Colour",
        "red",
        [
          ["red", "Red"],
          ["brown", "Brown"],
        ],
        "segmented",
      ),
    ]),
    command("grow_crops", "Grow Crops", BUILD, "Nearby crops and saplings grow", [radius(5, 30, 10)]),
    command("build_shelter", "Build Shelter", BUILD, "An instant small hut around the player", [
      select(
        "material",
        "Material",
        "cobblestone",
        [
          ["dirt", "Dirt"],
          ["cobblestone", "Cobblestone"],
          ["planks", "Planks"],
        ],
        "segmented",
      ),
    ]),
    command("build_house", "Build House", BUILD, "A small furnished house appears beside the player", [
      select(
        "material",
        "Material",
        "oak",
        [
          ["oak", "Oak"],
          ["spruce", "Spruce"],
          ["stone", "Stone"],
        ],
        "segmented",
      ),
    ]),
    command("build_wall", "Build Wall", BUILD, "A wall rises in front of the player", [
      select(
        "material",
        "Material",
        "cobblestone",
        [
          ["dirt", "Dirt"],
          ["cobblestone", "Cobblestone"],
          ["obsidian", "Obsidian"],
        ],
        "segmented",
      ),
      num("height", "Height", 3, 10, 4, "blocks"),
      duration(0, 600, 60, "Duration (0 = stays)"),
    ]),
    command("place_workstation", "Place Workstation", BUILD, "A workstation appears beside the player", [
      select("type", "Type", "crafting_table", [
        ["crafting_table", "Crafting Table"],
        ["furnace", "Furnace"],
        ["enchanting_table", "Enchanting Table"],
        ["anvil", "Anvil"],
        ["brewing_stand", "Brewing Stand"],
      ]),
    ]),
    command("light_up_area", "Light Up Area", BUILD, "Torches appear around the player", [radius(5, 30, 10)]),
    command("add_ores_nearby", "Add Ores Nearby", BUILD, "Nearby stone turns into ore", [
      select("ore", "Ore", "random", [
        ["coal", "Coal"],
        ["copper", "Copper"],
        ["iron", "Iron"],
        ["gold", "Gold"],
        ["redstone", "Redstone"],
        ["lapis", "Lapis"],
        ["diamond", "Diamond"],
        ["random", "Random"],
      ]),
      radius(5, 20, 10),
      count(1, 64, 10),
    ]),
    command("change_blocks", "Change Blocks", BUILD, "Every block around the player becomes the chosen block", [
      select("block", "Block", "random", [
        ["stone", "Stone"],
        ["dirt", "Dirt"],
        ["grass", "Grass"],
        ["sand", "Sand"],
        ["gravel", "Gravel"],
        ["glass", "Glass"],
        ["ice", "Ice"],
        ["slime", "Slime"],
        ["netherrack", "Netherrack"],
        ["obsidian", "Obsidian"],
        ["gold_block", "Gold Block"],
        ["diamond_block", "Diamond Block"],
        ["wool", "Wool"],
        ["random", "Random block"],
        ["random_each", "Random every block"],
      ]),
      select("area", "Area", "10", [
        ["5", "5×5"],
        ["10", "10×10"],
        ["20", "20×20"],
        ["30", "30×30"],
      ]),
      duration(0, 600, 60, "Duration (0 = stays)"),
    ]),

    // ---- 16. World and Weather (9) ----
    command("set_day", "Set Day", WORLD, "Make it day"),
    command("set_night", "Set Night", WORLD, "Make it night"),
    command("clear_weather", "Clear Weather", WORLD, "Clear the sky", [duration(30, 1200, 300)]),
    command("start_rain", "Start Rain", WORLD, "Start rain", [duration(30, 1200, 300)]),
    command("start_thunder", "Start Thunder", WORLD, "Start a thunderstorm", [duration(30, 1200, 300)]),
    command("explosion", "Explosion", WORLD, "An explosion goes off at the player", [POWER, BREAK_BLOCKS]),
    command("meteor_strike", "Meteor Strike", WORLD, "A meteor crashes down near the player and leaves ores", [
      select(
        "size",
        "Size",
        "small",
        [
          ["small", "Small"],
          ["big", "Big"],
        ],
        "segmented",
      ),
      bool("breakBlocks", "Breaks blocks", true),
    ]),
    command("earthquake", "Earthquake", WORLD, "The ground shakes and loose blocks fall", [duration(5, 20, 10)]),
    command("fireworks", "Fireworks", WORLD, "Fireworks go off around the player", [count(1, 20, 5)]),

    // ---- 17. Reset (3) ----
    // The world is swapped, not restarted: the plugin makes a new world (new seed, its own Nether and End), moves
    // the streamer into it with nothing, and deletes the one they left (ResetWorlds in the plugin).
    command(
      "reset_game",
      "Reset Game",
      RESET,
      "Deletes the streamer's world and starts a brand new one: everything they built, their items, levels and advancements are gone.",
      [NAME],
      {
        design: {
          intent: "hinder",
          intensity: "high",
          viewerFacing: "The streamer lands in a brand new world with nothing.",
          streamerSensitive: true,
        },
      },
    ),
    command(
      "reset_game_timer",
      "Reset Game Timer",
      RESET,
      "Starts a big countdown. If nobody saves the streamer before it hits zero, their world is deleted and a new one starts. More gifts add time.",
      [duration(5, 600, 60), NAME],
      {
        design: {
          intent: "hinder",
          intensity: "high",
          viewerFacing: "A WORLD RESET countdown fills the top of the screen.",
          streamerSensitive: true,
        },
      },
    ),
    command(
      "reset_game_save",
      "Reset Game Save",
      RESET,
      "Calls off a reset countdown and saves the world, so the streamer can play on. With no countdown running it just saves.",
      [NAME],
      {
        design: {
          intent: "help",
          intensity: "medium",
          viewerFacing: "SAVED! The countdown stops and the world stays.",
          streamerSensitive: false,
        },
      },
    ),
  ],
};

export default manifest;
