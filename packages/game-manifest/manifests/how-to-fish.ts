import type { Command, Field, GameManifest } from "../src/schema";

const MOD_SOURCE = "games/unity/How to Fish/src/EmbeddedServer.Mod/EffectModule.cs";
const HANDLER_PREFIXES = [
  "chaos/",
  "inventory/",
  "status/",
  "money/",
  "player/",
  "movement/",
  "fishing/",
  "bait/",
  "birds/",
  "weapon/",
  "loot/",
  "economy/",
  "combat/",
  "boat/",
  "controls/",
  "boss/",
  "visual/",
] as const;

const duration = (value: number, maximum = 120): Field => ({
  name: "durationSeconds",
  label: "Duration",
  type: "number",
  defaultValue: String(value),
  minimum: 1,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const amount = (value: number, maximum: number): Field => ({
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: String(value),
  minimum: 1,
  maximum,
  step: 1,
  ui: { control: "slider" },
});

const select = (name: string, label: string, defaultValue: string, values: string[]): Field => ({
  name,
  label,
  type: "select",
  defaultValue,
  options: values.map((value) => ({
    label: value.replace(/(^|[_-])\w/g, (part) => part.replace(/[_-]/, " ").toUpperCase()),
    value,
  })),
  ui: { control: values.length <= 3 ? "segmented" : "select" },
});

const intensity = select("intensity", "Intensity", "medium", ["low", "medium", "high"]);
const force = select("force", "Force", "strong", ["gentle", "strong", "wild"]);
const multiplier = (value: string, values: string[]): Field => select("multiplier", "Multiplier", value, values);
const spawnItems = [
  "random",
  "assault rifle",
  "badball",
  "beer",
  "brass knuckles",
  "crab-fishing rod",
  "dynamite",
  "fishing rod",
  "disc",
  "knife",
  "map",
  "pistol",
  "radio",
  "shotgun",
  "smg",
  "sniper rifle",
  "snowball",
  "angelfish",
  "anglerfish",
  "bass",
  "blobfish",
  "bluegill",
  "catfish",
  "clownfish",
  "cod",
  "eel",
  "flying fish",
  "goldfish",
  "lobster",
  "mackerel",
  "pike",
  "piranha",
  "salmon",
  "seagull",
  "shrimp",
  "tuna",
  "blue shark",
  "pufferfish",
  "spider crab",
] as const;

type EventOptions = {
  fields?: Field[];
  intent?: "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
  intensity?: "low" | "medium" | "high";
  sensitive?: boolean;
};

function event(code: string, name: string, description: string, category: string, options: EventOptions = {}): Command {
  const visual = code.startsWith("visual/") || code.startsWith("social/");
  return {
    code,
    name,
    description,
    category,
    fields: options.fields ?? [],
    enabled: true,
    verify: visual
      ? { kind: "visual", hint: description }
      : { kind: "state-diff", settleMs: 350, assert: "after.eventCount > before.eventCount" },
    design: {
      intent: options.intent ?? "chaos",
      intensity: options.intensity ?? "medium",
      viewerFacing: description,
      streamerSensitive: options.sensitive ?? false,
    },
  };
}

const commands: Command[] = [
  event("status/ignite", "Ignite", "Set the streamer on fire for a bounded period.", "Player & Survival", {
    fields: [intensity, duration(8)],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("player/heal", "Heal", "Restore some of the streamer's health.", "Player & Survival", {
    fields: [amount(25, 100)],
    intent: "help",
    intensity: "low",
  }),
  event("player/damage", "Damage", "Deal recoverable, non-lethal damage to the streamer.", "Player & Survival", {
    fields: [amount(20, 75)],
    intent: "hinder",
  }),
  event("player/feed", "Feed", "Restore some of the streamer's fullness.", "Player & Survival", {
    fields: [amount(25, 100)],
    intent: "help",
    intensity: "low",
  }),
  event("status/poison", "Poison", "Apply bounded poison to the streamer.", "Player & Survival", {
    fields: [intensity, duration(10)],
    intent: "hinder",
    sensitive: true,
  }),
  event(
    "player/return_to_spawn",
    "Return to Spawn",
    "Return the streamer to the current island spawn.",
    "Player & Survival",
    { intent: "hinder", intensity: "high", sensitive: true },
  ),
  event("status/cleanse", "Cleanse", "Remove fire, poison, or both ailments.", "Player & Survival", {
    fields: [select("ailment", "Ailment", "all", ["all", "fire", "poison"])],
    intent: "help",
    intensity: "low",
  }),
  event("player/hunger", "Hunger", "Remove some fullness without causing immediate starvation.", "Player & Survival", {
    fields: [amount(25, 75)],
    intent: "hinder",
  }),
  event("player/freeze", "Freeze", "Lock movement briefly while leaving camera look available.", "Player & Survival", {
    fields: [duration(5, 30)],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),

  event("chaos/launch", "Launch", "Blast the streamer into the air.", "Movement & Controls", {
    fields: [force, select("direction", "Direction", "up", ["up", "backward", "random"])],
    intensity: "high",
  }),
  event(
    "movement/speed_boost",
    "Speed Boost",
    "Increase walking and sprinting speed temporarily.",
    "Movement & Controls",
    { fields: [multiplier("2", ["1.5", "2", "3"]), duration(15)], intent: "help" },
  ),
  event("movement/super_jump", "Super Jump", "Increase jump force temporarily.", "Movement & Controls", {
    fields: [multiplier("2", ["1.5", "2", "3"]), duration(15)],
    intent: "help",
  }),
  event("movement/slow", "Slow Movement", "Reduce movement speed temporarily.", "Movement & Controls", {
    fields: [multiplier("0.5", ["0.25", "0.5", "0.75"]), duration(12)],
    intent: "hinder",
  }),
  event("movement/weak_jump", "Weak Jump", "Reduce jump force temporarily.", "Movement & Controls", {
    fields: [multiplier("0.5", ["0.25", "0.5", "0.75"]), duration(12)],
    intent: "hinder",
  }),
  event("controls/reverse", "Reverse Controls", "Reverse the streamer's movement controls.", "Movement & Controls", {
    fields: [duration(10)],
    intent: "hinder",
    intensity: "high",
  }),
  event("controls/force_crouch", "Force Crouch", "Force the streamer into a crouch briefly.", "Movement & Controls", {
    fields: [duration(5, 8)],
    intent: "hinder",
  }),

  event(
    "fishing/quick_bite",
    "Next Cast: Instant Bite",
    "Arm one guaranteed instant bite for the next cast.",
    "Fishing & Bait",
    {
      fields: [],
      intent: "help",
      intensity: "low",
    },
  ),
  event(
    "fishing/fast_reel",
    "Next Fishing: Fast Reel",
    "Arm a faster reel that starts when the next cast is in the water.",
    "Fishing & Bait",
    {
      fields: [multiplier("3", ["2", "3", "5"]), duration(15)],
      intent: "help",
    },
  ),
  event("fishing/line_guard", "Line Guard", "Prevent the next caught item from being released.", "Fishing & Bait", {
    fields: [select("uses", "Uses", "1", ["1", "2", "3"])],
    intent: "help",
    intensity: "low",
  }),
  event(
    "bait/refill",
    "Refill Bait",
    "Add and equip real bait, even when the bait slot is currently empty.",
    "Fishing & Bait",
    {
      fields: [amount(5, 20)],
      intent: "help",
      intensity: "low",
    },
  ),
  event(
    "fishing/slow_reel",
    "Next Fishing: Slow Reel",
    "Arm a slower reel that starts when the next cast is in the water.",
    "Fishing & Bait",
    {
      fields: [multiplier("0.5", ["0.25", "0.5", "0.75"]), duration(10)],
      intent: "hinder",
    },
  ),
  event("fishing/slow_bite", "Next Cast: Slow Bite", "Arm a longer wait for the next cast only.", "Fishing & Bait", {
    fields: [select("delayMultiplier", "Delay", "2", ["1.5", "2", "3"])],
    intent: "hinder",
    intensity: "low",
    sensitive: true,
  }),

  event("money/add", "Add Money", "Add money with the game's native feedback.", "Economy & Loot", {
    fields: [amount(500, 10000)],
    intent: "help",
    intensity: "low",
  }),
  event("money/remove", "Remove Money", "Remove money without going below zero.", "Economy & Loot", {
    fields: [amount(250, 5000)],
    intent: "hinder",
    sensitive: true,
  }),
  event(
    "loot/next_drip",
    "Next Drip Fish",
    "Turn the next eligible creature into its rare drip variant.",
    "Economy & Loot",
    { fields: [select("uses", "Uses", "1", ["1", "2", "3"])], intent: "help" },
  ),
  event("loot/next_heavy_fish", "Next Heavy Fish", "Multiply the weight of the next eligible fish.", "Economy & Loot", {
    fields: [select("weightMultiplier", "Weight", "3", ["2", "3", "5"]), select("uses", "Uses", "1", ["1", "2"])],
    intent: "help",
  }),
  event(
    "economy/next_sale_boost",
    "Next Sale Boost",
    "Multiply the payout from the next money gain.",
    "Economy & Loot",
    {
      fields: [select("payoutMultiplier", "Payout", "2", ["1.5", "2", "3"]), select("uses", "Uses", "1", ["1", "3"])],
      intent: "help",
      intensity: "low",
    },
  ),

  event("inventory/drop_all", "Drop All", "Spill all carried items around the streamer.", "Inventory & Items", {
    fields: [select("scatter", "Scatter", "normal", ["gentle", "normal", "wild"])],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event("chaos/yeet_held_item", "Yeet Held Item", "Throw the held item with force and spin.", "Inventory & Items", {
    fields: [
      force,
      select("direction", "Direction", "forward", ["forward", "upward", "random"]),
      select("spin", "Spin", "normal", ["none", "normal", "wild"]),
    ],
    intensity: "high",
    sensitive: true,
  }),
  event("chaos/spawn_item", "Spawn Item", "Spawn an audited item in front of the streamer.", "Inventory & Items", {
    fields: [
      select("item", "Item", "random", [...spawnItems]),
      select("count", "Count", "1", ["1", "2", "3"]),
      select("distanceMetres", "Distance", "2", ["2", "4", "6"]),
    ],
  }),
  event("chaos/random_skin", "Random Skin", "Apply a random valid skin to the held item.", "Inventory & Items", {
    intent: "cosmetic",
    intensity: "low",
  }),
  event("chaos/cook_held_fish", "Cook Held Fish", "Change the cook level of the held fish.", "Inventory & Items", {
    fields: [select("cookLevel", "Cook Level", "cooked", ["rare", "cooked", "well-done", "burnt"])],
    sensitive: true,
  }),

  event("weapon/refill_ammo", "Refill Ammo", "Refill the held weapon's magazine.", "Weapons & Combat", {
    intent: "help",
    intensity: "low",
  }),
  event("weapon/steady_aim", "Steady Aim", "Reduce recoil and spread temporarily.", "Weapons & Combat", {
    fields: [
      select("recoilMultiplier", "Recoil", "0.25", ["0", "0.25", "0.5"]),
      select("spreadMultiplier", "Spread", "0.25", ["0", "0.25", "0.5"]),
      duration(15),
    ],
    intent: "help",
    intensity: "low",
  }),
  event("combat/damage_boost", "Damage Boost", "Multiply eligible creature damage temporarily.", "Weapons & Combat", {
    fields: [multiplier("2", ["1.5", "2", "3"]), duration(15)],
    intent: "help",
  }),
  event("weapon/empty_mag", "Empty Magazine", "Empty the held weapon's current magazine.", "Weapons & Combat", {
    intent: "hinder",
  }),
  event("weapon/max_recoil", "Maximum Recoil", "Multiply weapon recoil temporarily.", "Weapons & Combat", {
    fields: [multiplier("4", ["2", "4", "8"]), duration(10)],
    intent: "hinder",
    intensity: "high",
  }),
  event("weapon/max_spread", "Maximum Spread", "Multiply weapon spread temporarily.", "Weapons & Combat", {
    fields: [multiplier("4", ["2", "4", "8"]), duration(10)],
    intent: "hinder",
  }),

  event("chaos/spawn_fish", "Spawn Fish", "Drop a live fish in front of the streamer.", "Creatures, Birds & Bosses", {
    fields: [
      select("fish", "Fish", "random", ["random"]),
      select("count", "Count", "1", ["1", "2", "3"]),
      select("distanceMetres", "Distance", "2", ["2", "4", "6"]),
    ],
  }),
  event(
    "chaos/spawn_drip_fish",
    "Spawn Drip Fish",
    "Drop a rare drip fish in front of the streamer.",
    "Creatures, Birds & Bosses",
    {
      fields: [
        select("fish", "Fish", "random", ["random"]),
        select("count", "Count", "1", ["1", "2", "3"]),
        select("distanceMetres", "Distance", "2", ["2", "4", "6"]),
      ],
      intent: "cosmetic",
    },
  ),
  event(
    "birds/protect_catch",
    "Protect Catch",
    "Make nearby birds release and ignore their current food target.",
    "Creatures, Birds & Bosses",
    { fields: [duration(20)], intent: "help" },
  ),
  event("birds/raid", "Bird Raid", "Send nearby birds after a carried or loose item.", "Creatures, Birds & Bosses", {
    fields: [select("birdCount", "Birds", "1", ["1", "2", "3"]), duration(15)],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event(
    "boss/heal",
    "Heal Boss",
    "Restore a bounded percentage of the active boss's health.",
    "Creatures, Birds & Bosses",
    {
      fields: [select("healPercent", "Healing", "10", ["5", "10", "20"])],
      intent: "hinder",
      intensity: "high",
      sensitive: true,
    },
  ),
  event("chaos/spawn_giant_fish", "Spawn Giant Fish", "Spawn an oversized fish.", "Creatures, Birds & Bosses", {
    fields: [select("fish", "Fish", "random", ["random"]), select("scale", "Scale", "3", ["2", "3", "5"])],
    intensity: "high",
  }),
  event("chaos/spawn_tiny_fish", "Spawn Tiny Fish", "Spawn a miniature fish.", "Creatures, Birds & Bosses", {
    fields: [select("fish", "Fish", "random", ["random"]), select("scale", "Scale", "0.35", ["0.2", "0.35", "0.5"])],
    intensity: "low",
  }),
  event(
    "chaos/spawn_boss",
    "Spawn Boss",
    "Spawn an audited boss creature near the streamer.",
    "Creatures, Birds & Bosses",
    {
      fields: [
        select("boss", "Boss", "random", ["random"]),
        select("distanceMetres", "Distance", "30", ["20", "30", "40"]),
      ],
      intensity: "high",
      sensitive: true,
    },
  ),

  event("boat/speed_boost", "Boat Speed Boost", "Give the occupied boat a forward speed boost.", "Boats & Explosives", {
    fields: [multiplier("2", ["1.5", "2", "3"]), duration(10)],
    intent: "help",
  }),
  event("chaos/dynamite", "Dynamite", "Spawn lit dynamite at a safe offset.", "Boats & Explosives", {
    fields: [
      select("fuseSeconds", "Fuse", "1", ["0", "1", "3"]),
      select("distanceMetres", "Distance", "8", ["5", "8", "12"]),
      select("power", "Power", "safe", ["safe", "normal", "wild"]),
    ],
    intensity: "high",
    sensitive: true,
  }),
  event("chaos/boat_boost", "Boat Boost", "Shove the active boat forward.", "Boats & Explosives", {
    fields: [force, select("direction", "Direction", "forward", ["forward", "random"])],
    intensity: "high",
    sensitive: true,
  }),
  event("chaos/boat_spin", "Boat Spin", "Apply a dramatic spin to the active boat.", "Boats & Explosives", {
    fields: [
      select("torque", "Torque", "strong", ["gentle", "strong", "wild"]),
      select("turns", "Turns", "1", ["1", "2", "3"]),
    ],
    intensity: "high",
    sensitive: true,
  }),

  event("visual/hide_hud", "Hide HUD", "Hide the gameplay HUD temporarily.", "World & Visual Effects", {
    fields: [duration(8)],
    intent: "cosmetic",
  }),
  event("visual/deep_fog", "Deep Fog", "Blanket the island in dense fog.", "World & Visual Effects", {
    fields: [select("density", "Density", "heavy", ["light", "heavy", "extreme"]), duration(12)],
    intent: "cosmetic",
  }),
  event("visual/sunset", "Sunset", "Shift the island into dramatic sunset lighting.", "World & Visual Effects", {
    fields: [duration(30)],
    intent: "cosmetic",
    intensity: "low",
  }),
  event(
    "visual/vignette_flash",
    "Vignette Flash",
    "Pulse a coloured vignette around the screen.",
    "World & Visual Effects",
    {
      fields: [select("colour", "Colour", "red", ["red", "green", "blue", "gold"]), intensity, duration(5)],
      intent: "cosmetic",
      intensity: "low",
    },
  ),
  event("visual/slow_motion", "Slow Motion", "Slow the local simulation temporarily.", "World & Visual Effects", {
    fields: [select("timeScale", "Speed", "0.5", ["0.25", "0.5", "0.75"]), duration(8)],
    intensity: "medium",
  }),
  event("visual/speed_up", "Speed Up", "Speed up the local simulation temporarily.", "World & Visual Effects", {
    fields: [select("timeScale", "Speed", "1.5", ["1.25", "1.5", "2"]), duration(8)],
    intensity: "high",
    sensitive: true,
  }),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "how-to-fish",
  gameId: "game-how-to-fish",
  name: "How to Fish",
  engine: "unity",
  steamAppId: "4001890",
  mod: {
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: HANDLER_PREFIXES.map((prefix) => ({
      path: MOD_SOURCE,
      prefix,
      pattern: `"${prefix.replace("/", "\\/")}([a-z_]+)"`,
    })),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4001890",
    ipcChannels: ["how-to-fish:status"],
  },
  commands,
};

export default manifest;
