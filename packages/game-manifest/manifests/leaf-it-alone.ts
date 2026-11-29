import type { Field, GameManifest } from "../src/schema";

// No upper limit on any amount (user request, 2026-10-21): money stops at the balance the game can hold, and leaves
// past the yard's own grow its bonus slots.
const amount: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "100",
  exampleValue: "25",
  minimum: 1,
  step: 1,
  ui: { control: "input", suffix: "dollars" },
};

const leafAmount: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "200",
  exampleValue: "50",
  minimum: 1,
  step: 1,
  ui: { control: "input", suffix: "leaves" },
};

// Leaf amounts for the commands that drop a heap or a tree's worth of leaves.
const leaves = (defaultValue: number): Field => ({
  ...leafAmount,
  defaultValue: String(defaultValue),
  exampleValue: "300",
});

// How long a timed effect lasts; repeat gifts add their time to the running effect.
const seconds = (defaultValue: number, maximum: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: "8",
  minimum: 3,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

// Different strengths retain their own queued turn; identical repeats extend when the queue is clear.
const strength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  exampleValue: "medium",
  options: [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
  ],
  ui: { control: "segmented" },
};

// How far a leaf command reaches; only unlocked plots are ever touched. Near Me keeps the original behaviour.
const spread: Field = {
  name: "spread",
  label: "Spread",
  type: "select",
  defaultValue: "near",
  exampleValue: "near",
  options: [
    { label: "Near Me", value: "near" },
    { label: "Wide Area", value: "wide" },
    { label: "Everywhere", value: "everywhere" },
  ],
  ui: { control: "segmented" },
};

// Verification accepts a visible game-state change, a full-duration queued gift, or a fair repeat extension.
const effectAccepted = (code: string, assertion: string) =>
  `(${assertion}) || (after.effects.queued?.["${code}"]?.seconds ?? 0) > (before.effects.queued?.["${code}"]?.seconds ?? 0) || (after.effects.running?.["${code}"]?.seconds ?? 0) > (before.effects.running?.["${code}"]?.seconds ?? 0)`;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "leaf-it-alone",
  gameId: "game-leaf-it-alone",
  name: "Leaf it Alone",
  engine: "unity",
  steamAppId: "3981100",
  mod: {
    stagingAutopublish: true,
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6139,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Leaf it Alone/src/EmbeddedServer.Plugin/Entry.cs",
        prefix: "money/",
        pattern: 'RegisterRoute\\("POST", "/api/money/([a-z_]+)"',
      },
      {
        path: "games/unity/Leaf it Alone/src/EmbeddedServer.Plugin/Entry.cs",
        prefix: "leaves/",
        pattern: 'RegisterRoute\\("POST", "/api/leaves/([a-z_]+)"',
      },
      {
        path: "games/unity/Leaf it Alone/src/EmbeddedServer.Plugin/Entry.cs",
        prefix: "player/",
        pattern: 'RegisterRoute\\("POST", "/api/player/([a-z_]+)"',
      },
      {
        path: "games/unity/Leaf it Alone/src/EmbeddedServer.Plugin/Entry.cs",
        prefix: "tools/",
        pattern: 'RegisterRoute\\("POST", "/api/tools/([a-z_]+)"',
      },
      {
        path: "games/unity/Leaf it Alone/src/EmbeddedServer.Plugin/Entry.cs",
        prefix: "world/",
        pattern: 'RegisterRoute\\("POST", "/api/world/([a-z_]+)"',
      },
      {
        path: "games/unity/Leaf it Alone/src/EmbeddedServer.Plugin/Entry.cs",
        prefix: "game/",
        pattern: 'RegisterRoute\\("POST", "/api/game/([a-z_]+)"',
      },
    ],
  },
  footprint: { archetype: "self-contained", ownedFolder: "HypeMyStream/LeafItAlone" },
  desktop: { detector: "steam:3981100", ipcChannels: ["leaf-it-alone:status"] },
  // No BepInEx and no launch-time loader DLL: every loader in the game folder at process start crashes this
  // protected IL2CPP build in metadata init (BepInEx/doorstop and a winhttp/version proxy fault identically). The
  // desktop's post-launch injector was removed after antivirus flagged it, so there is no supported loader yet:
  // "none" makes the desktop refuse to install while still cleaning up earlier test installs. The dev harness
  // (scripts/inject-dev.py) still loads the plugin locally.
  engineConfig: {
    engine: "unity",
    port: 6139,
    loader: {
      kind: "none",
      modFolder: "HypeMyStream/LeafItAlone",
      marker: "Leaf.NativeBootstrap.dll",
    },
    antiCheat: null,
  },
  commands: [
    {
      code: "money/add",
      name: "Add Money",
      description: "Adds the configured amount to your balance.",
      category: "Money",
      enabled: true,
      fields: [amount],
      verify: {
        kind: "state-diff",
        settleMs: 100,
        assert: "after.money.balance > before.money.balance",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The streamer's money counter increases by the configured amount.",
        streamerSensitive: false,
      },
    },
    {
      code: "money/remove",
      name: "Remove Money",
      description: "Removes the configured amount from your balance, stopping at zero.",
      category: "Money",
      enabled: true,
      fields: [amount],
      verify: {
        kind: "state-diff",
        settleMs: 100,
        assert: "before.money.balance > 0 && after.money.balance < before.money.balance && after.money.balance >= 0",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's money counter drops, stopping at zero.",
        streamerSensitive: false,
      },
    },
    // Remove comes first: without the bonus-leaf reserve (made when a game session starts), Add can only
    // bring back leaves that have already been collected, and the verification runs commands in manifest order.
    {
      code: "leaves/remove",
      name: "Remove Leaves",
      description:
        "Clears the configured number of leaves near you, across a wide area, or anywhere unlocked; they count as collected.",
      category: "Leaves",
      enabled: true,
      fields: [leafAmount, spread],
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.leaves.remaining < before.leaves.remaining",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The leaves around the streamer whirl up into the sky and the leaf counter drops.",
        streamerSensitive: false,
      },
    },
    {
      code: "leaves/add",
      name: "Add Leaves",
      description:
        "Drops the configured number of leaves near you, across a wide area, or anywhere unlocked. Where you have cleared leaves they come back; elsewhere extra leaves are added.",
      category: "Leaves",
      enabled: true,
      fields: [leafAmount, spread],
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.leaves.remaining > before.leaves.remaining",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "Leaves rain down around the streamer: cleared ones come back, and extra leaves pile on everywhere else.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/bury",
      name: "Bury Player",
      description:
        "Holds you still for 6 seconds while the configured number of leaves pours down onto and around you. Gifts sent during a burial wait their turn.",
      category: "Leaves",
      enabled: true,
      fields: [leaves(50000)],
      verify: {
        kind: "state-diff",
        settleMs: 500,
        // A gift during a running burial waits its turn, so a longer queue counts too.
        assert: effectAccepted(
          "player/bury",
          "after.effects.player.buried === true && (after.leaves.remaining > before.leaves.remaining || after.effects.player.burialsWaiting > before.effects.player.burialsWaiting)",
        ),
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A heap of leaves pours down on top of the streamer, who cannot move until it has landed.",
        streamerSensitive: false,
      },
    },
    {
      code: "leaves/tree",
      name: "Leaf Tree",
      description:
        "Grows a bushy tree near you that drops the configured number of leaves over the chosen time, then shrinks away and scatters them around. Every gift grows its own tree; when there is no room for another, the gift waits its turn.",
      category: "Leaves",
      enabled: true,
      fields: [leaves(2000), seconds(6, 120)],
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "(after.leaves.remaining > before.leaves.remaining && after.effects.world.tree === true) || after.effects.world.treesWaiting > before.effects.world.treesWaiting",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A tree pops up beside the streamer, sheds its leaves, then bursts them across the yard.",
        streamerSensitive: false,
      },
    },
    // Conflicting effects queue in arrival order. Compatible effects can run together.
    {
      code: "player/fast",
      name: "Fast Speed",
      description: "You move faster for the chosen time: 1.5x, 2x, or 3x speed by strength. Repeat gifts add time.",
      category: "Player",
      enabled: true,
      fields: [strength, seconds(20, 300)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted("player/fast", "after.effects.player.speed > before.effects.player.speed"),
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer zooms around the yard.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/slow",
      name: "Slow Speed",
      description: "You move slower for the chosen time: 70%, 50%, or 30% speed by strength. Repeat gifts add time.",
      category: "Player",
      enabled: true,
      fields: [strength, seconds(20, 300)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted("player/slow", "after.effects.player.speed < before.effects.player.speed"),
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer crawls across the yard.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/super_jump",
      name: "Super Jump",
      description: "You jump about four times higher for the chosen time. Repeat gifts add time.",
      category: "Player",
      enabled: true,
      fields: [seconds(20, 300)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted("player/super_jump", "after.effects.player.jumpForce > before.effects.player.jumpForce"),
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer bounces high above the yard.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/freeze",
      name: "Freeze Player",
      description:
        "You cannot move for the chosen time; you can still look around and use your tools. Repeat gifts add time.",
      category: "Player",
      enabled: true,
      fields: [seconds(8, 60)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted("player/freeze", "after.effects.player.frozen === true"),
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is frozen to the spot.",
        streamerSensitive: false,
      },
    },
    // A new yard only has the hand; Big Rake is a miss until the rake is bought.
    {
      code: "tools/big_rake",
      name: "Big Rake",
      description:
        "Puts your rake in your hands, three times wider, and locks tool changes for the chosen time. Needs a rake. Repeat gifts add time.",
      category: "Tools",
      enabled: true,
      fields: [seconds(30, 300)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted(
          "tools/big_rake",
          'before.effects.tools.owned.indexOf("rake") < 0 || (after.effects.tools.rakeWidth > before.effects.tools.rakeWidth && after.effects.tools.active === "rake")',
        ),
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The streamer's rake grows huge and sweeps a wide path.",
        streamerSensitive: false,
      },
    },
    {
      code: "tools/stop",
      name: "Stop Tools",
      description:
        "You cannot use the leaf blower, the rake, or your hand for the chosen time, and your tool disappears. Repeat gifts add time.",
      category: "Tools",
      enabled: true,
      fields: [seconds(15, 120)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted("tools/stop", "after.effects.tools.useLocked === true"),
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's tools vanish and nothing will pick up a leaf.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/night",
      name: "Night Time",
      description:
        "The yard fades to night for the chosen time, with a torch on your view so you can still see the leaves. Repeat gifts add time.",
      category: "World",
      enabled: true,
      fields: [seconds(60, 600)],
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: effectAccepted("world/night", "after.effects.world.night > before.effects.world.night"),
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Night falls over the yard and the streamer rakes by torchlight.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/fog",
      name: "Super Fog",
      description: "Fog rolls into the yard for the chosen time, thicker with more strength. Repeat gifts add time.",
      category: "World",
      enabled: true,
      fields: [strength, seconds(45, 600)],
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: effectAccepted("world/fog", "after.effects.world.fog > before.effects.world.fog"),
      },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "A thick fog swallows the yard.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/wind",
      name: "Wind Gust",
      description:
        "Gusts of wind blow the leaves around you across the yard for the chosen time; stronger wind blows wider and more often. Repeat gifts add time.",
      category: "World",
      enabled: true,
      fields: [strength, seconds(20, 120)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: effectAccepted("world/wind", "after.effects.world.wind === true"),
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Wind streaks whip across the yard and blow the leaves away.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/reset_timer",
      name: "Reset Game Timer",
      description: "Starts a large countdown to a fresh game. Repeat gifts add time. Reset Game Save cancels it.",
      category: "Game",
      enabled: true,
      fields: [seconds(60, 3600)],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert: "after.reset.countdown.active === true && after.reset.countdown.seconds > 0",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A huge garden notice counts down to losing the yard.",
        streamerSensitive: true,
      },
    },
    {
      code: "game/reset_save",
      name: "Reset Game Save",
      description: "Cancels an active reset countdown and displays Game Saved. Your current progress continues.",
      category: "Game",
      enabled: true,
      fields: [],
      verify: {
        kind: "state-diff",
        settleMs: 300,
        assert:
          "after.reset.countdown.active === false && (!before.reset.countdown.active || after.reset.countdown.saved === true)",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "GAME SAVED fills the screen and the streamer keeps their yard.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/reset",
      name: "Reset Game",
      description: "Immediately replaces the current save with a fresh game, losing all progress in that slot.",
      category: "Game",
      enabled: true,
      fields: [],
      verify: {
        kind: "visual",
        hint: "Destructive: current save becomes a fresh yard. Check initial leaves, money, upgrades, and persistence after loading.",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer loses their yard and starts again from scratch.",
        streamerSensitive: true,
      },
    },
  ],
};

export default manifest;
