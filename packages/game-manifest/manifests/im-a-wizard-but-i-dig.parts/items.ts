import type { Command, Field } from "../../src/schema";
import { seconds, select } from "./shared";

/** Items & economy (gold, magic, drops, bag, slimes, consumable slots). Handlers: lua/wd_items.lua. */

const number = (
  name: string,
  label: string,
  defaultValue: string,
  minimum: number,
  maximum: number,
  step = 1,
): Field => ({ name, label, type: "number", defaultValue, exampleValue: defaultValue, minimum, maximum, step });

const diff = (assert: string, settleMs = 400): Command["verify"] => ({ kind: "state-diff", settleMs, assert });

const takeFields = (defaultAmount: string, maximum: number): Field[] => [
  select("mode", "Take", "percent", [
    ["A percentage", "percent"],
    ["A fixed amount", "fixed"],
  ]),
  number("percent", "Percentage", "20", 1, 100),
  number("amount", "Fixed amount", defaultAmount, 1, maximum),
];

const showerFields: Field[] = [
  number("count", "Pickups", "8", 1, 30),
  select("size", "Pickup size", "mixed", [
    ["Mixed", "mixed"],
    ["Small", "small"],
    ["Medium", "mid"],
    ["Big", "big"],
  ]),
];

/** One consumable is now in a slot (state.items.slots) or a pickup was dropped at the streamer's feet. */
const consumableGiven = diff(
  "JSON.stringify(after.items.slots) !== JSON.stringify(before.items.slots) || after.spawned > before.spawned",
  600,
);

const commands: Command[] = [
  {
    code: "items/gold_drop",
    name: "Gold Drop",
    description: "Drops a small bag of gold in front of the streamer.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: diff("after.spawned > before.spawned"),
  },
  {
    code: "items/give_gold",
    name: "Give Gold",
    description: "Adds gold to the streamer's wallet with the game's +gold popup.",
    category: "Items",
    fields: [number("amount", "Gold", "100", 1, 10000, 10)],
    enabled: true,
    verify: diff("after.gold > before.gold"),
  },
  {
    code: "items/give_magic",
    name: "Give Magic",
    description: "Adds magic to the streamer's wallet with the game's +magic popup.",
    category: "Items",
    fields: [number("amount", "Magic", "5", 1, 1000)],
    enabled: true,
    verify: diff("after.magic > before.magic"),
  },
  {
    code: "items/take_gold",
    name: "Goose Tax",
    description: "The Goose takes a cut of the streamer's gold. Never goes below zero.",
    category: "Items",
    fields: takeFields("100", 100000),
    enabled: true,
    verify: diff("after.gold < before.gold"),
  },
  {
    code: "items/take_magic",
    name: "Take Magic",
    description: "Takes some of the streamer's magic. Never goes below zero.",
    category: "Items",
    fields: takeFields("5", 10000),
    enabled: true,
    verify: diff("after.magic < before.magic"),
  },
  {
    code: "items/gold_shower",
    name: "Gold Shower",
    description: "Scatters bags of gold on the ground around the streamer. Unclaimed bags vanish after 3 minutes.",
    category: "Items",
    fields: showerFields,
    enabled: true,
    verify: diff("after.spawned > before.spawned", 600),
  },
  {
    code: "items/magic_shower",
    name: "Magic Shower",
    description: "Scatters magic crystals on the ground around the streamer. Unclaimed ones vanish after 3 minutes.",
    category: "Items",
    fields: showerFields,
    enabled: true,
    verify: diff("after.spawned > before.spawned", 600),
  },
  {
    code: "items/butterfingers",
    name: "Butterfingers",
    description: "The last few items fall out of the streamer's bag.",
    category: "Items",
    fields: [number("count", "Items lost", "2", 1, 50)],
    enabled: true,
    verify: diff("after.items.bag < before.items.bag"),
  },
  {
    code: "items/lose_bag",
    name: "Lose the Bag",
    description: "Empties the streamer's bag like passing out does: the gold value is lost, the magic is kept.",
    category: "Items",
    fields: [
      select("mode", "Penalty", "death", [
        ["Like passing out (keep the magic)", "death"],
        ["Lose everything", "all"],
      ]),
    ],
    enabled: true,
    verify: diff("after.items.bag === 0 && before.items.bag > 0"),
  },
  {
    code: "items/give_gem",
    name: "Give Gem",
    description: "Puts a gem straight into the streamer's bag (if there is room).",
    category: "Items",
    fields: [
      select("gem", "Gem", "random", [
        ["Random gem", "random"],
        ["Silver", "silver"],
        ["Gold", "gold"],
        ["Emerald", "emerald"],
        ["Sapphire", "sapphire"],
        ["Ruby", "ruby"],
        ["Topaz", "topaz"],
        ["Coal", "coal"],
        ["Iron ore", "ironore"],
        ["Limestone", "limestone"],
      ]),
    ],
    enabled: true,
    verify: diff("after.items.bag > before.items.bag"),
  },
  {
    code: "items/remote_sell",
    name: "Remote Sell",
    description: "Sells the whole bag to the Goose from anywhere.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: diff("after.items.bag === 0 && after.gold >= before.gold && before.items.bag > 0"),
  },
  {
    code: "items/bag_full",
    name: "Bag Full",
    description: "The streamer's bag counts as full for a while: new ore and gems won't fit.",
    category: "Items",
    fields: [seconds("30", 300)],
    enabled: true,
    verify: diff(
      '(after.effects !== undefined && after.effects["items/bag_full"] > 0 && after.items.cap <= after.items.bag) || after.queued > before.queued',
      600,
    ),
  },
  {
    code: "items/bigger_bag",
    name: "Bigger Bag",
    description: "The streamer's bag holds more for a while.",
    category: "Items",
    fields: [number("extra", "Extra space", "5", 1, 50), seconds("120", 600)],
    enabled: true,
    verify: diff(
      '(after.effects !== undefined && after.effects["items/bigger_bag"] > 0 && after.items.cap > before.items.cap) || after.queued > before.queued',
      600,
    ),
  },
  {
    code: "items/give_slimes",
    name: "Give Slimes",
    description: "Gives the streamer more light slimes to throw.",
    category: "Items",
    fields: [number("count", "Slimes", "3", 1, 50)],
    enabled: true,
    verify: diff("after.slimes > before.slimes"),
  },
  {
    code: "items/take_slimes",
    name: "Take Slimes",
    description: "Takes some of the streamer's light slimes.",
    category: "Items",
    fields: [number("count", "Slimes", "3", 1, 50)],
    enabled: true,
    verify: diff("after.slimes < before.slimes"),
  },
  {
    code: "items/steal_slots",
    name: "Steal Item Slots",
    description: "Steals the potions and items from the streamer's two quick slots.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: diff('after.items.slots.every((s) => s === "") && before.items.slots.some((s) => s !== "")'),
  },
  {
    code: "items/energy_potion",
    name: "Give Energy Potion",
    description: "Puts an energy potion in a free quick slot, or drops it at the streamer's feet.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: consumableGiven,
  },
  {
    code: "items/mana_potion",
    name: "Give Mana Potion",
    description: "Puts a mana potion in a free quick slot, or drops it at the streamer's feet.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: consumableGiven,
  },
  {
    code: "items/pumpkin_bomb",
    name: "Give Pumpkin Bomb",
    description: "Puts a pumpkin bomb in a free quick slot, or drops it at the streamer's feet.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: consumableGiven,
  },
  {
    code: "items/level_up_item",
    name: "Give Level-Up Potion",
    description: "Puts a level-up potion in a free quick slot, or drops it at the streamer's feet.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: consumableGiven,
  },
  {
    code: "items/give_decor",
    name: "Give Decor",
    description: "Gives the streamer a home decoration in a free quick slot, or at their feet.",
    category: "Items",
    fields: [
      select("decor", "Decoration", "random", [
        ["Random", "random"],
        ["Cake", "cake"],
        ["Candle", "candle"],
        ["Dog", "dog"],
        ["Key", "key"],
        ["Goose", "goose"],
      ]),
    ],
    enabled: true,
    verify: consumableGiven,
  },
  {
    code: "items/gacha",
    name: "Free Gacha Roll",
    description: "A free spin on the slime machine: a new slime colour, and the slime count never goes down.",
    category: "Items",
    fields: [],
    enabled: true,
    verify: diff("after.items.gacha > before.items.gacha", 1500),
  },
];

type Design = NonNullable<Command["design"]>;
const d = (intent: Design["intent"], intensity: Design["intensity"], viewerFacing: string): Design => ({
  intent,
  intensity,
  viewerFacing,
  streamerSensitive: false,
});

const DESIGN: Record<string, Design> = {
  "items/gold_drop": d("help", "low", "A bag of gold appears on the floor in front of the streamer."),
  "items/give_gold": d("help", "low", "The gold counter jumps up with a +gold popup."),
  "items/give_magic": d("help", "low", "The magic counter jumps up with a +magic popup."),
  "items/take_gold": d("hinder", "medium", "The Goose takes its cut: the gold counter drops."),
  "items/take_magic": d("hinder", "medium", "The magic counter drops."),
  "items/gold_shower": d("help", "low", "Bags of gold scatter on the floor all around the streamer."),
  "items/magic_shower": d("help", "low", "Magic crystals scatter on the floor all around the streamer."),
  "items/give_gem": d("help", "low", "A gem pops into the streamer's bag."),
  "items/butterfingers": d("hinder", "medium", "The last items vanish from the streamer's bag."),
  "items/lose_bag": d("hinder", "high", "The whole bag is gone, like after passing out."),
  "items/remote_sell": d("help", "medium", "The bag empties and the gold counter jumps, far from the Goose."),
  "items/bag_full": d("hinder", "medium", "The bag counter turns red and nothing more fits."),
  "items/bigger_bag": d("help", "low", "The bag counter shows extra room."),
  "items/give_slimes": d("help", "low", "The light-slime counter goes up."),
  "items/take_slimes": d("hinder", "low", "The light-slime counter goes down."),
  "items/steal_slots": d("hinder", "medium", "Both quick-slot icons go empty."),
  "items/energy_potion": d("help", "low", "An energy potion appears in a quick slot."),
  "items/mana_potion": d("help", "low", "A mana potion appears in a quick slot."),
  "items/pumpkin_bomb": d("help", "low", "A pumpkin bomb appears in a quick slot."),
  "items/level_up_item": d("help", "medium", "A level-up potion appears in a quick slot."),
  "items/give_decor": d("cosmetic", "low", "A cake, candle, dog, key or goose decoration appears for the house."),
  "items/gacha": d("help", "low", "The slime machine spins for free and the slimes change colour."),
};

export const itemsCommands: Command[] = commands.map((command) => ({ ...command, design: DESIGN[command.code] }));
