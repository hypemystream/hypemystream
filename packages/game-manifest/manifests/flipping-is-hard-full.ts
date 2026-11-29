import type { Command, Field, GameManifest, HandlerSource, Verify } from "../src/schema";

const MOD_DIR = "games/unity/Flipping Is Hard Full/src/EmbeddedServer.Mod";

const handlerSource = (prefix: string, commands: string, part?: string): HandlerSource => ({
  path: `${MOD_DIR}/EffectModule${part ? `.${part}` : ""}.cs`,
  prefix: `${prefix}/`,
  pattern: `RegisterCommand\\("${prefix}\\/(${commands})"`,
});

// Handlers registered through a helper (AddTimed, AddThrow, RegisterPush) in one of the module's parts.
const helperSource = (prefix: string, commands: string, part: string, helper: string): HandlerSource => ({
  path: `${MOD_DIR}/EffectModule.${part}.cs`,
  prefix: `${prefix}/`,
  pattern: `${helper}\\(context, "${prefix}\\/(${commands})"`,
});

const strengthField = (label: string, options: [string, string][], defaultValue: string): Field =>
  selectField(
    "strength",
    label,
    defaultValue,
    options.map(([optionLabel, value]) => ({ label: optionLabel, value })),
  );

const tierField = (label = "Strength"): Field =>
  strengthField(
    label,
    [
      ["Light", "1"],
      ["Medium", "2"],
      ["Heavy", "3"],
    ],
    "2",
  );

// Throwing: what size the props are, how many fly in, and how hard each one hits Flippy.
const throwFields = (count: string): Field[] => [
  selectField("size", "Item size", "1", [
    { label: "Small", value: "0.6" },
    { label: "Normal", value: "1" },
    { label: "Big", value: "1.6" },
    { label: "Huge", value: "2.4" },
  ]),
  numberField("count", "How many", count, 1, 30),
  tierField("Hit strength"),
];

const duration = (defaultValue: string, minimum = 1): Field => ({
  name: "duration",
  label: "Duration (seconds)",
  type: "number",
  defaultValue,
  exampleValue: minimum.toString(),
  minimum,
  step: minimum < 1 ? 0.5 : 1,
});

const numberField = (
  name: string,
  label: string,
  defaultValue: string,
  minimum: number,
  maximum: number,
  step = 1,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum,
  maximum,
  step,
});

const selectField = (
  name: string,
  label: string,
  defaultValue: string,
  options: { label: string; value: string }[],
): Field => ({
  name,
  label,
  type: "select",
  defaultValue,
  exampleValue: defaultValue,
  options,
});

function command(
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  intent: NonNullable<Command["design"]>["intent"],
  intensity: NonNullable<Command["design"]>["intensity"],
  streamerSensitive = false,
): Command {
  return {
    code,
    name,
    description,
    category,
    fields,
    enabled: true,
    verify,
    design: {
      intent,
      intensity,
      viewerFacing: description,
      streamerSensitive,
    },
  };
}

const countChanged = (field: string, settleMs = 500): Verify => ({
  kind: "state-diff",
  settleMs,
  assert: `after.${field} > before.${field}`,
});

// A checkpoint gift that lands while Reset Game is respawning Flippy is held until the fresh run is ready
// (typically 2-5 s), so its count only moves once the hold releases.
const CHECKPOINT_SETTLE_MS = 6000;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "flipping-is-hard-full",
  gameId: "game-flipping-is-hard-full",
  name: "Flipping is Hard",
  engine: "unity",
  // The full game (released 16 October 2026), probed on Steam build 25982618. It is a separate catalog game
  // from the demo (flipping-is-hard, Steam 4111020), so demo installs keep working and the full game installs
  // fresh into its own Steam folder.
  steamAppId: "3826670",
  mod: {
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      handlerSource("checkpoint", "forward|back|respawn"),
      handlerSource("movement", "reverse"),
      handlerSource("jump", "reverse"),
      handlerSource("gravity", "low"),
      handlerSource("physics", "launch|fling"),
      helperSource("phone", "vibrate", "Timed", "AddTimed"),
      helperSource("jump", "disable", "Timed", "AddTimed"),
      helperSource("floor", "icy", "Timed", "AddTimed"),
      helperSource("camera", "invert-mouse", "Timed", "AddTimed"),
      helperSource("weather", "fog", "Timed", "AddTimed"),
      helperSource("push", "left|right|forward|backward", "Push", "RegisterPush"),
      handlerSource("push", "random", "Push"),
      handlerSource("physics", "yeet", "Push"),
      helperSource("throw", "phone|bricks|rocks|donut|crayons|candy|cartridges", "Throw", "AddThrow"),
      handlerSource("throw", "random", "Throw"),
      handlerSource("world", "tornado|meteors|black-hole", "Spectacle"),
      handlerSource("speed", "fast|slow", "Movement"),
      handlerSource("physics", "bouncy", "Movement"),
      handlerSource("game", "reset|timer|save", "Reset"),
      handlerSource("controls", "freeze"),
      handlerSource("cosmetic", "next-skin|random-charm"),
      handlerSource("player", "unstuck|tiny|giant|jail"),
      handlerSource("time", "slow"),
      handlerSource("phone", "shatter"),
      handlerSource("game", "restart"),
      handlerSource("camera", "fov-high|fov-low|upside-down|screen-rotate|screen-shake"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:3826670",
    ipcChannels: ["flipping-is-hard-full:status"],
  },
  commands: [
    command(
      "checkpoint/forward",
      "Next Checkpoint",
      "Move the phone to the next scene checkpoint without changing the selected difficulty or save unlocks.",
      "Checkpoint",
      [],
      countChanged("checkpointForwardCount", CHECKPOINT_SETTLE_MS),
      "help",
      "high",
      true,
    ),
    command(
      "checkpoint/back",
      "Previous Checkpoint",
      "Move the phone back one checkpoint, including in Hard mode where native checkpoints are disabled.",
      "Checkpoint",
      [],
      countChanged("checkpointBackCount", CHECKPOINT_SETTLE_MS),
      "hinder",
      "high",
      true,
    ),
    command(
      "checkpoint/respawn",
      "Restart From Checkpoint",
      "Return to the session checkpoint cursor, or the run start when no checkpoint is selected.",
      "Checkpoint",
      [],
      countChanged("checkpointRespawnCount", 1000),
      "hinder",
      "high",
      true,
    ),
    command(
      "movement/reverse",
      "Reverse Rotation",
      "Reverse the phone's rotation controls for the chosen time. Repeats add time.",
      "Controls",
      [duration("8")],
      countChanged("reverseControlsCount"),
      "challenge",
      "medium",
    ),
    command(
      "jump/reverse",
      "Reverse Jump",
      "Reverse the phone's jump behavior for a short time.",
      "Controls",
      [duration("8")],
      countChanged("reverseJumpCount"),
      "challenge",
      "medium",
    ),
    command(
      "gravity/low",
      "Low Gravity",
      "Make the phone float through low gravity for the chosen time. Repeats add time.",
      "Physics",
      [duration("8"), numberField("multiplier", "Gravity multiplier", "0.35", 0.1, 0.8, 0.05)],
      countChanged("lowGravityCount"),
      "challenge",
      "medium",
    ),
    command(
      "physics/launch",
      "Launch",
      "Blast the phone straight upward with a clamped physics impulse.",
      "Physics",
      [numberField("force", "Launch force", "9", 3, 18)],
      countChanged("launchCount", 1000),
      "chaos",
      "high",
      true,
    ),
    command(
      "physics/fling",
      "Fling Player",
      "Hurl the phone in a random horizontal direction with a strength-scaled physics impulse.",
      "Physics",
      [
        selectField("strength", "Strength", "11", [
          { label: "Light", value: "7" },
          { label: "Medium", value: "11" },
          { label: "Heavy", value: "16" },
        ]),
      ],
      countChanged("flingCount", 750),
      "chaos",
      "high",
      true,
    ),
    command(
      "controls/freeze",
      "Freeze Controls",
      "Stop the local phone responding for a short, recoverable beat.",
      "Controls",
      [duration("3", 0.5)],
      {
        kind: "state-diff",
        settleMs: 250,
        assert:
          "after.freezeCount > before.freezeCount && after.freezeJumpBlocked && after.freezePhysicsLocked && after.lastFreezeError === ''",
      },
      "hinder",
      "medium",
    ),
    command(
      "cosmetic/next-skin",
      "Random Skin",
      "Give the phone a random cover, inside and face from every skin in the game, unlocked or not.",
      "Cosmetic",
      [],
      countChanged("skinChangeCount"),
      "cosmetic",
      "low",
    ),
    command(
      "player/unstuck",
      "Unstuck",
      "Move the phone to a safe point: the game's own recovery spot, or the furthest checkpoint reached.",
      "Recovery",
      [],
      {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.unstuckCount > before.unstuckCount && after.lastUnstuckError === ''",
      },
      "help",
      "low",
    ),
    command(
      "player/tiny",
      "Tiny Phone",
      "Shrink the synchronized player size temporarily, then restore it exactly.",
      "Chaos",
      [duration("8"), numberField("multiplier", "Size multiplier", "0.5", 0.3, 0.8, 0.05)],
      countChanged("tinyCount"),
      "chaos",
      "medium",
      true,
    ),
    command(
      "player/giant",
      "Giant Phone",
      "Enlarge the synchronized player size temporarily, then restore it exactly.",
      "Chaos",
      [duration("8"), numberField("multiplier", "Size multiplier", "1.75", 1.2, 2, 0.05)],
      countChanged("giantCount"),
      "chaos",
      "high",
      true,
    ),
    command(
      "player/jail",
      "Jail",
      "Lock the phone in a floating jail cell until the timer ends, then return it to where it was jailed.",
      "Chaos",
      [numberField("duration", "Duration (seconds)", "10", 1, 120)],
      {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.jailCount > before.jailCount && after.jailActive && after.lastJailError === ''",
      },
      "hinder",
      "high",
      true,
    ),
    command(
      "time/slow",
      "Slow Motion",
      "Slow the whole game down for the chosen time, then restore its original speed. Repeats add time.",
      "Chaos",
      [
        duration("6"),
        selectField("multiplier", "Intensity", "0.5", [
          { label: "Slow", value: "0.8" },
          { label: "Super Slow", value: "0.65" },
          { label: "Medium", value: "0.5" },
          { label: "High", value: "0.35" },
          { label: "Extreme", value: "0.2" },
        ]),
      ],
      countChanged("slowTimeCount"),
      "challenge",
      "medium",
      true,
    ),
    command(
      "phone/shatter",
      "Break Phone",
      "Smash the phone into pieces, then put it back together automatically.",
      "Chaos",
      [duration("4"), numberField("force", "Explosion force", "6", 2, 15)],
      {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.phoneShatterCount > before.phoneShatterCount && after.phoneVisualDestroyed && after.lastPhoneError === ''",
      },
      "chaos",
      "medium",
      true,
    ),
    command(
      "game/restart",
      "Restart Game",
      "Start a fresh run from the very beginning with a fresh run timer (same as Reset Game).",
      "Checkpoint",
      [],
      {
        kind: "state-diff",
        settleMs: 4000,
        assert: "after.restartCount > before.restartCount && after.lastRestartError === ''",
      },
      "hinder",
      "high",
      true,
    ),
    command(
      "camera/fov-high",
      "Super High FOV",
      "Widen the view dramatically. Repeats add time; Super Low FOV waits its turn.",
      "Camera",
      [duration("8"), numberField("fov", "Field of view", "115", 90, 140, 5)],
      {
        kind: "state-diff",
        settleMs: 250,
        assert:
          "after.highFovCount > before.highFovCount && after.highFovActive && after.cameraFov >= 90 && after.lastCameraError === ''",
      },
      "chaos",
      "medium",
      true,
    ),
    command(
      "camera/fov-low",
      "Super Low FOV",
      "Narrow the view dramatically. Repeats add time; Super High FOV waits its turn.",
      "Camera",
      [duration("8"), numberField("fov", "Field of view", "25", 10, 45, 5)],
      {
        kind: "state-diff",
        settleMs: 250,
        assert:
          "after.lowFovCount > before.lowFovCount && after.lowFovActive && after.cameraFov <= 45 && after.lastCameraError === ''",
      },
      "challenge",
      "high",
      true,
    ),
    command(
      "camera/upside-down",
      "Upside Down",
      "Rotate the game view by 180 degrees. Screen Rotate queues behind it without losing time.",
      "Camera",
      [duration("6")],
      {
        kind: "state-diff",
        settleMs: 250,
        assert:
          "after.upsideDownCount > before.upsideDownCount && after.upsideDownActive && after.cameraDutch > 170 && after.lastCameraError === ''",
      },
      "challenge",
      "high",
      true,
    ),
    command(
      "camera/screen-rotate",
      "Screen Rotate",
      "Continuously spin the game view. Upside Down queues behind it without interrupting the active effect.",
      "Camera",
      [duration("6"), numberField("speed", "Degrees per second", "150", 45, 360, 15)],
      {
        kind: "state-diff",
        settleMs: 250,
        assert:
          "after.screenRotateCount > before.screenRotateCount && after.screenRotateActive && after.lastCameraError === ''",
      },
      "chaos",
      "high",
      true,
    ),
    command(
      "camera/screen-shake",
      "Screen Shake",
      "Shake the view while other camera effects continue. Repeats add to the remaining duration.",
      "Camera",
      [
        duration("5", 0.5),
        numberField("intensity", "Shake intensity", "2", 0.5, 5, 0.5),
        numberField("frequency", "Shake frequency", "3", 1, 8, 0.5),
      ],
      {
        kind: "state-diff",
        settleMs: 250,
        assert:
          "after.screenShakeCount > before.screenShakeCount && after.screenShakeActive && after.lastCameraError === ''",
      },
      "chaos",
      "medium",
      true,
    ),
    command(
      "phone/vibrate",
      "Vibrate",
      "Make the phone buzz and shake on its own for the chosen time. Repeats add time.",
      "Chaos",
      [duration("10")],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.vibrateCount > before.vibrateCount && after.vibrateActive && after.vibrateError === ''",
      },
      "challenge",
      "medium",
    ),
    command(
      "jump/disable",
      "No Jump",
      "Turn off the phone's jump for the chosen time. Repeats add time.",
      "Controls",
      [duration("10")],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.noJumpCount > before.noJumpCount && after.noJumpActive && after.jumpBlocked",
      },
      "hinder",
      "medium",
    ),
    command(
      "floor/icy",
      "Icy Floor",
      "Make every surface slippery for the chosen time. Repeats add time.",
      "Physics",
      [duration("10")],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.icyFloorCount > before.icyFloorCount && after.icyFloorActive && after.phoneIcy",
      },
      "challenge",
      "medium",
    ),
    command(
      "speed/fast",
      "Fast Speed",
      "Make the phone flip and spin faster for the chosen time. Slow Speed waits its turn.",
      "Controls",
      [
        duration("10"),
        selectField("multiplier", "Speed", "1.6", [
          { label: "Fast", value: "1.3" },
          { label: "Faster", value: "1.6" },
          { label: "Fastest", value: "2" },
        ]),
      ],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.fastSpeedCount > before.fastSpeedCount && after.speedActive && after.lastSpeedError === ''",
      },
      "chaos",
      "medium",
    ),
    command(
      "speed/slow",
      "Slow Speed",
      "Make the phone flip and spin slower for the chosen time. Fast Speed waits its turn.",
      "Controls",
      [
        duration("10"),
        selectField("multiplier", "Speed", "0.5", [
          { label: "Slow", value: "0.75" },
          { label: "Slower", value: "0.5" },
          { label: "Slowest", value: "0.3" },
        ]),
      ],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.slowSpeedCount > before.slowSpeedCount && after.speedActive && after.lastSpeedError === ''",
      },
      "hinder",
      "medium",
    ),
    command(
      "physics/bouncy",
      "Bouncy",
      "The phone starts bouncing around on its own for the chosen time. Repeats add time.",
      "Physics",
      [
        duration("10"),
        selectField("strength", "Bounce strength", "6", [
          { label: "Light", value: "4" },
          { label: "Medium", value: "6" },
          { label: "Heavy", value: "8" },
        ]),
      ],
      {
        kind: "state-diff",
        settleMs: 800,
        assert:
          "after.bouncyCount > before.bouncyCount && after.bounceHops > before.bounceHops && after.lastBouncyError === ''",
      },
      "chaos",
      "high",
      true,
    ),
    command(
      "cosmetic/random-charm",
      "Random Charm",
      "Hang a random charm on the phone from every charm in the game, unlocked or not.",
      "Cosmetic",
      [],
      {
        kind: "state-diff",
        settleMs: 750,
        assert: "after.charmChangeCount > before.charmChangeCount && after.lastSkinError === ''",
      },
      "cosmetic",
      "low",
    ),
    command(
      "camera/invert-mouse",
      "Inverted Mouse",
      "Flip the camera's look controls for the chosen time. Repeats add time.",
      "Controls",
      [duration("10")],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.invertMouseCount > before.invertMouseCount && after.invertMouseActive && after.lookInverted",
      },
      "challenge",
      "medium",
    ),
    command(
      "weather/fog",
      "Thick Fog",
      "Roll in a white-out fog that leaves only a small clear patch around Flippy. Repeats add time.",
      "Chaos",
      [duration("15")],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.fogCount > before.fogCount && after.fogActive && after.fogError === ''",
      },
      "challenge",
      "high",
      true,
    ),
    ...(
      [
        ["left", "Push Left", "Shove the phone to the left of the camera."],
        ["right", "Push Right", "Shove the phone to the right of the camera."],
        ["forward", "Push Forward", "Shove the phone away from the camera."],
        ["backward", "Push Backward", "Shove the phone back towards the camera."],
        ["random", "Push Random", "Shove the phone left, right, forward or backward at random."],
      ] as const
    ).map(([direction, name, description]) =>
      command(
        `push/${direction}`,
        name,
        `${description} Waits while the phone is frozen.`,
        "Physics",
        [
          strengthField(
            "Strength",
            [
              ["Light", "5"],
              ["Medium", "8"],
              ["Heavy", "12"],
            ],
            "8",
          ),
        ],
        countChanged("pushCount"),
        "chaos",
        "medium",
      ),
    ),
    command(
      "physics/yeet",
      "Yeet",
      "Throw the phone a long way forward and up with a spin. Waits while the phone is frozen.",
      "Physics",
      [
        strengthField(
          "Strength",
          [
            ["Big", "16"],
            ["Huge", "22"],
            ["Mega", "30"],
          ],
          "22",
        ),
      ],
      countChanged("yeetCount"),
      "chaos",
      "high",
      true,
    ),
    ...(
      [
        ["phone", "Throw Phone", "Throw a phone in a random skin at Flippy.", "1"],
        ["bricks", "Throw Bricks", "Throw a handful of toy bricks at Flippy.", "5"],
        ["rocks", "Throw Rocks", "Throw rocks at Flippy.", "3"],
        ["donut", "Throw Donut", "Throw a giant frosted donut at Flippy.", "1"],
        ["crayons", "Throw Crayons", "Throw crayons at Flippy.", "4"],
        ["candy", "Throw Candy", "Throw marshmallows and sweets at Flippy.", "6"],
        ["cartridges", "Throw Game Cartridges", "Throw GameDude cartridges at Flippy.", "2"],
        ["random", "Throw Random", "Throw something random from the level at Flippy.", "1"],
      ] as const
    ).map(([item, name, description, count]) =>
      command(
        `throw/${item}`,
        name,
        `${description} Choose the size, how many and how hard they hit.`,
        "Throwing",
        throwFields(count),
        {
          kind: "state-diff",
          settleMs: 2500,
          assert:
            "after.throwCount > before.throwCount && after.projectilesSpawned > before.projectilesSpawned && after.lastThrowError === ''",
        },
        "chaos",
        "medium",
      ),
    ),
    command(
      "world/tornado",
      "Tornado",
      "A tornado rolls in towards Flippy, spins him up inside it and throws him out.",
      "Chaos",
      [duration("12", 3), tierField()],
      {
        kind: "state-diff",
        settleMs: 1000,
        assert:
          "after.tornadoCount > before.tornadoCount && after.tornadoesLive > 0 && after.lastSpectacleError === ''",
      },
      "chaos",
      "high",
      true,
    ),
    command(
      "world/meteors",
      "Meteor Shower",
      "Flaming meteors rain down where Flippy is heading and knock him around. Repeats add time.",
      "Chaos",
      [duration("10", 2), tierField()],
      {
        kind: "state-diff",
        settleMs: 3000,
        assert:
          "after.meteorShowerCount > before.meteorShowerCount && after.meteorImpacts > before.meteorImpacts && after.lastSpectacleError === ''",
      },
      "chaos",
      "high",
      true,
    ),
    command(
      "world/black-hole",
      "Black Hole",
      "A black hole opens next to Flippy, drags him in and spits him out at the checkpoint before where he was.",
      "Chaos",
      [
        strengthField(
          "Size",
          [
            ["Small", "1"],
            ["Medium", "2"],
            ["Large", "3"],
          ],
          "2",
        ),
      ],
      {
        kind: "state-diff",
        settleMs: 14000,
        assert: "after.blackHoleSwallows > before.blackHoleSwallows && after.lastSpectacleError === ''",
      },
      "hinder",
      "high",
      true,
    ),
    // ── Reset trio, fired in this order by verify-game ──
    command(
      "game/reset",
      "Reset Game",
      "Erase this run and restart from the very beginning with a fresh run timer.",
      "Game",
      [],
      {
        kind: "state-diff",
        settleMs: 15000,
        assert: "after.reset.completed > before.reset.completed && after.reset.phase === 'idle'",
      },
      "hinder",
      "high",
      true,
    ),
    command(
      "game/timer",
      "Reset Game Timer",
      "The game freezes behind a big Save Me? countdown and resets when it reaches zero, unless someone saves it.",
      "Game",
      [
        {
          name: "seconds",
          label: "Countdown (seconds)",
          type: "number",
          defaultValue: "60",
          exampleValue: "60",
          minimum: 1,
          maximum: 600,
          step: 1,
          ui: { control: "slider", suffix: "seconds" },
        },
      ],
      {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.gameFrozen === true",
      },
      "challenge",
      "high",
      true,
    ),
    command(
      "game/save",
      "Reset Game Save",
      "Cancels a running reset countdown, play resumes and Game Saved! shows for a few seconds.",
      "Game",
      [],
      {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.reset.phase === 'idle' && (after.reset.cancelled > before.reset.cancelled || before.reset.phase !== 'countdown') && after.reset.gameFrozen === false",
      },
      "help",
      "high",
    ),
  ],
};

export default manifest;
