import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// SHRED A BILLION (Light Triad Games; Unity 6000.0.74 Mono / BepInEx 5). Dig bills out of a vault-sized pile, feed the
// shredder, buy upgrades. Built against the free DEMO (Steam 5472090, build 26673839, a 104.5M bill vault); the full game
// (Steam 5472080, 3.9B bills) releases 2026-11-24 and will need its hooks re-checked before this entry moves to it.
// Design brief: games/unity/Shred A Billion/docs/event-design.md. No lockfile yet, so staging is not auto-published.
//
// Add Bills charges the wallet what shredding those bills would pay, flooring at $0, and can push the pile past the game's
// default total. Removals can take every last bill: viewers can empty the vault and end the demo (the run is unranked from
// its first gift), and after the THANK YOU screen's Keep Playing gifts land again in the empty vault.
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
// No gameplay cap: the vault itself is the limit. A fresh demo vault holds 104.5M bills and physically fits about 590M, and
// 100,000 bills is a visible heap. The example is what verify-game fires for its state-diff.
const amount: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "100000",
  exampleValue: "200000",
  minimum: 1,
  step: 1,
};
// Where Add/Remove Bills act: a heap / craters near the streamer (the default), or an even layer over the whole vault.
// verify-game fires the example, so T4 exercises the everywhere path (its asserts count the columns it changed).
const where: Field = {
  name: "where",
  label: "Where",
  type: "select",
  defaultValue: "near",
  exampleValue: "everywhere",
  options: [
    { label: "Near streamer", value: "near" },
    { label: "Everywhere", value: "everywhere" },
  ],
  ui: { control: "segmented" },
};
// Every timed command defaults to 15 s. A repeat gift extends the running one and never stacks strength.
const seconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "15",
  exampleValue: "15",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
// Started, queued behind its lane, or extending the running one. A per-code counter, because a queued effect can start
// inside the settle window and leave the pending count unchanged.
const timed = (code: string, effect: string) =>
  `(after.effects.accepted["${code}"] ?? 0) > (before.effects.accepted["${code}"] ?? 0) && (${effect} || after.effects.pending > 0)`;
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MOD = "games/unity/Shred A Billion/src/EmbeddedServer.Mod";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "shred-a-billion",
  gameId: "game-shred-a-billion",
  name: "SHRED A BILLION",
  engine: "unity",
  // The demo's app id. The full game is 5472080.
  steamAppId: "5472090",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6163,
    pathPrefix: "/api",
    hmacRequired: true,
    // One file per event family. A new family adds its file here.
    handlerSources: [
      { path: `${MOD}/Money.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Player.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Tools.cs`, prefix: "tool/", pattern: 'Register\\("tool/([a-z-]+)"' },
      { path: `${MOD}/World.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z-]+)"' },
      // --- Wave 2a: native events ---
      { path: `${MOD}/Events.cs`, prefix: "event/", pattern: 'Register\\("event/([a-z-]+)"' },
      { path: `${MOD}/Boosts.cs`, prefix: "boost/", pattern: 'Register\\("boost/([a-z-]+)"' },
      { path: `${MOD}/Player.Native.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Money.Butterfingers.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      // --- Wave 2b: player, screen, jail, reset ---
      { path: `${MOD}/PlayerTricks.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Screen.cs`, prefix: "screen/", pattern: 'Register\\("screen/([a-z-]+)"' },
      { path: `${MOD}/Jail.cs`, prefix: "jail/", pattern: 'Register\\("jail/([a-z-]+)"' },
      { path: `${MOD}/Jail.Escape.cs`, prefix: "jail/", pattern: 'Register\\("jail/([a-z-]+)"' },
      { path: `${MOD}/Reset.cs`, prefix: "game/", pattern: 'Register\\("game/([a-z-]+)"' },
      // --- spectacle kit: one file per show ---
      { path: `${MOD}/Show.BlackHole.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Volcano.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      // --- shows set 1 ---
      { path: `${MOD}/Show.Meteor.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Ufo.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Tornado.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.WhiteHole.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Avalanche.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Blizzard.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      // --- shows set 2 ---
      { path: `${MOD}/Show.Geyser.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Fissure.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.MagnetStorm.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Lightning.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
      { path: `${MOD}/Show.Pinata.cs`, prefix: "money/", pattern: 'Register\\("money/([a-z-]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5472090",
    ipcChannels: [],
  },
  commands: [
    command(
      "money/add",
      "Add Bills",
      "Lands bills on the pile, in front of the streamer or as an even layer over the whole vault, and takes what shredding them would pay out of their wallet.",
      "Money",
      [amount, where],
      // Long enough for the job to finish, so the next command's pile diff does not overlap this one. Everywhere touches
      // thousands of columns; a heap near the streamer touches a few hundred.
      state(
        'after.adds.total > before.adds.total && after.pile.billsLeft > before.pile.billsLeft && after.lastCharge.bills > 0 && after.lastCharge.taken <= after.lastCharge.quoted && (after.adds.where !== "everywhere" || ((after.everywhere.where["add:everywhere"] ?? 0) > (before.everywhere.where["add:everywhere"] ?? 0) && after.everywhere.addColumns > 2000))',
        2800,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A heap of bills piles up in front of the streamer and their wallet drops.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/remove",
      "Remove Bills",
      "Lifts bills out of the pile, near the streamer or as an even layer off the whole vault, and shreds them, paying the streamer the usual reward rate. It can take the last bill.",
      "Money",
      [amount, where],
      state(
        'after.removes.total > before.removes.total && after.pile.billsLeft < before.pile.billsLeft && after.removes.paid > before.removes.paid && (after.removes.where !== "everywhere" || ((after.everywhere.where["remove:everywhere"] ?? 0) > (before.everywhere.where["remove:everywhere"] ?? 0) && after.everywhere.removeColumns > 2000))',
        2800,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Craters open in the pile and bills stream off toward the shredder.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/launch",
      "Launch",
      "Throws the streamer up into the air and off to one side.",
      "Player",
      [],
      state("after.launch.count > before.launch.count && after.launch.rise > 1", 1500),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer is thrown into the air across the vault.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/fast",
      "Fast Speed",
      "The streamer moves 1.75 times faster for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/fast", "after.factors.move === 1.75")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer sprints across the bills.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/slow",
      "Slow Speed",
      "The streamer moves at 40% speed for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/slow", "after.factors.move === 0.4")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The streamer crawls through the bills.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/high-jump",
      "High Jump",
      "The streamer jumps 2.5 times higher for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/high-jump", "after.factors.jump === 2.5")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer leaps off the pile with huge jumps.",
        streamerSensitive: false,
      },
    ),
    command(
      "tool/drop",
      "Drop Tool",
      "The streamer is back to bare hands for the chosen time and can't switch tools. Their tool comes back when it ends.",
      "Tools",
      [seconds],
      // Before the bucket is bought there is nothing to drop: an honest, credited miss.
      state(
        '(after.commands.misses["tool/drop"] ?? 0) > (before.commands.misses["tool/drop"] ?? 0) || ((after.effects.accepted["tool/drop"] ?? 0) > (before.effects.accepted["tool/drop"] ?? 0) && ((after.tools.dropped && after.tools.active === "Hand") || after.effects.pending > 0))',
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's bucket vanishes and they're grabbing bills with bare hands.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/earthquake",
      "Earthquake",
      "The camera shakes and the bills ripple around the streamer for a few seconds.",
      "World",
      [],
      state("after.quake.count > before.quake.count && after.quake.pulses > before.quake.pulses", 1200),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The vault rumbles, the camera shakes and the bills shift under the streamer.",
        streamerSensitive: false,
      },
    ),
    // --- Wave 2a: native events ---
    // The game's own vault events share one queue: a gift starts now when the vault is idle, otherwise right after the
    // running event (natural or gifted) ends. So "queued" is an accepted outcome in these verifies, and so is the credited
    // miss when 8 are already waiting.
    command(
      "event/money-rain",
      "Money Rain",
      "The ceiling vents open and cash rains into the streamer's wallet for 20 seconds. Waits its turn if another vault event is running.",
      "Events",
      [],
      state(
        '(after.commands.misses["event/money-rain"] ?? 0) > (before.commands.misses["event/money-rain"] ?? 0) || ((after.vaultEvents.accepted["event/money-rain"] ?? 0) > (before.vaultEvents.accepted["event/money-rain"] ?? 0) && (after.vaultEvents.current === "MoneyRain" || after.vaultEvents.queued > 0))',
        800,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "MONEY RAIN! The vents open and cash pours down on the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "event/golden-pallet",
      "Golden Pallet",
      "A golden pallet rises out of the bills nearby with a beam of light. The streamer has 45 seconds to reach it for a big payout.",
      "Events",
      [],
      state(
        '(after.commands.misses["event/golden-pallet"] ?? 0) > (before.commands.misses["event/golden-pallet"] ?? 0) || ((after.vaultEvents.accepted["event/golden-pallet"] ?? 0) > (before.vaultEvents.accepted["event/golden-pallet"] ?? 0) && (after.vaultEvents.current === "GoldenPallet" || after.vaultEvents.queued > 0 || (after.vaultEvents.skipped["event/golden-pallet"] ?? 0) > (before.vaultEvents.skipped["event/golden-pallet"] ?? 0)))',
        800,
      ),
      {
        intent: "challenge",
        intensity: "low",
        viewerFacing: "A golden pallet rises from the money and the streamer races to grab it.",
        streamerSensitive: false,
      },
    ),
    command(
      "event/overdrive",
      "Shredder Overdrive",
      "The shredder overheats and pays three times as much for 30 seconds.",
      "Events",
      [],
      state(
        '(after.commands.misses["event/overdrive"] ?? 0) > (before.commands.misses["event/overdrive"] ?? 0) || ((after.vaultEvents.accepted["event/overdrive"] ?? 0) > (before.vaultEvents.accepted["event/overdrive"] ?? 0) && ((after.vaultEvents.current === "ShredderOverdrive" && after.vaultEvents.shredMultiplier > 1) || after.vaultEvents.queued > 0))',
        800,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The shredder glows red hot and every bill pays triple.",
        streamerSensitive: false,
      },
    ),
    command(
      "event/fake-milestone",
      "Fake Milestone",
      'Plays the game\'s "A MILLION BUNDLES SHREDDED!" celebration. Nothing is actually shredded or paid.',
      "Events",
      [],
      // The diff is taken 4.2 s after the celebration starts; the settle also lets the 2.8 s big moment (which refuses
      // gifts) end before the next command.
      state(
        '((after.milestone.count > before.milestone.count && after.milestone.diff !== null) || (after.commands.misses["event/fake-milestone"] ?? 0) > (before.commands.misses["event/fake-milestone"] ?? 0))',
        4600,
      ),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: 'Confetti and "A MILLION BUNDLES SHREDDED!" fill the screen, but it\'s fake.',
        streamerSensitive: false,
      },
    ),
    command(
      "player/knockout",
      "Knockout",
      "The streamer is thrown backwards, flops to the ground and has to get back up.",
      "Player",
      [],
      // Long enough to land, lie down and stand up, so the next throw is not refused as "already knocked down".
      state(
        '(after.knockout.count > before.knockout.count && after.knockout.knockdowns > before.knockout.knockdowns) || (after.commands.misses["player/knockout"] ?? 0) > (before.commands.misses["player/knockout"] ?? 0)',
        4500,
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer gets knocked flat, ragdolls and staggers back up.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/shredder-ride",
      "Shredder Ride",
      "The streamer goes through the shredder and is spat out of the front in a burst of paper.",
      "Player",
      [],
      state(
        '(after.ride.count > before.ride.count && after.ride.spatOut > before.ride.spatOut) || (after.commands.misses["player/shredder-ride"] ?? 0) > (before.commands.misses["player/shredder-ride"] ?? 0)',
        1500,
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer is fed through the shredder and shot out the other side.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/butterfingers",
      "Butterfingers",
      "The streamer's bag bursts and the bills inside fall back onto the pile. Nothing is charged.",
      "Money",
      [],
      // An empty bag (always before the bucket) is an honest, credited miss.
      state(
        '(after.commands.misses["money/butterfingers"] ?? 0) > (before.commands.misses["money/butterfingers"] ?? 0) || (after.butterfingers.count > before.butterfingers.count && after.butterfingers.landed > 0)',
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's bag splits and their bills spill back onto the pile.",
        streamerSensitive: false,
      },
    ),
    command(
      "boost/flight",
      "Flight",
      "The streamer can fly for the chosen time, with the game's own Flight boost. Repeat gifts add time.",
      "Boosts",
      [seconds],
      state(timed("boost/flight", "(after.flight.boost && after.flight.flying)")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer takes off and flies over the pile.",
        streamerSensitive: false,
      },
    ),
    // --- Wave 2b: player, screen, jail, reset ---
    command(
      "player/teleport-top",
      "Teleport to Top",
      "Sends the streamer back up to the spawn walkway at the top of the vault.",
      "Player",
      [],
      state(
        "after.teleport.count > before.teleport.count && after.teleport.teleportCount > before.teleport.teleportCount",
        800,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is yanked out of their hole and back up to the walkway.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/spin",
      "Spin Player",
      "Spins the streamer on the spot for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/spin", "after.tricks.spin === true && after.tricks.spinTurned > before.tricks.spinTurned")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer pirouettes on the spot, unable to aim.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/reverse-controls",
      "Reverse Controls",
      "Forward walks backward and left walks right for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/reverse-controls", "after.tricks.reverse === true")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's controls are reversed.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/moon-gravity",
      "Moon Gravity",
      "Low gravity for the chosen time: every jump becomes a slow, floating leap about 3 m high. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/moon-gravity", "after.tricks.moon === true && after.tricks.gravity < 10")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Gravity drops to the moon's and the streamer floats on every jump.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/tiny",
      "Tiny",
      "Shrinks the streamer to about a third of their size for the chosen time: slower legs, smaller jumps and a giant vault. They grow back once there is room.",
      "Player",
      [seconds],
      // A jailed streamer is refused (a credited miss): a tiny one would slip through the bars.
      state(
        `(after.commands.misses["player/tiny"] ?? 0) > (before.commands.misses["player/tiny"] ?? 0) || ${timed("player/tiny", "after.tricks.tiny === true && after.tricks.standHeight < 1")}`,
        800,
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer shrinks to a fraction of their size.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/spin",
      "Spin Screen",
      "Spins the whole screen like a rolling camera for the chosen time. Repeat gifts add time; it queues behind Upside Down.",
      "Screen",
      [seconds],
      state(
        timed("screen/spin", "after.screen.spin === true && after.screen.cameraFrames > before.screen.cameraFrames"),
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole view rolls round and round.",
        streamerSensitive: true,
      },
    ),
    command(
      "screen/upside-down",
      "Upside Down",
      "Flips the view upside down for the chosen time. Repeat gifts add time; it queues behind Spin Screen.",
      "Screen",
      [seconds],
      state(timed("screen/upside-down", "after.screen.flip === true")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The vault is suddenly upside down.",
        streamerSensitive: true,
      },
    ),
    command(
      "screen/blackout",
      "Blackout",
      "Blacks the screen out for the chosen time. Repeat gifts add time.",
      "Screen",
      [seconds],
      state(timed("screen/blackout", "after.screen.blackout === true && after.screen.blackoutLevel > 0")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The screen goes black; the streamer is digging blind.",
        streamerSensitive: true,
      },
    ),
    command(
      "screen/drunk",
      "Drunk Cam",
      "The camera sways, rolls and wobbles and the streamer staggers for the chosen time. Repeat gifts add time.",
      "Screen",
      [seconds],
      state(timed("screen/drunk", "after.screen.drunk === true && after.screen.drunkLevel > 0")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The camera sways and the streamer staggers.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/mirror",
      "Mirror Vault",
      "Flips the whole view left to right for the chosen time. Repeat gifts add time.",
      "Screen",
      [seconds],
      state(
        timed(
          "screen/mirror",
          "after.screen.mirror === true && after.screen.mirrorFrames > before.screen.mirrorFrames",
        ),
      ),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The whole view flips left to right.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/put",
      "Jail",
      "Locks the streamer in a steel holding cell where they stand, with a countdown. Another jail adds time to the sentence.",
      "Player",
      [
        {
          name: "seconds",
          label: "Duration",
          type: "number",
          defaultValue: "30",
          exampleValue: "15",
          // No maximum: a gift can jail for millions of seconds and every jail adds with no total cap (the mod clamps one
          // gift at int.MaxValue seconds, about 68 years). Jailbreak wipes the lot.
          minimum: 1,
          step: 1,
          ui: { control: "input", suffix: "seconds" },
        },
      ],
      state(
        "after.jail.active === true && after.jail.inside === true && after.jail.cell === true && after.jail.count > before.jail.count && after.jail.remaining > 0",
        800,
      ),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Steel bars slam down around the streamer and the cell counts down their release.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/release",
      "Release from Jail",
      "Opens the cell and frees the streamer. With nobody jailed it does nothing.",
      "Player",
      [],
      state(
        "after.jail.active === false && after.jail.cell === false && after.jail.releases > before.jail.releases",
        800,
      ),
      {
        intent: "social",
        intensity: "low",
        viewerFacing: "The cell door swings open and the streamer is free.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/escape",
      "Jailbreak",
      "The streamer blasts out of the cell and the whole sentence is wiped, however long. With nobody jailed it does nothing.",
      "Player",
      [],
      // T4 fires it after Release from Jail, so there it is a credited miss; a live escape is checked by the state fields.
      state(
        `(after.commands.misses["jail/escape"] ?? 0) > (before.commands.misses["jail/escape"] ?? 0) || (after.jail.escapes > before.jail.escapes && after.jail.active === false && after.jail.cell === false && after.jail.remaining === 0 && after.jail.pending === 0)`,
        800,
      ),
      {
        intent: "help",
        intensity: "high",
        viewerFacing: "The bars blast apart and the streamer is thrown clear of the cell, sentence and all.",
        streamerSensitive: false,
      },
    ),
    command(
      "game/reset",
      "Reset Game",
      "Wipes the run straight away and starts a fresh vault, as the game's own Restart does.",
      "Game Resets",
      [],
      { kind: "none", reason: "Destructive by design; runtime verification would wipe the save." },
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The run is wiped and a brand-new vault begins.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Freezes the vault behind a SAVE ME? countdown (in a hosted co-op game it counts down without freezing). At zero the run is wiped, unless someone sends Reset Game Save first. Another timer adds time.",
      "Game Resets",
      [
        {
          name: "seconds",
          label: "Countdown",
          type: "number",
          defaultValue: "60",
          exampleValue: "60",
          minimum: 5,
          maximum: 600,
          step: 1,
          ui: { control: "input", suffix: "seconds" },
        },
      ],
      state(
        "after.reset.countdownActive === true && after.reset.remaining > 0 && after.reset.startCount > before.reset.startCount && (after.reset.frozen ? after.reset.timeScale === 0 : true)",
      ),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A SAVE ME? countdown freezes the vault while chat races to rescue the run.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-save",
      "Reset Game Save",
      "Stops a running reset countdown, unfreezes the vault and saves the run. With no countdown running it just saves.",
      "Game Resets",
      [],
      state(
        "after.reset.countdownActive === false && after.reset.savedCount > before.reset.savedCount && after.reset.timeScale > 0",
      ),
      {
        intent: "social",
        intensity: "low",
        viewerFacing: "VAULT SAVED! The countdown stops and the run carries on.",
        streamerSensitive: false,
      },
    ),
    // --- spectacle kit: Black Hole and Bill Volcano (Spectacle*.cs, docs/spectacle-guide.md) ---
    command(
      "money/black-hole",
      "Black Hole",
      "A black hole opens over the pile, swallows a crater of bills through a swirling funnel and shreds them for the streamer at the usual reward rate.",
      "Money",
      [amount],
      // Feeding starts about 0.8 s in; the show runs 7-12 s and settles anything it could not reach through Remove Bills.
      // Reads its own moved counter, not the pile total: another show may still be landing bills in the same window.
      state(
        '(after.spectacle.started["money/black-hole"] ?? 0) > (before.spectacle.started["money/black-hole"] ?? 0) && (after.spectacle.moved["money/black-hole"] ?? 0) > (before.spectacle.moved["money/black-hole"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        2500,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing:
          "A black hole tears open over the vault and spirals a crater of bills into itself, then collapses with a bang.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/volcano",
      "Bill Volcano",
      "A volcano erupts out of the pile and rains bills back down around it. The streamer pays what shredding those bills would pay.",
      "Money",
      [amount],
      // The cone breaks through at 2.9 s; the first batch flies up to 7 m high and lands by about 5.2 s. Its own moved counter and the
      // charge, not the pile total: a Black Hole fired just before is still digging in the same window.
      state(
        '(after.spectacle.started["money/volcano"] ?? 0) > (before.spectacle.started["money/volcano"] ?? 0) && (after.spectacle.moved["money/volcano"] ?? 0) > (before.spectacle.moved["money/volcano"] ?? 0) && after.adds.total > before.adds.total && after.chargeTotals.bills > before.chargeTotals.bills && after.chargeTotals.quoted > before.chargeTotals.quoted',
        7000,
      ),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing:
          "A volcano bursts out of the pile and erupts a fountain of bills back into the vault, and the streamer's wallet drops.",
        streamerSensitive: false,
      },
    ),
    // --- shows set 1 ---
    // Meteor, UFO and Tornado bank what they take (Remove Bills rules); White Hole and Avalanche move bills inside the
    // vault (the count never changes, nothing is paid or charged); Cash Blizzard lands bills and charges the streamer
    // (Add Bills rules). Each reads its own moved counter: the previous command's show is still running in the window.
    command(
      "money/meteor",
      "Meteor Strike",
      "A burning meteor smashes into the pile in front of the streamer, blasts a crater of bills into the air and shreds them for the streamer at the usual reward rate.",
      "Money",
      [amount],
      // The meteor lands about 2.3 s in (later when it is part of a shower) and tears out 65% of the crater at once.
      state(
        '(after.spectacle.started["money/meteor"] ?? 0) > (before.spectacle.started["money/meteor"] ?? 0) && (after.spectacle.moved["money/meteor"] ?? 0) > (before.spectacle.moved["money/meteor"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        3500,
      ),
      {
        intent: "help",
        intensity: "high",
        viewerFacing: "A flaming meteor crashes into the vault and blasts a crater of bills sky-high.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/ufo",
      "UFO Abduction",
      "A flying saucer parks over the pile and beams a pit of bills up into its hatch, shredding them for the streamer at the usual reward rate.",
      "Money",
      [amount],
      // The saucer swoops in for 2.4 s; the beam's first pull lands about 2.7 s in.
      state(
        '(after.spectacle.started["money/ufo"] ?? 0) > (before.spectacle.started["money/ufo"] ?? 0) && (after.spectacle.moved["money/ufo"] ?? 0) > (before.spectacle.moved["money/ufo"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        3800,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A UFO swoops into the vault and beams bills up into its hatch.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/tornado",
      "Cash Tornado",
      "A twister wanders across the pile, carving a trench and flinging the bills it lifts into the shredder at the usual reward rate.",
      "Money",
      [amount],
      // The twister pulls from about 0.2 s in.
      state(
        '(after.spectacle.started["money/tornado"] ?? 0) > (before.spectacle.started["money/tornado"] ?? 0) && (after.spectacle.moved["money/tornado"] ?? 0) > (before.spectacle.moved["money/tornado"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        1500,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A tornado of cash tears across the vault, carving a trench through the bills.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/white-hole",
      "White Hole",
      "A vortex drinks bills from the pile in front of the streamer and a white hole sprays them back out on the far side of the vault. No bills are gained or lost.",
      "Money",
      [amount],
      // The first batch lands about 2.8 s in. The running show must have paid and charged nothing.
      state(
        '(after.spectacle.started["money/white-hole"] ?? 0) > (before.spectacle.started["money/white-hole"] ?? 0) && (after.spectacle.moved["money/white-hole"] ?? 0) > (before.spectacle.moved["money/white-hole"] ?? 0) && after.spectacle.shows.filter((s) => s.code === "money/white-hole").every((s) => s.paid === 0 && s.charged === 0)',
        4000,
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing:
          "Bills drain into a vortex at the streamer's feet and spray out of a blazing white hole far away.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/avalanche",
      "Cash Avalanche",
      "A high bank of bills gives way and slides into the hole beside the streamer. No bills are gained or lost.",
      "Money",
      [amount],
      // The first wave arrives about 3.4 s in. The running show must have paid and charged nothing.
      state(
        '(after.spectacle.started["money/avalanche"] ?? 0) > (before.spectacle.started["money/avalanche"] ?? 0) && (after.spectacle.moved["money/avalanche"] ?? 0) > (before.spectacle.moved["money/avalanche"] ?? 0) && after.spectacle.shows.filter((s) => s.code === "money/avalanche").every((s) => s.paid === 0 && s.charged === 0)',
        4500,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A wall of bills breaks loose and slides straight into the streamer's hole.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/blizzard",
      "Cash Blizzard",
      "A storm under the vault roof blows bills back down onto the pile in front of the streamer. The streamer pays what shredding those bills would pay.",
      "Money",
      [amount],
      // The storm gathers for 1.6 s and the first sheet of bills settles by about 3.7 s.
      state(
        '(after.spectacle.started["money/blizzard"] ?? 0) > (before.spectacle.started["money/blizzard"] ?? 0) && (after.spectacle.moved["money/blizzard"] ?? 0) > (before.spectacle.moved["money/blizzard"] ?? 0) && after.adds.total > before.adds.total && after.chargeTotals.bills > before.chargeTotals.bills && after.chargeTotals.quoted > before.chargeTotals.quoted',
        5500,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "A blizzard of cash blows through the vault and heaps bills back onto the pile, and the streamer's wallet drops.",
        streamerSensitive: false,
      },
    ),
    // --- shows set 2 ---
    command(
      "money/geyser",
      "Bill Geyser",
      "Vents open across the pile and blast columns of bills up to the roof, which fly on into the shredder for the streamer at the usual reward rate. Standing on a vent throws the streamer up.",
      "Money",
      [amount],
      // The first vent blows at 1.1 s and pulls within 0.2 s of that. Reads its own moved counter, not the pile total.
      state(
        '(after.spectacle.started["money/geyser"] ?? 0) > (before.spectacle.started["money/geyser"] ?? 0) && (after.spectacle.moved["money/geyser"] ?? 0) > (before.spectacle.moved["money/geyser"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        2000,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Geysers burst out of the pile one after another and blast columns of bills up to the roof.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/fissure",
      "Earthquake Fissure",
      "The vault shakes and a glowing crack splits the pile in front of the streamer. Bills slide over its lips and fall in, and it shreds them for the streamer at the usual reward rate before slamming shut.",
      "Money",
      [amount],
      // The crack gapes past 40% at about 1.3 s, when the first pull lands.
      state(
        '(after.spectacle.started["money/fissure"] ?? 0) > (before.spectacle.started["money/fissure"] ?? 0) && (after.spectacle.moved["money/fissure"] ?? 0) > (before.spectacle.moved["money/fissure"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        2200,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "An earthquake splits the pile open on a molten glow and bills pour into the crack.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/magnet-storm",
      "Magnet Storm",
      "The streamer becomes a magnet: arcs crackle to the pile and bills from all round fly into them, shredded for the streamer at the usual reward rate.",
      "Money",
      [amount],
      // The first pull is on the first frame; 1500 ms leaves a dozen.
      state(
        '(after.spectacle.started["money/magnet-storm"] ?? 0) > (before.spectacle.started["money/magnet-storm"] ?? 0) && (after.spectacle.moved["money/magnet-storm"] ?? 0) > (before.spectacle.moved["money/magnet-storm"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        1500,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The streamer turns into a magnet and streams of bills fly at them from all over the pile.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/lightning",
      "Lightning Strike",
      "Bolts strike the pile, blasting craters of bills into the air and on into the shredder for the streamer at the usual reward rate. A streamer within 3 m is stunned for 2 seconds.",
      "Money",
      [amount],
      // The first bolt fires 0.75 s in and its crater opens over the next four frames.
      state(
        '(after.spectacle.started["money/lightning"] ?? 0) > (before.spectacle.started["money/lightning"] ?? 0) && (after.spectacle.moved["money/lightning"] ?? 0) > (before.spectacle.moved["money/lightning"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        1600,
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing:
          "Lightning slams into the pile and blasts bills into the air; get too close and the streamer is stunned.",
        streamerSensitive: false,
      },
    ),
    command(
      "money/pinata",
      "Piñata",
      "A piñata stuffed with bills drops in front of the streamer. Hit it until it bursts and the bills pour into the shredder at the usual reward rate. Left alone, it bursts by itself after 20 to 30 seconds.",
      "Money",
      [amount],
      // Nobody hits it during a verify, so this waits for it to burst on its own (at most 30 s) and pay out over 0.7 s.
      state(
        '(after.spectacle.started["money/pinata"] ?? 0) > (before.spectacle.started["money/pinata"] ?? 0) && (after.spectacle.moved["money/pinata"] ?? 0) > (before.spectacle.moved["money/pinata"] ?? 0) && after.removes.total > before.removes.total && after.removes.paid > before.removes.paid',
        32000,
      ),
      {
        intent: "challenge",
        intensity: "low",
        viewerFacing: "A piñata full of cash drops in front of the streamer, who has to smack it until it bursts.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
