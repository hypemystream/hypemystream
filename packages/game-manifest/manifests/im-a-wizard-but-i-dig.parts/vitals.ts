import type { Command, Field } from "../../src/schema";
import { effectActive, seconds } from "./shared";

/** Vitals (health, energy, mana, pass-out). Handlers: lua/wd_vitals.lua. */

/** Health is damage taken in energy units, so health amounts are a percent of the energy bar. */
const amount = (defaultValue: string): Field => ({
  name: "percent",
  label: "Amount (% of the energy bar)",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum: 100,
  step: 5,
});

const percent: Field = {
  name: "percent",
  label: "Drain (percent of current)",
  type: "number",
  defaultValue: "50",
  exampleValue: "50",
  minimum: 1,
  maximum: 100,
  step: 5,
};

export const vitalsCommands: Command[] = [
  {
    code: "vitals/hurt",
    name: "Hurt",
    description:
      "Hits the streamer with a painful jolt: the wound eats into their energy bar. Never makes them pass out.",
    category: "Vitals",
    fields: [amount("25")],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 400, assert: "after.health > before.health" },
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Red pain flash, the camera jolts and a red wound eats into the energy bar.",
      streamerSensitive: false,
    },
  },
  {
    code: "vitals/heal",
    name: "Heal",
    description: "Heals the streamer's wounds (the red part of the energy bar).",
    category: "Vitals",
    fields: [amount("100")],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 400, assert: "after.health < before.health" },
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The red wound on the energy bar disappears.",
      streamerSensitive: false,
    },
  },
  {
    code: "vitals/drain_energy",
    name: "Drain Energy",
    description: "Drains part of the streamer's energy. Never makes them pass out.",
    category: "Vitals",
    fields: [percent],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.energy < before.energy" },
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The energy bar drops sharply.",
      streamerSensitive: false,
    },
  },
  {
    code: "vitals/refill_energy",
    name: "Refill Energy",
    description: "Fills the streamer's energy bar back up to full.",
    category: "Vitals",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.energy >= after.maxEnergy - 1" },
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The energy bar jumps to full.",
      streamerSensitive: false,
    },
  },
  {
    code: "vitals/infinite_energy",
    name: "Infinite Energy",
    description: "Digging costs no energy for a while.",
    category: "Vitals",
    fields: [seconds("30", 300)],
    enabled: true,
    verify: effectActive("vitals/infinite_energy"),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The energy bar stays full however much they dig.",
      streamerSensitive: false,
    },
  },
  {
    code: "vitals/drain_mana",
    name: "Drain Mana",
    description: "Drains part of the streamer's mana.",
    category: "Vitals",
    fields: [percent],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.mana < before.mana" },
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The mana bar drops sharply.",
      streamerSensitive: false,
    },
  },
  {
    code: "vitals/refill_mana",
    name: "Refill Mana",
    description: "Fills the streamer's mana bar back up to full.",
    category: "Vitals",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 300, assert: "after.mana >= after.maxMana - 1" },
    design: { intent: "help", intensity: "low", viewerFacing: "The mana bar jumps to full.", streamerSensitive: false },
  },
  {
    code: "vitals/infinite_mana",
    name: "Infinite Mana",
    description: "Wands cost no mana for a while.",
    category: "Vitals",
    fields: [seconds("30", 300)],
    enabled: true,
    verify: effectActive("vitals/infinite_mana"),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The mana bar stays full however much they cast.",
      streamerSensitive: false,
    },
  },
  {
    // Destructive: the game's own pass-out. Off by default; the cost is documented in docs/status/vitals.md.
    code: "vitals/pass_out",
    name: "Pass Out",
    description:
      "DESTRUCTIVE: the streamer passes out and wakes up at home. Every stone in their bag is lost; gold, slimes and level are kept.",
    category: "Vitals",
    fields: [],
    enabled: false,
    verify: { kind: "state-diff", settleMs: 1500, assert: "after.phase === 'dead'" },
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The screen goes black and the streamer wakes up back at home.",
      streamerSensitive: true,
    },
  },
];
