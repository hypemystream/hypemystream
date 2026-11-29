import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Unharvest (SkorpionDev; Unity 6000.4 Mono / BepInEx 5). A single-player reverse-farming incremental: the streamer
// is a plague that withers a wheat field stalk by stalk. Built against the free demo (Steam 5165160, build 26044038);
// the full game (Steam 5138990) is due 2026-12-07 and will need its hooks re-checked.
// Design brief: games/unity/Unharvest/docs/event-design.md. Gifts either feed the plague (help) or fight it for the
// farm (hinder). The demo is one finite field, so the farm side is what keeps a stream going.

// Every command credits its gifter on the mod's HUD feed; timed ones also on their countdown chip.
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

const seconds = (value: number, minimum: number, maximum: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(value),
  exampleValue: String(value),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const radius: Field = {
  name: "radius",
  label: "Radius",
  type: "number",
  defaultValue: "8",
  exampleValue: "8",
  minimum: 3,
  maximum: 20,
  step: 1,
  ui: { control: "slider", suffix: "m" },
};

const slider = (
  name: string,
  label: string,
  value: number,
  minimum: number,
  maximum: number,
  suffix?: string,
  step = 1,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(value),
  exampleValue: String(value),
  minimum,
  maximum,
  step,
  ui: suffix ? { control: "slider", suffix } : { control: "slider" },
});

const pattern: Field = {
  name: "pattern",
  label: "Pattern",
  type: "select",
  defaultValue: "name",
  exampleValue: "rings",
  options: [
    { label: "Gifter's name", value: "name" },
    { label: "Classic rings", value: "rings" },
    { label: "Skull", value: "skull" },
    { label: "Random", value: "random" },
  ],
  ui: { control: "select" },
};

const droneShot: Field = {
  name: "droneShot",
  label: "Drone camera shot",
  type: "boolean",
  defaultValue: "true",
  exampleValue: "true",
};

// An exact stalk count with no upper limit (the mod stops at the field's size and keeps 40 alive).
const amount: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "500",
  exampleValue: "500",
  minimum: 1,
  step: 1,
  ui: { control: "input", suffix: "stalks" },
};

const skipIntro: Field = {
  name: "skipIntro",
  label: "Skip the intro",
  type: "boolean",
  defaultValue: "true",
  exampleValue: "true",
};

const state = (assert: string, settleMs = 600): Verify => ({ kind: "state-diff", settleMs, assert });
// A timed gift is live once its timer is running in /api/state.
const timer = (code: string): Verify => state(`(after.timers["${code}"] || 0) > 0`);
// An accepted, credited miss (nothing to act on) also proves the handler ran.
const missed = (code: string) =>
  `((after.commands["${code}"] || {}).missed || 0) > ((before.commands["${code}"] || {}).missed || 0)`;

// The gift was accepted but is waiting its turn (behind a running spectacle, or the streamer is paused).
const queued = (code: string) =>
  `((after.commands["${code}"] || {}).queued || 0) > ((before.commands["${code}"] || {}).queued || 0)`;
// A spectacle ran (its counter in /api/state's `spectacles` rose), missed, or queued.
const spectacle = (code: string, counter: string, settleMs = 1500): Verify =>
  state(`after.spectacles.${counter} > before.spectacles.${counter} || ${missed(code)} || ${queued(code)}`, settleMs);
const timedOrQueued = (code: string): Verify =>
  state(`(after.timers["${code}"] || 0) > 0 || ${missed(code)} || ${queued(code)}`);

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const PLAGUE = "Plague";
const FARM = "Farm";
const BASIC = "Basic";
const JAIL = "Jail";
const RESET = "Reset";

const commands: Command[] = [
  command(
    "plague/wither-burst",
    "Wither Burst",
    "Wither every stalk in a ring around the streamer at once. Each one pays Despair like a normal kill.",
    PLAGUE,
    [radius, seconds(1, 1, 20)],
    state(`after.gifts.burstStalks > before.gifts.burstStalks || ${missed("plague/wither-burst")}`, 1500),
    {
      intent: "help",
      intensity: "medium",
      viewerFacing:
        "A ring of wheat around the streamer goes brown in a wave and a burst of Despair wisps flies to the counter.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/frenzy",
    "Frenzy",
    "For a while every wither click is instant and takes four extra stalks with it.",
    PLAGUE,
    [seconds(20, 5, 60)],
    timer("plague/frenzy"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A FRENZY timer appears and every click kills a cluster of wheat with no charge-up.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/locust-ready",
    "Locust Ready",
    "Refill the locust swarm's cooldown so the streamer can send it again right now. Does nothing until they've unlocked the swarm.",
    PLAGUE,
    [],
    state(`after.plague.locustCooldown <= 0 || ${missed("plague/locust-ready")}`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The locust icon lights up ready and the streamer can unleash another swarm.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/blessed-rain",
    "Blessed Rain",
    "Bring the dead wheat around the streamer back to life, and the field's progress bar drops with it.",
    FARM,
    [radius, seconds(2, 1, 20)],
    state(`after.gifts.regrownStalks > before.gifts.regrownStalks || ${missed("field/blessed-rain")}`, 2000),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "A dead patch springs back to golden wheat in a ring around the streamer.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/slow-rot",
    "Slow Rot",
    "For a while every wither takes three times as long to charge.",
    FARM,
    [seconds(20, 5, 60)],
    timer("plague/slow-rot"),
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "A SLOW ROT timer appears and the streamer's charge circle crawls.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/scarecrow-ward",
    "Scarecrow Ward",
    "For a few seconds the field is protected: wither clicks and the locust swarm do nothing.",
    FARM,
    [seconds(10, 3, 30)],
    timer("field/scarecrow-ward"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "A SCARECROW WARD timer appears and the streamer clicks at the wheat with no effect.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/heavy-legs",
    "Heavy Legs",
    "The streamer trudges through the field at 40% speed for a while.",
    FARM,
    [seconds(15, 5, 60)],
    timer("player/heavy-legs"),
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "A HEAVY LEGS timer appears and the streamer slows to a crawl.",
      streamerSensitive: false,
    },
  ),

  // ── Spectacles: big cinematic events. The camera / field-wide ones play one at a time; the next waits its turn. ──
  command(
    "plague/crop-circle",
    "Crop Circle",
    "A UFO swoops in and burns a crop circle into the field ahead: the gifter's name, a skull or classic rings, filmed from a drone shot.",
    PLAGUE,
    [slider("size", "Size", 16, 8, 30, "m"), seconds(4, 2, 20), pattern, droneShot],
    spectacle("plague/crop-circle", "cropCircles"),
    {
      intent: "help",
      intensity: "high",
      viewerFacing:
        "The camera lifts into the sky, a UFO hovers over the field and its beam burns the gifter's name into the wheat.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/tornado",
    "Tornado",
    "A tornado touches down ahead of the streamer and tears across the field, ripping up every stalk in its path.",
    PLAGUE,
    [seconds(15, 5, 60), slider("width", "Width", 4, 2, 8, "m")],
    spectacle("plague/tornado", "tornadoes"),
    {
      intent: "help",
      intensity: "high",
      viewerFacing:
        "The sky goes dark, a swirling funnel drops out of a wall cloud and carves a dead path through the gold.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/lightning",
    "Lightning Strike",
    "Lightning hits the field in front of the streamer and fire runs out along the cracks.",
    PLAGUE,
    [slider("strikes", "Strikes", 3, 1, 6), slider("length", "Burn length", 14, 6, 30, "m"), seconds(3, 1, 20)],
    spectacle("plague/lightning", "strikes", 1200),
    {
      intent: "help",
      intensity: "medium",
      viewerFacing:
        "A white flash and a crack of thunder, a forked bolt lands in the wheat and fire races out from it.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/meteor",
    "Meteor",
    "A meteor streaks down and lands in the field ahead, blasting out a burning crater.",
    PLAGUE,
    [slider("radius", "Crater radius", 10, 4, 20, "m"), seconds(8, 3, 20)],
    spectacle("plague/meteor", "meteors"),
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "A fireball trails smoke across the sky, hits with a blinding flash and leaves a smoking crater.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/blood-moon",
    "Blood Moon",
    "A blood-red moon rises, the world goes dark and every wither charges twice as fast.",
    PLAGUE,
    [seconds(30, 5, 60)],
    timedOrQueued("plague/blood-moon"),
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The sky turns to storm, a huge red moon rises over the barn and embers drift through a red field.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/plague-seeds",
    "Plague Seeds",
    "Glowing spores rain onto the wheat around the streamer. Every seeded stalk that dies bursts and kills the wheat around it.",
    PLAGUE,
    [slider("count", "Seeds", 40, 10, 150), seconds(60, 10, 150)],
    spectacle("plague/plague-seeds", "seedsPlanted", 2500),
    {
      intent: "help",
      intensity: "medium",
      viewerFacing:
        "Green spores streak down into the field; when the streamer withers one, it pops in a sickly green chain reaction.",
      streamerSensitive: false,
    },
  ),
  command(
    "plague/locust-storm",
    "Locust Storm",
    "Sends a huge locust swarm where the streamer is looking, even before they've unlocked it. Their own swarm cooldown isn't touched.",
    PLAGUE,
    [slider("width", "Swarm width", 14, 6, 30, "m"), slider("seconds", "Swarm time", 10, 5, 30, "seconds")],
    spectacle("plague/locust-storm", "storms"),
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "The sky darkens and a giant locust swarm boils across the field, stripping it bare.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/rewind",
    "Rewind",
    "Plays the field backwards: the most recently withered wheat stands back up first.",
    FARM,
    [slider("stalks", "Stalks to rewind", 3000, 100, 20000, undefined, 100), seconds(4, 2, 20)],
    spectacle("field/rewind", "rewound"),
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing:
        "The screen goes VHS with a REWIND banner, and the streamer's work un-dies in reverse as the counter climbs.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/spring-bloom",
    "Spring Bloom",
    "A wave of spring sweeps out from the streamer, bringing the dead wheat back with petals, pollen and butterflies.",
    FARM,
    [slider("radius", "Radius", 30, 10, 60, "m"), seconds(4, 2, 20)],
    spectacle("field/spring-bloom", "bloomed"),
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing:
        "A green ring races outward, the field springs back to gold, the sun warms up and butterflies follow the wave.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/golden-stalk",
    "Golden Stalk",
    "One stalk ahead of the streamer glows gold under a pillar of light. If they wither it, it survives and regrows everything around it.",
    FARM,
    [seconds(45, 10, 90), slider("radius", "Regrow radius", 15, 8, 30, "m")],
    timedOrQueued("field/golden-stalk"),
    {
      intent: "challenge",
      intensity: "medium",
      viewerFacing:
        "A beam of gold marks one stalk; chat watches the streamer dodge it, or hit it and set off a golden eruption.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/hurricane",
    "Hurricane",
    "A gale flattens the wheat and shoves the streamer across the field.",
    FARM,
    [seconds(12, 5, 60), slider("strength", "Strength", 3, 1, 5)],
    timedOrQueued("field/hurricane"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing:
        "Wind streaks and chaff tear across the screen, the wheat whips flat and the streamer gets blown sideways.",
      streamerSensitive: false,
    },
  ),
  command(
    "field/scarecrow-army",
    "Scarecrow Army",
    "Scarecrows burst out of the ground in a ring around the streamer, and nothing inside the ring can wither while they stand.",
    FARM,
    [seconds(25, 5, 60), slider("count", "Scarecrows", 6, 3, 12), slider("radius", "Guard radius", 10, 6, 20, "m")],
    timedOrQueued("field/scarecrow-army"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing:
        "Lantern-lit scarecrows rise out of the soil around the streamer with crows circling, and their clicks do nothing.",
      streamerSensitive: false,
    },
  ),

  // ── Basic: an exact amount over a set time, where the crop is (nearest the streamer) ──
  command(
    "basic/add-wheat",
    "Add Wheat",
    "Grows back the given number of dead stalks nearest the streamer, spreading out from them over the set time.",
    BASIC,
    [amount, seconds(3, 1, 120)],
    state(
      `after.basic.added > before.basic.added || ${missed("basic/add-wheat")} || ${queued("basic/add-wheat")}`,
      1000,
    ),
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "The bare ground around the streamer fills back in with golden wheat and the counter climbs.",
      streamerSensitive: false,
    },
  ),
  command(
    "basic/remove-wheat",
    "Remove Wheat",
    "Withers the given number of living stalks nearest the streamer, spreading out from them over the set time.",
    BASIC,
    [amount, seconds(3, 1, 120)],
    state(
      `after.basic.removed > before.basic.removed || ${missed("basic/remove-wheat")} || ${queued("basic/remove-wheat")}`,
      1000,
    ),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The wheat around the streamer withers away in a spreading patch and the counter drops.",
      streamerSensitive: false,
    },
  ),

  // ── Jail: always instant ──
  command(
    "jail/jail",
    "Jail",
    "Locks the streamer in a wooden cage: no walking, withering or swarm until the sentence runs out. Another Jail adds time.",
    JAIL,
    [seconds(30, 5, 600)],
    state("after.jail.jailed || after.jail.jails > before.jail.jails"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "A cage slams down round the streamer and a JAILED plate counts their sentence down.",
      streamerSensitive: false,
    },
  ),
  command(
    "jail/release",
    "Release From Jail",
    "Breaks the streamer out of jail straight away.",
    JAIL,
    [],
    state(`after.jail.releases > before.jail.releases || ${missed("jail/release")}`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The cage bursts apart and FREE! flashes up.",
      streamerSensitive: false,
    },
  ),
  command(
    "jail/reduce",
    "Reduce Jail Time",
    "Takes time off the streamer's jail sentence; at zero they walk free.",
    JAIL,
    [slider("seconds", "Time removed", 15, 1, 300, "seconds")],
    state(`after.jail.left < before.jail.left || ${missed("jail/reduce")}`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A green −15s floats off the JAILED plate and the countdown jumps down.",
      streamerSensitive: false,
    },
  ),

  // ── Reset: always instant. Reset Game stays last (verify-game fires in order; it reloads the level) ──
  command(
    "reset/timer",
    "Reset Timer",
    "A huge countdown appears in the middle of the screen. If nobody gifts Reset Save before it hits zero, the game resets.",
    RESET,
    [seconds(60, 10, 600)],
    state(`after.reset.countdowns > before.reset.countdowns || ${missed("reset/timer")}`),
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing:
        "A giant ring counts down from 60 in the middle of the screen, turning red for the last ten seconds.",
      streamerSensitive: true,
    },
  ),
  command(
    "reset/save",
    "Reset Save",
    "Stops a running reset countdown and saves the streamer's run.",
    RESET,
    [],
    state(`after.reset.saves > before.reset.saves || ${missed("reset/save")}`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "SAVED! bursts over the countdown and the ring vanishes.",
      streamerSensitive: false,
    },
  ),
  command(
    "reset/game",
    "Reset Game",
    "Starts the game over from scratch: the field, Despair and every upgrade are wiped.",
    RESET,
    [skipIntro],
    {
      kind: "none",
      reason:
        "destructive: wipes the save and reloads the level, so it can't run inside an automated pass; proven live 2026-11-03 (countdown -> STARTING OVER -> fresh field, Despair 0); judge it on the Test Bench",
    },
    {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "The screen fades to STARTING OVER and the streamer is back in a full golden field with nothing.",
      streamerSensitive: true,
    },
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "unharvest",
  gameId: "game-unharvest",
  name: "Unharvest",
  engine: "unity",
  steamAppId: "5165160",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6160,
    pathPrefix: "/api",
    hmacRequired: true,
    // Lockfile flow (docs/mod-staging-autopublish.md): the committed accepted lock is the staging publish.
    stagingAutopublish: true,
    // Every code is a string literal in one of these files (registrations and keys).
    handlerSources: [
      "PlagueCommands.cs",
      "Spectacles.cs",
      "Blessings.cs",
      "Basics.cs",
      "Jail.cs",
      "ResetCommands.cs",
    ].flatMap((file) =>
      ["plague", "field", "player", "basic", "jail", "reset"].map((family) => ({
        path: `games/unity/Unharvest/src/EmbeddedServer.Mod/${file}`,
        prefix: `${family}/`,
        pattern: `"${family}/([a-z-]+)"`,
      })),
    ),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5165160",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
