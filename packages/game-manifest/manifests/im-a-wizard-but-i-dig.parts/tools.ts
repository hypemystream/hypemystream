import type { Command, Field } from "../../src/schema";
import { seconds, select } from "./shared";

/**
 * Tools & XP (timed tool swaps, tool unlocks, XP and level-ups). Handlers: lua/wd_tools.lua.
 * All tool swaps share one resource, so a second swap queues behind the running one; every swap gives
 * the streamer's own tool back afterwards (and during the game's save, so it is never persisted).
 */

const diff = (assert: string, settleMs = 600): Command["verify"] => ({ kind: "state-diff", settleMs, assert });

const duration: Field = { ...seconds("30", 300), minimum: 5 };

const amount = (defaultValue: string): Field => ({
  name: "amount",
  label: "XP",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum: 5000,
  step: 10,
});

/** The held tool is now `weaponClass`, or the swap queued behind a running one. */
const swapped = (weaponClass: string): Command["verify"] =>
  diff(`after.tool === "${weaponClass}" || after.queued > before.queued`);

const swap = (code: string, name: string, description: string, weaponClass: string): Command => ({
  code,
  name,
  description,
  category: "Tools",
  fields: [duration],
  enabled: true,
  verify: swapped(weaponClass),
});

export const toolsCommands: Command[] = [
  swap(
    "tools/super_wand",
    "Super Wand",
    "Hands the streamer the Enchanted Wand for a while, then gives their own tool back.",
    "Weapon_SuperWand_C",
  ),
  swap(
    "tools/laser_wand",
    "Laser Wand",
    "Hands the streamer the Laser Wand for a while, then gives their own tool back.",
    "Weapon_LaserWand_C",
  ),
  swap(
    "tools/crystal_redeemer",
    "Crystal Redeemer 9000",
    "Hands the streamer the Crystal Redeemer 9000 for a while, then gives their own tool back.",
    "Weapon_CrystalRedeemer9000_C",
  ),
  swap(
    "tools/diamond_pickaxe",
    "Diamond Pickaxe",
    "Hands the streamer the Diamond Pickaxe for a while, then gives their own tool back.",
    "Weapon_DaemondPickaxe_C",
  ),
  swap(
    "tools/fork_only",
    "Fork Only",
    "Takes the streamer's tool away and leaves them digging with a bent fork for a while.",
    "Weapon_Fork_C",
  ),
  swap(
    "tools/glove_only",
    "Glove Only",
    "Takes the streamer's tool away and leaves them with the Thunder Gauntlet for a while.",
    "Weapon_Glove_C",
  ),
  {
    code: "tools/unlock",
    name: "Unlock Tool",
    description: "Permanently unlocks a tool the streamer has not bought yet.",
    category: "Tools",
    fields: [
      select("tool", "Tool", "random", [
        ["Random locked tool", "random"],
        ["Pickaxe", "pickaxe"],
        ["Red Pickaxe", "red_pickaxe"],
        ["Diamond Pickaxe", "diamond_pickaxe"],
        ["Wand", "wand"],
        ["Super Wand", "super_wand"],
        ["Vacuum Wand", "vacuum_wand"],
        ["Glove", "glove"],
        ["Laser Wand", "laser_wand"],
        ["Crystal Redeemer 9000", "crystal_redeemer"],
      ]),
    ],
    enabled: true,
    verify: diff("after.tools.owned > before.tools.owned"),
  },
  {
    code: "tools/xp_boost",
    name: "XP Boost",
    description: "Gives the streamer XP. Level-ups happen the normal way, one at a time.",
    category: "Tools",
    fields: [amount("100")],
    enabled: true,
    verify: diff("after.exp > before.exp || after.lvl > before.lvl"),
  },
  {
    code: "tools/take_xp",
    name: "Take XP",
    description: "Takes XP away from the streamer's bar. It never takes away a level.",
    category: "Tools",
    fields: [amount("100")],
    enabled: true,
    verify: diff("after.exp < before.exp && after.lvl === before.lvl"),
  },
  {
    code: "tools/level_up",
    name: "Instant Level Up",
    description: "Fills the XP bar so the game's level-up picker opens for the streamer.",
    category: "Tools",
    fields: [],
    enabled: true,
    verify: diff("after.exp >= after.expMax || after.lvl > before.lvl"),
  },
];
