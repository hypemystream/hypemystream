import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// One Million Coins (Oyen Umi Games, Unity 6000.6 Mono). The vault holds exactly 1,000,000 physical coins and a
// save only loads when the pile's remaining count equals 1,000,000 - collected, so every coin command moves real
// coins (pile -> bank, and score -> pile) instead of changing a counter. The first accepted gift of a run clears
// the game's own speedrun-leaderboard eligibility. See games/unity/One Million Coins/docs/event-design.md and
// README.md.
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
// No gameplay cap: the handler moves as much as the vault/bank allows (up to 1,000,000 coins). The example doubles
// as the amount verify-game fires for state-diff; 500 keeps the coin/pile delta above what a late-game save's own
// passive chutes bank during the settle window.
const amount: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "100",
  exampleValue: "500",
  minimum: 1,
  step: 1,
};
// Timed effects: every timed command defaults to 15 s (the reset countdown is the only 60 s default). A repeat
// gift extends the running one (at most 600 s left) and never stacks strength. A number field, not a slider.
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
// Reset countdown: how long chat has to save the run.
const countdown: Field = {
  name: "seconds",
  label: "Countdown",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 5,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
// Jail sentence: reuses the existing "Duration" label.
const jailSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "15",
  exampleValue: "15",
  minimum: 1,
  maximum: 300,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
// Started, queued behind its lane, or extending the running one. A per-code counter, because a queued effect can
// start inside the settle window and leave the pending count unchanged.
const timed = (code: string, effect: string) =>
  `(after.effects.accepted["${code}"] ?? 0) > (before.effects.accepted["${code}"] ?? 0) && (${effect} || after.effects.pending > 0)`;
// A spectacle show started and banked real coins out of the pile, with the vault still balanced.
const spectacle = (code: string) =>
  `(after.spectacle.started["${code}"] ?? 0) > (before.spectacle.started["${code}"] ?? 0) && after.removes.total > before.removes.total && after.coins.money > before.coins.money && after.coins.pileRemaining < before.coins.pileRemaining && after.coins.pileBalanced`;
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MOD = "games/unity/One Million Coins/src/EmbeddedServer.Mod";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "one-million-coins",
  gameId: "game-one-million-coins",
  name: "One Million Coins",
  engine: "unity",
  steamAppId: "5258340",
  mod: {
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6145,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      { path: `${MOD}/Coins.cs`, prefix: "coins/", pattern: 'Register\\("coins/([a-z-]+)"' },
      { path: `${MOD}/Coins.Remove.cs`, prefix: "coins/", pattern: 'Register\\("coins/([a-z-]+)"' },
      { path: `${MOD}/Spectacle.cs`, prefix: "coins/", pattern: 'Register\\("coins/([a-z-]+)"' },
      { path: `${MOD}/Shenanigans.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Shenanigans.cs`, prefix: "screen/", pattern: 'Register\\("screen/([a-z-]+)"' },
      { path: `${MOD}/Player.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Teleport.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
      { path: `${MOD}/Tools.cs`, prefix: "tool/", pattern: 'Register\\("tool/([a-z-]+)"' },
      { path: `${MOD}/World.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z-]+)"' },
      { path: `${MOD}/Reset.cs`, prefix: "game/", pattern: 'Register\\("game/([a-z-]+)"' },
      { path: `${MOD}/Jail.cs`, prefix: "jail/", pattern: 'Register\\("jail/([a-z-]+)"' },
      { path: `${MOD}/Visuals.cs`, prefix: "screen/", pattern: 'Register\\("screen/([a-z-]+)"' },
      { path: `${MOD}/Visuals.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z-]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5258340",
    ipcChannels: [],
  },
  commands: [
    command(
      "coins/add",
      "Add Coins",
      "Puts coins back into the vault pile where they were dug out, filling the empty spaces from the bottom up. The coins come off the streamer's score until they are dug out again.",
      "Coins",
      [amount],
      state(
        "after.adds.total > before.adds.total && after.coins.money < before.coins.money && after.coins.pileRemaining > before.coins.pileRemaining && after.coins.pileBalanced",
        1500,
      ),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "Coins pour back into the pit where the streamer dug them out, and their score drops.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/remove",
      "Remove Coins",
      "Pulls coins out of the vault pile and banks them straight into the deposit machine, as the game's own wall chutes do.",
      "Coins",
      [amount],
      state(
        "after.removes.total > before.removes.total && after.coins.money > before.coins.money && after.coins.pileRemaining < before.coins.pileRemaining && after.coins.pileBalanced",
        1500,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Coins lift out of the pile and stream into the deposit machine.",
        streamerSensitive: false,
      },
    ),
    // Spectacle events (Spectacle.cs, Show.*.cs): set pieces that move real coins out of the pile and bank them,
    // each with its own look. The banking lands partway in (after the show's intro), so each settle covers it.
    command(
      "coins/black-hole",
      "Black Hole",
      "A black hole tears open above the pile, swallows a crater of coins in a spiralling stream and collapses with a bang. Every coin it swallows is banked.",
      "Coins",
      [amount],
      state(spectacle("coins/black-hole"), 2500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A black hole opens over the pile and coins spiral into it before it collapses.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/meteor",
      "Meteor Strike",
      "A burning meteor smashes through the vault ceiling into the pile. The blast throws a crater of coins into the air and the deposit machine banks them.",
      "Coins",
      [amount],
      state(spectacle("coins/meteor"), 4500),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A meteor crashes into the pile and blasts coins into the deposit machine.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/ufo",
      "UFO Abduction",
      "A flying saucer parks over the pile and beams coins up into its hatch. Every coin it takes is banked.",
      "Coins",
      [amount],
      state(spectacle("coins/ufo"), 4500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A UFO beams coins up out of the pile.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/tornado",
      "Coin Tornado",
      "A tornado of gold dust wanders across the pile, carving a trench and flinging its coins into the deposit machine.",
      "Coins",
      [amount],
      state(spectacle("coins/tornado"), 2500),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A coin tornado tears across the pile and flings coins into the deposit machine.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/white-hole",
      "White Hole",
      "A dark vortex opens in the pile in front of the streamer and drinks coins down; a white hole across the vault sprays them back into the far side of the pile. Nothing is banked or lost: the coins just move away.",
      "Coins",
      [amount],
      state(
        `(after.spectacle.started["coins/white-hole"] ?? 0) > (before.spectacle.started["coins/white-hole"] ?? 0) && (after.spectacle.banked["coins/white-hole"] ?? 0) + after.spectacle.active > 0 && after.coins.pileBalanced && after.coins.collected === before.coins.collected`,
        4000,
      ),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing:
          "A vortex swallows the coins near the streamer and a white hole sprays them out across the vault.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/volcano",
      "Coin Volcano",
      "A volcano bursts up out of the pile and erupts coins from the bank back into the dug-out pile around it. The coins come off the streamer's score until they are dug out again.",
      "Coins",
      [amount],
      state(
        `(after.spectacle.started["coins/volcano"] ?? 0) > (before.spectacle.started["coins/volcano"] ?? 0) && after.adds.total > before.adds.total && after.coins.money < before.coins.money && after.coins.pileRemaining > before.coins.pileRemaining && after.coins.pileBalanced`,
        5500,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A volcano erupts out of the pile and rains coins back into the pit.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/rain",
      "Coin Rain",
      "A golden storm gathers under the ceiling and rains coins from the bank back into the dug-out pile around the streamer. The coins come off the streamer's score until they are dug out again.",
      "Coins",
      [amount],
      state(
        `(after.spectacle.started["coins/rain"] ?? 0) > (before.spectacle.started["coins/rain"] ?? 0) && after.adds.total > before.adds.total && after.coins.money < before.coins.money && after.coins.pileBalanced`,
        5000,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Coins rain from the ceiling back into the pit around the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/geyser",
      "Gold Geyser",
      "Vents open across the pile one after another and blast columns of coins up to the ceiling. The deposit machine banks every coin. Standing on a vent throws the streamer up with them.",
      "Coins",
      [amount],
      state(spectacle("coins/geyser"), 4000),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Geysers blast columns of coins out of the pile into the deposit machine.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/fissure",
      "Earthquake Fissure",
      "A glowing crack splits the pile in front of the streamer and swallows the coins along it, then grinds shut. Every coin it swallows is banked.",
      "Coins",
      [amount],
      state(spectacle("coins/fissure"), 4000),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A glowing crack splits the pile and swallows coins.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/avalanche",
      "Coin Avalanche",
      "A high bank of the pile gives way and a wave of coins slides into the hole the streamer is digging. Nothing is banked or lost: the coins just move.",
      "Coins",
      [amount],
      state(
        `(after.spectacle.started["coins/avalanche"] ?? 0) > (before.spectacle.started["coins/avalanche"] ?? 0) && after.coins.pileBalanced && after.coins.collected === before.coins.collected`,
        4500,
      ),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "A wave of coins slides down into the streamer's hole.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/magnet-storm",
      "Magnet Storm",
      "The streamer becomes a magnet: arcs crackle to the pile and coins from all around fly into them. Every coin is banked.",
      "Coins",
      [amount],
      state(spectacle("coins/magnet-storm"), 2500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The streamer becomes a magnet and coins fly into them.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/pinata",
      "Piñata",
      "A piñata drops in front of the streamer. Hit it until it bursts and the coins pour into the deposit machine. Left alone, it bursts by itself when time runs out.",
      "Coins",
      [amount],
      state(
        `(after.spectacle.started["coins/pinata"] ?? 0) > (before.spectacle.started["coins/pinata"] ?? 0) && after.coins.pileBalanced`,
        1500,
      ),
      {
        intent: "challenge",
        intensity: "low",
        viewerFacing: "A piñata drops in front of the streamer; they hit it until it bursts.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/lightning",
      "Lightning Strike",
      "Bolts strike the pile, blasting craters of coins into the air for the deposit machine to bank. A streamer standing close is stunned for a moment.",
      "Coins",
      [amount],
      state(spectacle("coins/lightning"), 2500),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Lightning strikes the pile and blasts coins into the air.",
        streamerSensitive: false,
      },
    ),
    command(
      "coins/treasure",
      "Treasure Chest",
      "A treasure chest rises out of the pile. Go and open it and the treasure fountains into the deposit machine. Left alone, it opens itself when time runs out.",
      "Coins",
      [amount],
      state(
        `(after.spectacle.started["coins/treasure"] ?? 0) > (before.spectacle.started["coins/treasure"] ?? 0) && after.coins.pileBalanced`,
        2000,
      ),
      {
        intent: "challenge",
        intensity: "low",
        viewerFacing: "A treasure chest rises from the pile for the streamer to open.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/moon-gravity",
      "Moon Gravity",
      "Low gravity: jumps become slow floating leaps, coins drift up off the pile and a moon hangs under the vault ceiling.",
      "Player",
      [seconds],
      state(timed("player/moon-gravity", "after.shenanigans.moon > 0")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Gravity drops to the moon's and the streamer floats on every jump.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/reverse-controls",
      "Reverse Controls",
      "Forward walks backward and left walks right. The vault's colours flip while it lasts.",
      "Player",
      [seconds],
      state(timed("player/reverse-controls", "after.shenanigans.reverse === true")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's controls are reversed.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/tiny",
      "Tiny",
      "Shrinks the streamer to a fraction of their size: slower legs, smaller jumps and a giant-sized vault.",
      "Player",
      [seconds],
      state(timed("player/tiny", "after.shenanigans.tiny > 0"), 1500),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer shrinks to a fraction of their size.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/drunk",
      "Drunk Cam",
      "The camera sways, rolls and wobbles, the streamer staggers and stars circle their head.",
      "Screen",
      [seconds],
      state(timed("screen/drunk", "after.shenanigans.drunk > 0")),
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
      "Flips the whole view left to right.",
      "Screen",
      [seconds],
      state(timed("screen/mirror", "after.shenanigans.mirror === true")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The whole view flips left to right.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/launch",
      "Launch",
      "Throws the streamer up into the air and off to one side.",
      "Player",
      [],
      state("after.launch.count > before.launch.count && after.launch.rise > 0.5", 1500),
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
        viewerFacing: "The streamer zooms around the vault.",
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
        intensity: "medium",
        viewerFacing: "The streamer crawls along, even with a full bag.",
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
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer moon-jumps up the coin mountain.",
        streamerSensitive: false,
      },
    ),
    command(
      "tool/drop",
      "Drop Tool",
      "The streamer is back to bare hands for the chosen time and can't switch tools. Their tool comes back when it ends.",
      "Tools",
      [seconds],
      state(timed("tool/drop", 'after.toolDrop.active && after.player.equippedTool === "Hands"')),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's shovel or magnet vanishes and they're digging with bare hands.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/earthquake",
      "Earthquake",
      "The camera shakes and the coin pile ripples around the streamer for a few seconds.",
      "World",
      [],
      // Camera shake and pile agitation leave nothing to read back.
      { kind: "handler-ok" },
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The vault rumbles, the camera shakes and the coin pile slides around the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/teleport-top",
      "Teleport to Top",
      "Sends the streamer back to the top of the vault, to the spot the streamer set as the teleport point.",
      "Player",
      [],
      state("after.teleport.count > before.teleport.count", 800),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer is yanked to the top of the coin mountain.",
        streamerSensitive: false,
      },
    ),
    command(
      "screen/spin",
      "Spin Screen",
      "Spins the whole screen like a rolling camera for the chosen time. Repeat gifts add time; it queues behind Upside Down.",
      "Screen",
      [seconds],
      state(timed("screen/spin", "after.visuals.spin === true")),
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
      state(timed("screen/upside-down", "after.visuals.flip === true")),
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
      state(timed("screen/blackout", "after.visuals.blackout === true")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The screen goes black; the streamer is digging blind.",
        streamerSensitive: true,
      },
    ),
    command(
      "player/spin",
      "Spin Player",
      "Spins the streamer on the spot for the chosen time. Repeat gifts add time.",
      "Player",
      [seconds],
      state(timed("player/spin", "after.visuals.playerSpin === true")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer pirouettes on the spot, unable to aim.",
        streamerSensitive: false,
      },
    ),
    command(
      "game/reset",
      "Reset Game",
      "Immediately wipes the run and starts a clean new vault: a fresh 1,000,000-coin pile at zero collected.",
      "Game Resets",
      [],
      { kind: "none", reason: "Destructive by design; runtime verification would wipe the live save." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The vault is wiped and a brand-new run begins.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Freezes the vault behind a SAVE ME? countdown. At zero the run is wiped and a new vault starts, unless someone sends Reset Game Save first. Another timer extends the running one.",
      "Game Resets",
      [countdown],
      state(
        "after.reset.countdownActive === true && after.reset.remaining > 0 && after.reset.startCount > before.reset.startCount",
      ),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A SAVE ME? countdown freezes the vault while chat races to rescue the run.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-save",
      "Reset Game Save",
      "Stops a running reset countdown, resumes play and saves the run through the game's own save. With no countdown running it just saves.",
      "Game Resets",
      [],
      state(
        "after.reset.countdownActive === false && after.reset.savedCount > before.reset.savedCount && after.reset.savedNoticeVisible === true",
      ),
      {
        intent: "help",
        intensity: "high",
        viewerFacing: "VAULT SAVED! The countdown stops and the run carries on.",
        streamerSensitive: false,
      },
    ),
    command(
      "jail/put",
      "Jail",
      "Locks the streamer in a vault-security holding cell at the streamer's chosen jail spot, with a countdown. Another jail extends the sentence.",
      "Player",
      [jailSeconds],
      state("after.jail.active === true && after.jail.remaining > 0 && after.jail.count > before.jail.count"),
      {
        intent: "hinder",
        intensity: "medium",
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
      state("after.jail.active === false && after.jail.releases > before.jail.releases"),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The cell door opens and the streamer walks free.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
