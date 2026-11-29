import type { Command } from "../../src/schema";
import { seconds } from "./shared";

/**
 * Jail (a cell of iron bars around the streamer, above ground or in a tunnel). Handlers:
 * lua/wd_jail.lua. state.jail = { active, left, total, count, waiting, ... } (see the module).
 *
 * T4 fires in this order: Jail starts a cell, Remove Jail Time takes some off, Release ends it.
 */
export const jailCommands: Command[] = [
  {
    code: "jail/jail",
    name: "Jail",
    description:
      "Locks the streamer in a cell of iron bars right where they stand, even deep in a tunnel. More Jail adds time; teleports and shoves sent meanwhile wait until release.",
    category: "Jail",
    fields: [seconds("60", 3600)],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 800,
      assert: "after.jail?.active === true && (after.jail?.left ?? 0) > 0",
    },
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing:
        "Iron bars slam down around the streamer with a big countdown; they can't get out until it runs out.",
      streamerSensitive: false,
    },
  },
  {
    code: "jail/remove_time",
    name: "Remove Jail Time",
    description: "Takes time off the jail countdown; at zero the streamer is released.",
    category: "Jail",
    fields: [
      {
        name: "seconds",
        label: "Seconds",
        type: "number",
        defaultValue: "15",
        exampleValue: "5",
        minimum: 1,
        maximum: 3600,
        step: 1,
      },
    ],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 400,
      // T4 runs it right after Jail (example 10 s), so the cell is up and the countdown must drop.
      assert:
        "before.jail?.active === true && (after.jail?.active === false || (after.jail?.left ?? 0) < (before.jail?.left ?? 0))",
    },
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The jail countdown drops; at zero the bars vanish.",
      streamerSensitive: false,
    },
  },
  {
    code: "jail/release",
    name: "Release from Jail",
    description: "Sets the streamer free from Jail right away, back where they were caught.",
    category: "Jail",
    fields: [],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 400,
      assert: "after.jail?.active === false",
    },
    design: {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The bars vanish and the streamer is free; anything that waited for the jail happens now.",
      streamerSensitive: false,
    },
  },
];
