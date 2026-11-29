import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Every command credits its gifter on the mod's top-centre card, so every command carries the attribution field.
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
const state = (assert: string, settleMs = 400): Verify => ({ kind: "state-diff", settleMs, assert });
const duration = (seconds: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(seconds),
  minimum: 3,
  maximum: 120,
  ui: { control: "slider", suffix: "seconds" },
});
const pushStrength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  options: [
    { label: "Gentle", value: "gentle" },
    { label: "Medium", value: "medium" },
    { label: "Strong", value: "strong" },
  ],
};
// Strength levels shared by Boost and Jump. Boost (mod: BoostStrength) is Low 58 / Medium 101 / High 144 / Max 202,
// toned down 20% then 10% in the showcase; Jump (JumpStrength) scales the game's jump x0.35 / x0.525 / x0.7 / x0.91.
const levelStrength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "high",
  options: [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Max", value: "max" },
  ],
};
// Previous/Next Checkpoint use the game's teleport, which normally flags the save as dev-tooled (off leaderboards);
// the mod restores the flag, and the verify proves it.
const devToolsUntouched = "after.usedDevTools === before.usedDevTools";
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

// A command that lands while the boat is mid-respawn waits ~5 s, then is a credited miss; state-diff asserts
// count the command's own counter so a miss (counter unchanged) fails verification honestly.
const counted = (key: string) => `after.counts.${key} > before.counts.${key}`;

const handlerFamilies = ["boat", "controls", "camera", "world", "physics", "game"];

// Approved design: games/unity/Paddle Paddle Paddle/docs/event-design.md. Commands are added here only once their
// handler is real and verified in-game.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "paddle-paddle-paddle",
  gameId: "game-paddle-paddle-paddle",
  name: "Paddle Paddle Paddle",
  engine: "unity",
  steamAppId: "3570070",
  mod: {
    stagingAutopublish: true,
    port: 6151,
    pathPrefix: "/api",
    hmacRequired: true,
    // The HTTP/HMAC bridge is source-linked from games/unity/_shared; a change there needs a re-ship.
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    handlerSources: handlerFamilies.map((family) => ({
      path: "games/unity/Paddle Paddle Paddle/src/EmbeddedServer.Mod/Effects.cs",
      prefix: `${family}/`,
      pattern: `case "${family}/([a-z_]+)":`,
    })),
  },
  footprint: { archetype: "self-contained", ownedFolder: "BepInEx/plugins/HypeMyStream", sharedRuntime: "bepinex" },
  desktop: { detector: "steam:3570070", ipcChannels: ["paddle-paddle-paddle:status"] },
  commands: [
    command(
      "boat/boost",
      "Boost",
      "Rocket the boat forward with the game's own boost. Can launch it straight into the lava.",
      "Boat",
      [levelStrength],
      state(counted("boost")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing:
          "The boat rockets forward with the boost scream; about a third of the time it flies off the course.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/jump",
      "Jump",
      "Bounce the boat high into the air, like hitting a bounce pad.",
      "Boat",
      [levelStrength],
      state(counted("jump")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Boing — the boat springs into the air and lands wherever physics decides.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/meteor",
      "Meteor",
      "A warning circle appears under the boat and a meteor erupts about two seconds later. Keep paddling to escape it.",
      "Boat",
      [],
      state(counted("meteor")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A red warning circle opens under the boat; if the streamer doesn't paddle clear, it explodes.",
        streamerSensitive: false,
      },
    ),
    command(
      "controls/ice",
      "Ice",
      "The water turns to ice: the boat slides and barely slows down. Repeats add time.",
      "Controls",
      [duration(10)],
      state('after.timed["controls/ice"] > 0 && after.drag < 0.5'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The boat skates around like it's on ice; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "controls/swap_paddles",
      "Swap Paddles",
      "Left and right paddles swap, so the streamer steers the wrong way. Repeats add time.",
      "Controls",
      [duration(10)],
      state('after.timed["controls/swap_paddles"] > 0 && after.switchControls === true'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A and D swap — the streamer paddles the wrong way until the timer runs out.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/upside_down",
      "Upside Down",
      "Flip the camera upside down. Repeats add time.",
      "Camera",
      [duration(10)],
      state('after.timed["camera/upside_down"] > 0 && after.camTurned === true'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The whole view flips upside down; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/respawn",
      "Respawn",
      "Blow up the boat and send it back to the last checkpoint.",
      "World",
      [],
      state(`${counted("respawn")} && after.resets > before.resets`, 900),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The boat explodes with a laugh and respawns at the last checkpoint.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/send_to_start",
      "Send To Start",
      "Send the boat all the way back to the very start of the map, losing all checkpoint progress.",
      "World",
      [],
      state(`${counted("send_to_start")} && after.checkpoint === 0`, 900),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The run resets: the boat is back at the first river with every checkpoint lost.",
        streamerSensitive: true,
      },
    ),
    command(
      "boat/push_left",
      "Push Left",
      "Shove the boat sideways to the left. Strong pushes near a wall can tip it into the lava.",
      "Boat",
      [pushStrength],
      state(`${counted("push_left")} && (after.speed > 1 || after.phase === "dead")`),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing:
          "The boat slides about 6, 12 or 20 metres to the left by strength; near a wall it ends up in the lava.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/push_right",
      "Push Right",
      "Shove the boat sideways to the right. Strong pushes near a wall can tip it into the lava.",
      "Boat",
      [pushStrength],
      state(`${counted("push_right")} && (after.speed > 1 || after.phase === "dead")`),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing:
          "The boat slides about 6, 12 or 20 metres to the right by strength; near a wall it ends up in the lava.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/spin",
      "Spin",
      "Spin the boat around like a top; it comes out facing a new direction.",
      "Boat",
      [],
      state(`${counted("spin")} && after.spinning === true`),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The boat whirls around for a second and a half and points somewhere new.",
        streamerSensitive: false,
      },
    ),
    command(
      "controls/no_paddling",
      "No Paddling",
      "The paddles stop working and the boat drifts. Repeats add time.",
      "Controls",
      [duration(8)],
      state('after.timed["controls/no_paddling"] > 0 && after.noControl === true'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The oars freeze and the boat drifts helplessly until the timer runs out.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/darkness",
      "Darkness",
      "The screen slowly fades to black. Repeats add time.",
      "Camera",
      [duration(8)],
      state('after.timed["camera/darkness"] > 0 && after.darknessLevel > 0'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "The picture fades to near-black (a slow fade, never a flash) with the gifter's name still on screen.",
        streamerSensitive: false,
      },
    ),
    command(
      "physics/low_gravity",
      "Low Gravity",
      "Floaty moon gravity: jumps go about twice as high. Repeats add time.",
      "Physics",
      [duration(15)],
      state('after.timed["physics/low_gravity"] > 0'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Every jump and drop turns floaty, with huge hang time.",
        streamerSensitive: false,
      },
    ),
    command(
      "physics/heavy_boat",
      "Heavy Boat",
      "The boat turns heavy: sluggish on water and it drops like a rock. Repeats add time.",
      "Physics",
      [duration(15)],
      state('after.timed["physics/heavy_boat"] > 0 && after.drag > 1'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The boat wallows on the water and jumps fall short at half height.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/next_checkpoint",
      "Next Checkpoint",
      "Skip the boat ahead to the next checkpoint.",
      "World",
      [],
      state(`${counted("next_checkpoint")} && after.checkpoint > before.checkpoint && ${devToolsUntouched}`, 900),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The boat jumps ahead to the next checkpoint, skipping a section.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/previous_checkpoint",
      "Previous Checkpoint",
      "Send the boat back to the checkpoint before the last one reached.",
      "World",
      [],
      state(`${counted("previous_checkpoint")} && after.checkpoint < before.checkpoint && ${devToolsUntouched}`, 900),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The boat is yanked back one checkpoint and has to redo the section.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/quack_attack",
      "Quack Attack",
      "Every paddle stroke quacks instead of splashing, and a duck floats up the screen (on the paddler's side in co-op). Repeats add time.",
      "Boat",
      [duration(20)],
      state('after.timed["boat/quack_attack"] > 0'),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "QUACK! Each stroke quacks and a duck rises up the screen from the side of whoever paddled.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/wind_storm",
      "Wind Storm",
      "A steady gale shoves the boat sideways while wind streaks race across the screen. Repeats add time.",
      "World",
      [
        {
          name: "direction",
          label: "Direction",
          type: "select",
          defaultValue: "random",
          options: [
            { label: "Random", value: "random" },
            { label: "Left", value: "left" },
            { label: "Right", value: "right" },
          ],
        },
        duration(10),
      ],
      state('after.timed["world/wind_storm:left"] > 0 || after.timed["world/wind_storm:right"] > 0'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Wind streaks sweep across the screen and the boat drifts toward the lava wall.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/slow_motion",
      "Slow Motion",
      "The whole game runs at half speed. Solo and local co-op only. Repeats add time.",
      "World",
      [duration(10)],
      state('after.timed["world/slow_motion"] > 0 && after.timeScale < 1'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Everything slows to half speed, falls included.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/fast_forward",
      "Fast Forward",
      "The whole game runs at 1.5x speed. Solo and local co-op only. Repeats add time.",
      "World",
      [duration(10)],
      state('after.timed["world/fast_forward"] > 0 && after.timeScale > 1'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The game speeds up and every obstacle comes at the streamer faster.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/balloon_lift",
      "Balloon Lift",
      "A bunch of balloons lifts the boat high into the air, then they pop and it drops. Can land in the lava.",
      "Boat",
      [{ ...duration(6), minimum: 3, maximum: 20 }],
      state('after.timed["boat/balloon_lift"] > 0'),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Colourful balloons hoist the boat into the sky; when they pop it plummets wherever it is.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/big",
      "Big Boat",
      "The boat grows to twice its size. Repeats add time.",
      "Boat",
      [duration(15)],
      state("after.boatScale > 1.5"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The boat and its crew balloon to double size and barely fit the river.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/tiny",
      "Tiny Boat",
      "The boat shrinks to half its size. Repeats add time.",
      "Boat",
      [duration(15)],
      state("after.boatScale < 0.75"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The boat shrinks to a tiny dinghy bobbing down the river.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/jail",
      "Jail",
      "Locks the boat in a cage of oars. It stays jailed through a respawn; gifts that would move it wait until release.",
      "Boat",
      [{ ...duration(30), minimum: 5, maximum: 600 }],
      state('after.timed["boat/jail"] > 0 && after.kinematic === true'),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing:
          "A cage of oars, chains and torches traps the boat; the timer at the bottom counts down the sentence.",
        streamerSensitive: false,
      },
    ),
    command(
      "boat/escape_jail",
      "Escape Jail",
      "Breaks the boat out of jail straight away; any gifts that were waiting play out.",
      "Boat",
      [],
      state('before.timed["boat/jail"] > 0 ? !(after.timed["boat/jail"] > 0) && after.kinematic === false : true', 600),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The cage vanishes and the boat paddles free.",
        streamerSensitive: false,
      },
    ),
    // ── Reset trio (same as the other plugins), fired in this order by verify-game. In online co-op the host runs
    // the countdown and both screens show it; either streamer's viewers can start or save it. ──
    command(
      "game/timer",
      "Reset Game Timer",
      "The boat freezes behind a big Save Me? countdown and the run resets when it reaches zero, unless someone saves it. Repeats add time.",
      "Game",
      [
        {
          name: "seconds",
          label: "Countdown (seconds)",
          type: "number",
          defaultValue: "60",
          exampleValue: "60",
          minimum: 5,
          maximum: 600,
          step: 1,
          ui: { control: "slider", suffix: "seconds" },
        },
      ],
      state("after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.frozen === true", 500),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing:
          "A big SAVE ME? countdown freezes the boat; chat has a minute to rescue the run before it resets.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/save",
      "Reset Game Save",
      "Cancels a running reset countdown: the boat unfreezes and Run Saved! shows with the saver's name.",
      "Game",
      [],
      state(
        "before.reset.phase === 'countdown' ? after.reset.saved > before.reset.saved && after.reset.frozen === false : after.reset.frozen === false",
        500,
      ),
      {
        intent: "help",
        intensity: "high",
        viewerFacing: "The countdown vanishes, RUN SAVED! appears with the saver's name and the streamer paddles on.",
        streamerSensitive: false,
      },
    ),
    command(
      "game/reset",
      "Reset Game",
      "Restart the run from the very beginning: run timer, deaths and checkpoints back to zero.",
      "Game",
      [],
      state("after.reset.completed > before.reset.completed && after.checkpoint === 0 && after.timer < 5", 1500),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "RESET! — the run starts over from the first river with a fresh timer.",
        streamerSensitive: true,
      },
    ),
  ],
};

export default manifest;
