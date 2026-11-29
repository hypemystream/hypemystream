import type { Command, Field } from "../../src/schema";
import { moved, seconds } from "./shared";

/** Movement (launch, teleport, speed, jump, gravity, friction, float). Handlers: lua/wd_movement.lua. */

const number = (
  name: string,
  label: string,
  defaultValue: string,
  minimum: number,
  maximum: number,
  step: number,
): Field => ({ name, label, type: "number", defaultValue, exampleValue: defaultValue, minimum, maximum, step });

/**
 * The timed effect is running AND its telemetry value in state.movement moved the expected way.
 * (`effects` can be trimmed from a full 4 KB state, so the telemetry is the load-bearing half.)
 */
const timed = (code: string, telemetry: string, opts: { sharesResource?: boolean } = {}): Command["verify"] => ({
  kind: "state-diff",
  settleMs: 600,
  // Effects on a shared resource (speed / jump / gravity) queue behind the active one instead of
  // cancelling a paid effect; being queued is the correct outcome then.
  assert: `((after.effects === undefined || after.effects["${code}"] > 0) && ${telemetry})${
    opts.sharesResource ? " || after.queued > before.queued" : ""
  }`,
});

// Order is part of the verify-game T4 spec (it fires in manifest order): Forced Nap wakes them in bed,
// Teleport Stone lands in the front yard, Send Back (60 s) returns them to the test tunnel, and Shove Back
// runs there (they wake facing away from the bed, and the stone landing has the yard bank right behind, so
// both block the launch within a frame). The vitals / items / tools / world / jail commands then run
// outside every protected zone (the house, bed and stone landing refuse world hazards and props).
export const movementCommands: Command[] = [
  {
    code: "movement/sent_home",
    name: "Sent Home",
    description: "Teleports the streamer to their front door.",
    category: "Movement",
    fields: [],
    enabled: true,
    verify: moved(400, 500),
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The streamer is teleported all the way home, losing all their depth.",
      streamerSensitive: true,
    },
  },
  {
    code: "movement/cursed_teleport",
    name: "Cursed Teleport",
    description: "Teleports the streamer to a random spot they already dug through.",
    category: "Movement",
    fields: [],
    enabled: true,
    verify: { kind: "state-diff", settleMs: 500, assert: "(after.movement?.tp ?? 0) > (before.movement?.tp ?? 0)" },
    design: {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The streamer vanishes and reappears somewhere random along their tunnels.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/forced_nap",
    name: "Forced Nap",
    description: "The streamer falls asleep on the spot and wakes up in bed.",
    category: "Movement",
    fields: [],
    enabled: true,
    // ForceSleep: phase `sleeping` for ~7.5 s, then the game wakes them at the bed (BadTeleportPoint,
    // -860 / 1259). Settle through the whole nap: the streamer must be back in control, in bed, and the
    // next command is not fired at a sleeping streamer.
    verify: {
      kind: "state-diff",
      settleMs: 11000,
      assert:
        '(after.movement?.naps ?? 0) > (before.movement?.naps ?? 0) && after.phase === "playing" && Math.hypot(after.player.position.x + 860, after.player.position.y - 1259) < 300',
    },
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The streamer passes out on the spot and wakes up in bed at home.",
      streamerSensitive: true,
    },
  },
  {
    code: "movement/teleport_stone",
    name: "Teleport Stone",
    description: "Uses a teleport stone on the streamer, just like eating one in the game.",
    category: "Movement",
    fields: [],
    enabled: true,
    verify: moved(400, 4500),
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "A teleport stone whisks the streamer back to the front yard.",
      streamerSensitive: true,
    },
  },
  {
    code: "movement/send_back",
    name: "Send Back",
    description: "Teleports the streamer back to where they were a while ago.",
    category: "Movement",
    fields: [number("seconds", "Seconds back", "60", 5, 180, 5)],
    enabled: true,
    verify: {
      kind: "state-diff",
      settleMs: 500,
      assert: "(after.movement?.tp ?? 0) > (before.movement?.tp ?? 0)",
    },
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The streamer is yanked back to where they were a minute ago.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/shove_back",
    name: "Shove Back",
    description: "Launches the streamer backwards, away from where they are looking.",
    category: "Movement",
    fields: [number("strength", "Strength", "1500", 300, 4000, 100)],
    enabled: true,
    // Moved > 150 cm, or (a wall right behind stopped the flight) the game applied at least half the
    // launch speed: `lv` is the peak horizontal speed the mod measured in the 0.5 s after the launch.
    verify: {
      kind: "state-diff",
      settleMs: 1200,
      assert:
        "Math.hypot(after.player.position.x - before.player.position.x, after.player.position.y - before.player.position.y) > 150 || ((after.movement?.launches ?? 0) > (before.movement?.launches ?? 0) && (after.movement?.lv ?? 0) >= 0.5 * Number(params.strength))",
    },
    design: {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "The streamer is blasted backwards a few metres.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/slow",
    name: "Slow Legs",
    description: "The streamer walks much slower for a while.",
    category: "Movement",
    fields: [seconds("30"), number("factor", "Speed multiplier", "0.4", 0.1, 0.9, 0.05)],
    enabled: true,
    verify: timed("movement/slow", "after.movement?.ws < before.movement?.ws", { sharesResource: true }),
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer trudges along in slow motion.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/fast",
    name: "Speed Up",
    description: "The streamer runs much faster for a while.",
    category: "Movement",
    fields: [seconds("30"), number("factor", "Speed multiplier", "2", 1.2, 4, 0.1)],
    enabled: true,
    verify: timed("movement/fast", "after.movement?.ws > before.movement?.ws", { sharesResource: true }),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The streamer zooms around at double speed.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/super_jump",
    name: "Super Jump",
    description: "The streamer jumps much higher for a while, with no fall damage.",
    category: "Movement",
    fields: [seconds("30"), number("factor", "Jump multiplier", "2", 1.2, 3, 0.1)],
    enabled: true,
    verify: timed("movement/super_jump", "after.movement?.jz > before.movement?.jz", { sharesResource: true }),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The streamer leaps twice as high.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/no_jump",
    name: "No Jump",
    description: "The streamer cannot jump for a while.",
    category: "Movement",
    fields: [seconds("30")],
    enabled: true,
    verify: timed("movement/no_jump", "after.movement?.jz === 0", { sharesResource: true }),
    design: {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "The streamer's jump button stops working.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/double_jump",
    name: "Double Jump",
    description: "The streamer can jump again in mid-air for a while.",
    category: "Movement",
    fields: [seconds("30"), number("jumps", "Jumps in a row", "2", 2, 5, 1)],
    enabled: true,
    verify: timed("movement/double_jump", "after.movement?.jm >= 2"),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The streamer can jump again in mid-air.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/moon_gravity",
    name: "Moon Gravity",
    description: "Low gravity: big floaty jumps for a while, with no fall damage.",
    category: "Movement",
    fields: [seconds("30"), number("scale", "Gravity multiplier", "0.3", 0.1, 0.8, 0.05)],
    enabled: true,
    verify: timed("movement/moon_gravity", "after.movement?.g < before.movement?.g", { sharesResource: true }),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "Floaty moon jumps that hang in the air.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/heavy",
    name: "Heavy",
    description: "Heavy gravity: the streamer barely gets off the ground for a while.",
    category: "Movement",
    fields: [seconds("30"), number("scale", "Gravity multiplier", "2.5", 1.5, 4, 0.1)],
    enabled: true,
    verify: timed("movement/heavy", "after.movement?.g > before.movement?.g", { sharesResource: true }),
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer is so heavy they can barely hop.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/ice",
    name: "Ice Floor",
    description: "The ground turns slippery: the streamer slides around for a while.",
    category: "Movement",
    fields: [seconds("30")],
    enabled: true,
    verify: timed("movement/ice", "after.movement?.fr < before.movement?.fr"),
    design: {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer slips and slides like the floor is ice.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/magic_boots",
    name: "Magic Boots",
    description: "Puts the game's magic boots on the streamer for a while.",
    category: "Movement",
    fields: [seconds("30")],
    enabled: true,
    verify: timed("movement/magic_boots", "after.movement?.boots === true"),
    design: {
      intent: "help",
      intensity: "medium",
      viewerFacing: "Sparkling magic boots let the streamer fly by holding jump in mid-air.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/float",
    name: "Float",
    description: "The streamer floats up and hovers for a few seconds, then lands softly.",
    category: "Movement",
    fields: [seconds("8", 60), number("height", "Rise (cm)", "300", 100, 800, 50)],
    enabled: true,
    verify: timed("movement/float", "after.movement?.mode === 5"),
    design: {
      intent: "help",
      intensity: "low",
      viewerFacing: "The streamer drifts up into the air and hovers before landing softly.",
      streamerSensitive: false,
    },
  },
  {
    code: "movement/freeze",
    name: "Freeze",
    description: "The streamer cannot walk for a few seconds.",
    category: "Movement",
    fields: [seconds("5", 30)],
    enabled: true,
    verify: timed("movement/freeze", "after.movement?.frozen === true"),
    design: {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "The streamer is frozen in place for a few seconds.",
      streamerSensitive: false,
    },
  },
];
