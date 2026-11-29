import type { Command, Field } from "../../src/schema";
import { seconds } from "./shared";

/**
 * Terrain (voxel carve / fill). Handlers: games/unreal/Im-a-Wizard-But-I-Dig/lua/wd_terrain.lua.
 * Status, evidence and tuning: games/unreal/Im-a-Wizard-But-I-Dig/docs/status/terrain.md.
 */

const number = (
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
  step: number,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step,
});

const radius = (defaultValue: number, minimum: number, maximum: number): Field =>
  number("radius", "Radius (cm)", defaultValue, minimum, maximum, 10);

/** At least `n` gifted carves landed (state.voxel.carves counts every RemoveSphere). */
const carved = (n = 1, settleMs = 500): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `after.voxel.carves >= before.voxel.carves + ${n}`,
});

/** At least one fill landed (state.voxel.fills counts every AddSphere). */
const filled = (settleMs = 500): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: "after.voxel.fills > before.voxel.fills",
});

export const terrainCommands: Command[] = [
  {
    code: "terrain/dig_hole",
    name: "Dig Hole",
    description: "Blasts a hole in the rock where the streamer is looking, or in the nearest rock they can see.",
    category: "Terrain",
    fields: [radius(150, 50, 600)],
    enabled: true,
    verify: carved(1, 400),
  },
  {
    code: "terrain/blast_tunnel",
    name: "Blast Tunnel",
    description: "Blasts a tunnel through the rock where the streamer is looking, or into the nearest rock face.",
    category: "Terrain",
    fields: [number("length", "Length (cm)", 1000, 300, 2000, 100), radius(150, 90, 300)],
    enabled: true,
    verify: carved(3),
  },
  {
    code: "terrain/seal_behind",
    name: "Seal Behind",
    description: "A wall of rock seals the tunnel behind the streamer.",
    category: "Terrain",
    fields: [radius(200, 120, 320)],
    enabled: true,
    verify: filled(),
  },
  {
    code: "terrain/seal_ahead",
    name: "Seal Ahead",
    description: "A wall of rock blocks the tunnel right in front of the streamer.",
    category: "Terrain",
    fields: [radius(200, 120, 320)],
    enabled: true,
    verify: filled(),
  },
  {
    code: "terrain/refill_path",
    name: "Refill Path",
    description: "The tunnel the streamer just walked through fills back in with rock.",
    category: "Terrain",
    fields: [number("meters", "Distance (m)", 20, 5, 60, 1), radius(150, 100, 220)],
    enabled: true,
    verify: filled(),
  },
  {
    code: "terrain/cave_in",
    name: "Cave-In",
    description: "The tunnel caves in around the streamer, leaving them a small pocket of air to dig out of.",
    category: "Terrain",
    fields: [radius(320, 240, 450), number("bubble", "Air pocket (cm)", 150, 130, 200, 10)],
    enabled: true,
    verify: filled(),
  },
  {
    code: "terrain/big_boom",
    name: "Big Boom",
    description: "A huge explosion blows a crater in the rock around the streamer, or in the nearest rock face.",
    category: "Terrain",
    fields: [radius(450, 250, 700)],
    enabled: true,
    verify: carved(1),
  },
  {
    code: "terrain/mega_pickaxe",
    name: "Mega Pickaxe",
    description: "The streamer's digging tool digs much bigger holes for a while.",
    category: "Terrain",
    fields: [seconds("30", 300), number("multiplier", "Size multiplier", 4, 2, 8, 1)],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 600,
      assert:
        'after.effects !== undefined && after.effects["terrain/mega_pickaxe"] > 0 && after.terrain.rw > before.terrain.rw',
    },
  },
  {
    code: "terrain/ore_clear",
    name: "Ore Clear",
    description: "Blasts away the rock where the streamer is looking and puts the ore inside it in their bag.",
    category: "Terrain",
    fields: [radius(250, 100, 450)],
    enabled: true,
    verify: carved(1),
  },
  {
    code: "terrain/rewind",
    name: "Rewind the Digging",
    description: "Undoes the streamer's recent digging: every hole from the last minute fills back in.",
    category: "Terrain",
    fields: [number("seconds", "Rewind (seconds)", 60, 10, 180, 5)],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 1500,
      assert: "after.terrain.rewound > before.terrain.rewound",
    },
  },
  {
    code: "terrain/bury_ore",
    name: "Bury the Ore",
    description: "Rock grows back over the ore the streamer has uncovered nearby.",
    category: "Terrain",
    fields: [radius(600, 300, 1200), number("count", "Ore to bury", 12, 1, 40, 1)],
    enabled: true,
    verify: filled(),
  },
  // Last on purpose: while Auto Dig runs, Seal Ahead / Cave-In / Rewind wait for it (core.waitsFor), and
  // verify-game T4 fires the commands in this order.
  {
    code: "terrain/auto_dig",
    name: "Auto Dig",
    description: "The rock in front of the streamer digs itself away for a while, wherever they look.",
    category: "Terrain",
    fields: [seconds("15", 120), radius(110, 60, 200)],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 800,
      assert:
        'after.effects !== undefined && after.effects["terrain/auto_dig"] > 0 && after.voxel.carves > before.voxel.carves',
    },
  },
];
