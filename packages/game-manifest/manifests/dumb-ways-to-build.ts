import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Every command credits its gifter in the game's own HUD feed (design brief §7), so every command
// carries the attribution field — not only timed ones.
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
const state = (assert: string, settleMs = 300): Verify => ({ kind: "state-diff", settleMs, assert });
const duration = (seconds: number, minimum: number, maximum: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(seconds),
  minimum,
  maximum,
  ui: { control: "slider", suffix: "seconds" },
});
const select = (name: string, label: string, value: string, choices: string[]): Field => ({
  name,
  label,
  type: "select",
  defaultValue: value,
  options: choices.map((choice) => ({ label: choice[0].toUpperCase() + choice.slice(1), value: choice })),
});
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

// Each command family registers in one or more source files; handlerSources maps prefix -> file for T2.
const handlerFiles: [family: string, file: string][] = [
  ["bean", "BeanEffects.cs"],
  ["bean", "BeanWaveB.cs"],
  ["tools", "ToolEffects.cs"],
  ["tools", "BeanWaveB.cs"],
  ["site", "SiteEffects.cs"],
  ["safety", "SafetyEffects.cs"],
  ["camera", "CameraEffects.cs"],
  ["hazard", "HazardEffects.cs"],
  ["site", "SpawnEffects.cs"],
  ["hazard", "SpawnEffects.cs"],
  ["critters", "EnemyEffects.cs"],
];

// Development catalog for the approved design (games/unity/Dumb Ways to Build/docs/event-design.md).
// Commands are added here only once their handler is real and verified in-game.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "dumb-ways-to-build",
  gameId: "game-dumb-ways-to-build",
  name: "Dumb Ways to Build",
  engine: "unity",
  steamAppId: "4412320",
  mod: {
    stagingAutopublish: true,
    port: 6117,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: handlerFiles.map(([family, file]) => ({
      path: `games/unity/Dumb Ways to Build/src/EmbeddedServer.Mod/${file}`,
      prefix: `${family}/`,
      pattern: `RegisterCommand\\("${family}/([a-z_]+)"`,
    })),
  },
  footprint: { archetype: "self-contained", ownedFolder: "BepInEx/plugins/HypeMyStream", sharedRuntime: "bepinex" },
  desktop: { detector: "steam:4412320", ipcChannels: ["dumb-ways-to-build:status"] },
  commands: [
    command(
      "bean/hard_knock",
      "Hard Knock",
      "Bonk the streamer's Bean: the game's own stun knocks it down for about two seconds.",
      "Bean",
      [],
      // A Bean that is already down, or wearing a Hard Hat (god mode), can't be stunned: a credited miss.
      state(
        'after.bean.knockCount > before.bean.knockCount || before.lifecycle.healthState !== "Normal" || before.safety.hardHatRemaining > 0',
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The Bean gets bonked with the game's stun and flops over for about two seconds.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/low_gravity",
      "Moon Boots",
      "Floaty low gravity for the streamer's Bean. Repeats add time.",
      "Bean",
      [duration(10, 3, 60)],
      state('after.bean.gravityQueue.includes("low")'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Jumps turn floaty with long hang time; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/yeet",
      "Yeet",
      "Knock the Bean out and launch it into the air as a ragdoll.",
      "Bean",
      [select("strength", "Strength", "medium", ["gentle", "medium", "wild"])],
      state("after.bean.launchCount > before.bean.launchCount"),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The Bean is launched skyward and ragdolls wherever it lands.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/lead_boots",
      "Lead Boots",
      "Heavy gravity and stubby jumps for the streamer's Bean. Queues behind Moon Boots.",
      "Bean",
      [duration(10, 3, 60)],
      state('after.bean.gravityQueue.includes("lead")'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The Bean turns heavy: jumps barely leave the ground.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/espresso",
      "Espresso Shot",
      "The streamer's Bean runs 1.6x faster. Queues behind Wet Concrete.",
      "Bean",
      [duration(10, 3, 60)],
      state('after.bean.speedQueue.includes("fast")'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The Bean zooms around at 1.6x speed.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/wet_concrete",
      "Wet Concrete",
      "The streamer's Bean trudges at half speed. Queues behind Espresso Shot.",
      "Bean",
      [duration(10, 3, 60)],
      state('after.bean.speedQueue.includes("slow")'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The Bean trudges along at half speed.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/shove",
      "Shove",
      "Shove the streamer's Bean sideways, relative to where it faces.",
      "Bean",
      [
        select("direction", "Direction", "random", ["random", "left", "right", "forward", "back"]),
        select("strength", "Strength", "push", ["nudge", "push", "shove"]),
      ],
      state("after.bean.shoveCount > before.bean.shoveCount"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A sudden shove sends the Bean skidding sideways, sometimes off a ledge.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/bad_beans",
      "Bad Beans",
      "The game's own food poisoning: green vision and a small health drain for a few seconds. Never lethal.",
      "Bean",
      [],
      // Already poisoned = a credited miss. Ends early at 25 HP so a gift never kills.
      state("after.waveB.badBeansRemaining > 0 || before.waveB.badBeansRemaining > 0"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The Bean goes green and queasy while its health ticks down a little.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/dance_break",
      "Dance Break",
      "Force the Bean into one of its unlocked emotes mid-task.",
      "Bean",
      [],
      // Only emotes this save has unlocked; a downed Bean can't dance (credited miss).
      state(
        'after.waveB.danceCount > before.waveB.danceCount || before.lifecycle.healthState !== "Normal" || before.waveB.unlockedEmotes.length === 0',
      ),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The Bean stops whatever it's doing to bust out an emote.",
        streamerSensitive: false,
      },
    ),
    command(
      "bean/makeover",
      "Site Makeover",
      "Randomise the Bean's outfit until the job or lobby ends. Never saved.",
      "Bean",
      [],
      state("after.waveB.makeoverCount > before.waveB.makeoverCount"),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The Bean's skin, hat and face are shuffled until the job or lobby ends.",
        streamerSensitive: false,
      },
    ),
    command(
      "tools/butter_fingers",
      "Butter Fingers",
      "Make the streamer drop whatever they are holding.",
      "Tools",
      [],
      // Needs something in hand; with empty hands the gift is a credited miss.
      state(
        "after.tools.dropCount > before.tools.dropCount || (!before.tools.holding && after.effects.commandsAccepted > before.effects.commandsAccepted)",
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The plank the streamer was lining up drops out of their hands.",
        streamerSensitive: false,
      },
    ),
    command(
      "tools/cannon_arm",
      "Cannon Arm",
      "Thrown props leave the streamer's hands at 3x force.",
      "Tools",
      [duration(10, 3, 60)],
      state('after.bean.throwProfile === "cannon"'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Everything the streamer throws flies three times as far.",
        streamerSensitive: false,
      },
    ),
    command(
      "tools/jammed",
      "Jammed Nail Gun",
      "The streamer keeps the nail gun, but it won't fire for a few seconds.",
      "Tools",
      [duration(8, 3, 30)],
      state("after.waveB.jamRemaining > 0"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The nail gun clicks uselessly while the streamer tries to build.",
        streamerSensitive: false,
      },
    ),
    command(
      "site/quick_set_cement",
      "Quick-Set Cement",
      "Freeze the loose props around the streamer in mid-air, usable as platforms. Repeats add time.",
      "Site",
      [duration(10, 3, 30)],
      // Needs loose props nearby; otherwise the gift is a credited miss.
      state("after.site.cemented > 0 || before.site.looseNear === 0"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Every loose prop near the streamer freezes in mid-air for a few seconds.",
        streamerSensitive: false,
      },
    ),
    command(
      "site/structural_failure",
      "Structural Failure",
      "Pop the nails on the streamer's own nearby build. Never touches the level; one collapse per 10 seconds.",
      "Site",
      [select("size", "Size", "medium", ["small", "medium", "large"])],
      // Needs a streamer-built (nailed during this job) structure nearby; otherwise a credited miss.
      state("after.site.unpinnedCount > before.site.unpinnedCount || before.site.builtPinnedNear === 0"),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Nails pop and the bridge the streamer just built sags and collapses.",
        streamerSensitive: false,
      },
    ),
    command(
      "site/poltergeist",
      "Poltergeist",
      "Loose props near the streamer jolt and float for a few seconds. Nailed builds are left alone.",
      "Site",
      [duration(6, 3, 15)],
      // Needs loose props nearby; otherwise the gift is a credited miss.
      state("after.site.poltergeistRemaining > 0 || before.site.looseNear === 0"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Loose junk around the streamer starts twitching and floating.",
        streamerSensitive: false,
      },
    ),
    command(
      "site/site_inspection",
      "Site Inspection",
      "Start an inspection countdown. If nobody sends Signed Off in time, the Bean goes back to its last Port-a-loo.",
      "Site",
      [duration(60, 15, 180)],
      state("after.site.inspection.active === true"),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A big countdown card reads SITE INSPECTION; chat has to save the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "site/signed_off",
      "Signed Off",
      "Pass the running Site Inspection and cancel the send-back.",
      "Site",
      [],
      state("after.site.inspection.active === false"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The inspection card stamps SIGNED OFF with the gifter's name.",
        streamerSensitive: false,
      },
    ),
    command(
      "safety/pass",
      "Safety Pass",
      "Give the streamer an extra Respawn Pass. Capped at 5 above the job's starting passes.",
      "Safety",
      [],
      state("after.lifecycle.passes > before.lifecycle.passes"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The game's own +1 pass toast plays and the pass counter ticks up, credited to the gifter.",
        streamerSensitive: false,
      },
    ),
    command(
      "safety/hard_hat",
      "Hard Hat",
      "The streamer's Bean can't die for a few seconds (the game's own invulnerability).",
      "Safety",
      [duration(10, 3, 30)],
      state("after.safety.hardHatRemaining > 0"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A Hard Hat badge appears; falls and hazards can't kill the Bean for a few seconds.",
        streamerSensitive: false,
      },
    ),
    command(
      "safety/violation",
      "Safety Violation",
      "Take one Respawn Pass from the streamer. Never takes the last one.",
      "Safety",
      [],
      // With one pass left (or infinite revives) the gift is a credited miss.
      state(
        "after.safety.passesTaken > before.safety.passesTaken || before.lifecycle.passes <= 1 || before.lifecycle.infiniteRevives === true",
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The game's own -1 pass toast plays; the last pass is always spared.",
        streamerSensitive: true,
      },
    ),
    command(
      "hazard/night_shift",
      "Night Shift",
      "The site drops into darkness for a while.",
      "Hazards",
      [duration(15, 5, 60)],
      state("after.hazard.nightRemaining > 0"),
      {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The lights go down and the site turns to night.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/upside_down",
      "Upside Down",
      "Flip the streamer's view upside down. Controls stay the same.",
      "Camera",
      [duration(8, 3, 30)],
      state("after.camera.flipRemaining > 0"),
      {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The whole screen flips upside down.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/out_of_body",
      "Out of Body",
      "Force a third-person camera, which makes precise building awkward.",
      "Camera",
      [duration(10, 3, 30)],
      state("after.camera.outOfBodyRemaining > 0"),
      {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The camera pulls out behind the Bean; the timer waits until the view actually switches.",
        streamerSensitive: false,
      },
    ),
    command(
      "site/material_drop",
      "Material Drop",
      "A small pile of construction materials drops in front of the streamer.",
      "Site",
      [],
      state("after.spawns.materialDrops > before.spawns.materialDrops"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A pallet, plank, board and beam thud down in front of the Bean.",
        streamerSensitive: false,
      },
    ),
    command(
      "hazard/hot_dynamite",
      "Hot Dynamite",
      "A lit demolition charge lands in the streamer's hands. Five seconds to throw it.",
      "Hazards",
      [],
      // At most two live charges; a third gift is a credited miss.
      state("after.spawns.dynamiteCount > before.spawns.dynamiteCount || before.spawns.liveDynamite >= 2"),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A lit charge appears in the Bean's hands with a five-second countdown.",
        streamerSensitive: false,
      },
    ),
    command(
      "hazard/lightning",
      "Lightning Strike",
      "Lightning strikes whatever the streamer is holding, or lands close by if their hands are empty.",
      "Hazards",
      [],
      state("after.spawns.strikeCount > before.spawns.strikeCount"),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A bolt of lightning blasts the held item out of the Bean's hands.",
        streamerSensitive: false,
      },
    ),
    command(
      "critters/piranhas",
      "Piranhas",
      "Piranhas flop in from in front of the streamer and bite. Grab and throw them, or nail-gun them away.",
      "Critters",
      [{ name: "count", label: "Count", type: "number", defaultValue: "2", minimum: 1, maximum: 4 }],
      state("after.enemies.piranhasSpawned > before.enemies.piranhasSpawned"),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A pack of piranhas, each labelled with the gifter's name, flops toward the Bean.",
        streamerSensitive: false,
      },
    ),
    command(
      "critters/brain_slugs",
      "Brain Slugs",
      "Brain slugs crawl in and latch on. Small slugs come in packs; one large slug splits when you smash it.",
      "Critters",
      [
        select("size", "Size", "small", ["small", "large"]),
        { name: "count", label: "Count", type: "number", defaultValue: "1", minimum: 1, maximum: 3 },
      ],
      state("after.enemies.slugsSpawned > before.enemies.slugsSpawned"),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "Labelled brain slugs crawl toward the Bean and latch onto its head.",
        streamerSensitive: false,
      },
    ),
    command(
      "critters/bees",
      "Bee Swarm",
      "A swarm of bees chases the streamer for a few seconds.",
      "Critters",
      [duration(10, 5, 20)],
      state("after.enemies.beesSpawned > before.enemies.beesSpawned"),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A buzzing swarm homes in on the Bean and follows it around.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
