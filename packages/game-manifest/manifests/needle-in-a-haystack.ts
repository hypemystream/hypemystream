import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Needle In A Haystack (Steam 5085740, NoGlyph, Unity 6000.3 Mono / BepInEx 5). Co-op (1–6) search for one
// needle in a ~4-million-strand haystack: dig hay, feed it to pigs for cash, buy tools, pay the daily quota
// at the gnome statue before sunset, and survive storms, bees and snakes. A solo run is a host session, so
// the mod drives the game's own server systems and crewmates see everything without the mod.
// Design brief: games/unity/Needle In A Haystack/docs/event-design.md.

function seconds(defaultValue: number, maximum = 120, minimum = 1): Field {
  return {
    name: "seconds",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum, defaultValue * 2)),
    minimum,
    maximum,
    step: 1,
    ui: { control: "input", suffix: "seconds" },
  };
}

function count(defaultValue: number, maximum: number): Field {
  return {
    name: "amount",
    label: "Amount",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum, defaultValue + 1)),
    minimum: 1,
    maximum,
    step: 1,
  };
}

// No minimum or maximum: the mod treats anything under 1 as 1, and the haystack itself is the only cap.
function hay(defaultValue: number): Field {
  return {
    name: "amount",
    label: "Amount",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue * 2),
    step: 1,
    ui: { control: "input", suffix: "hay" },
  };
}

function dollars(defaultValue: number): Field {
  return {
    name: "amount",
    label: "Amount",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue * 2),
    minimum: 1,
    maximum: 1000,
    step: 1,
    ui: { control: "input", suffix: "dollars" },
  };
}

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
}

function hayRemoved(): Verify {
  return stateDiff(
    "after.hayJobs === 0 && after.hayQueued === 0 && after.hayRemovedTotal > before.hayRemovedTotal && after.haySoldCredits > before.haySoldCredits && after.processedHay > before.processedHay && after.hayLastJob.seconds <= 8",
    8000,
  );
}

function hayRestored(): Verify {
  return stateDiff(
    "after.hayJobs === 0 && after.hayQueued === 0 && after.hayRestoredTotal > before.hayRestoredTotal && after.hayLastJob.seconds <= 8",
    8000,
  );
}

function fired(code: string, settleMs = 600): Verify {
  return stateDiff(`(after.fireCounts["effect/${code}"] || 0) > (before.fireCounts["effect/${code}"] || 0)`, settleMs);
}

function design(
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design {
  return { intent, intensity, viewerFacing, streamerSensitive };
}

function command(
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  plan: Design,
): Command {
  return { code: `effect/${code}`, name, description, category, fields, enabled: true, verify, design: plan };
}

const WEATHER = "Weather";
const TIME = "Time";
const HAZARDS = "Hazards";
const PLAYER = "Player";
const SCREEN = "Screen";
const MONEY = "Money";
const ITEMS = "Items";
const HAYSTACK = "Haystack";
const RESETS = "Game Resets";
const HELPERS = "Helpers";

// The game's own crew suit palette (CrewSuitColor.PaletteColorNames), Yellow = the stock mustard suit.
const SUIT_COLOURS = [
  "Yellow",
  "Orange",
  "Red",
  "Pink",
  "Purple",
  "Blue",
  "Teal",
  "Green",
  "Navy",
  "Tan",
  "Cream",
  "Charcoal",
];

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

const commands: Command[] = [
  // ── Weather ────────────────────────────────────────────────────────────────────
  command(
    "tornado",
    "Tornado",
    "Summons the game's storm: rain, gales and a tornado that rips up trees, eats loose hay and tosses the crew.",
    WEATHER,
    [seconds(45, 120, 15)],
    stateDiff('after.effects.some(e => e.channel === "tornado") && after.weather === "CombinedStorm"', 1500),
    design("chaos", "high", "The sky turns black and a tornado hunts the streamer across the field.", true),
  ),
  command(
    "downpour",
    "Downpour",
    "Heavy rain: the field darkens, puddles form and the wet ground gets slippery.",
    WEATHER,
    [seconds(45)],
    stateDiff("after.raining === true", 1500),
    design("hinder", "low", "Rain pours down and the streamer starts skidding through puddles."),
  ),
  command(
    "gale",
    "Gale Force Wind",
    "A howling gale shoves the crew across the field.",
    WEATHER,
    [seconds(25)],
    stateDiff("after.heavyWind === true", 1500),
    design("hinder", "medium", "Wind blasts the streamer sideways while they try to dig."),
  ),
  command(
    "nightfall",
    "Nightfall",
    "Night falls early: the sky eases into darkness and stars, then the day returns.",
    WEATHER,
    [seconds(30)],
    stateDiff('after.effects.some(e => e.channel === "night")', 1200),
    design("hinder", "medium", "The world fades to a starry night in the middle of the day."),
  ),
  // ── Time ───────────────────────────────────────────────────────────────────────
  command(
    "sunset-rush",
    "Sunset Rush",
    "Night falls early for a while. On runs with a daily quota, it pushes the workday towards sunset instead.",
    TIME,
    [seconds(60, 300, 10)],
    stateDiff('after.dayElapsed > before.dayElapsed + 5 || after.effects.some(e => e.channel === "night")', 1200),
    design("hinder", "medium", "The sun goes down early and the streamer digs in the dark."),
  ),
  command(
    "overtime",
    "Overtime",
    "Pays the crew overtime wages. On runs with a daily quota, it adds time back to the workday instead.",
    TIME,
    [seconds(60, 300, 10)],
    stateDiff("after.dayElapsed < before.dayElapsed || after.crewCash > before.crewCash"),
    design("help", "low", "An overtime pay cheque pops up for the crew."),
  ),
  // ── Hazards ────────────────────────────────────────────────────────────────────
  command(
    "bee-swarm",
    "Bee Swarm",
    "An angry bee swarm appears nearby and chases the streamer. Run!",
    HAZARDS,
    [count(1, 3)],
    stateDiff("after.bees > before.bees || after.bees >= 3", 1000),
    design("chaos", "high", "A buzzing swarm streaks in and the streamer sprints for their life.", true),
  ),
  command(
    "snake-attack",
    "Snake Attack",
    "Snakes slither out of the grass and hunt the streamer.",
    HAZARDS,
    [count(1, 3), seconds(40, 90, 10)],
    stateDiff("after.snakes > before.snakes || after.snakes >= 4", 1000),
    design("chaos", "high", "A snake lunges at the streamer's ankles.", true),
  ),
  command(
    "pig-stampede",
    "Pig Stampede",
    "A herd of pigs charges in around the streamer and gobbles up any loose hay they find.",
    HAZARDS,
    [count(5, 10), seconds(60)],
    stateDiff("after.pigs > before.pigs || after.pigs >= 16", 1000),
    design("chaos", "low", "Pigs pour in from every side and start eating the hay."),
  ),
  command(
    "hot-potato",
    "Hot Potato",
    "A lit bomb drops at the streamer's feet. Throw it or run!",
    HAZARDS,
    [],
    stateDiff("after.bombsLit > before.bombsLit"),
    design("challenge", "high", "A fizzing bomb lands in front of the streamer with five seconds on the fuse.", true),
  ),
  command(
    "airstrike",
    "Airstrike",
    "A bomber drops a line of bombs across the haystack. Waits for any storm to clear first.",
    HAZARDS,
    [],
    stateDiff(
      "after.airstrikesStarted > before.airstrikesStarted || after.airstrikesQueued > before.airstrikesQueued",
      1500,
    ),
    design("chaos", "high", "Sirens wail and bombs rain down on the haystack.", true),
  ),
  // ── Player ─────────────────────────────────────────────────────────────────────
  command(
    "yeet",
    "Yeet",
    "Launches the streamer high into the sky. Queues if they're already flying.",
    PLAYER,
    [],
    // Queued launches can fire between the two snapshots, so a successful command also counts.
    stateDiff(
      'after.yeets > before.yeets || after.knocksQueued > before.knocksQueued || (after.fireCounts["effect/yeet"] || 0) > (before.fireCounts["effect/yeet"] || 0)',
    ),
    design("chaos", "medium", "The streamer is blasted into the sky and ragdolls back down."),
  ),
  command(
    "banana-peel",
    "Banana Peel",
    "The streamer slips, drops what they're holding and flops over.",
    PLAYER,
    [],
    // Queued launches can fire between the two snapshots, so a successful command also counts.
    stateDiff(
      'after.slips > before.slips || after.knocksQueued > before.knocksQueued || (after.fireCounts["effect/banana-peel"] || 0) > (before.fireCounts["effect/banana-peel"] || 0)',
    ),
    design("hinder", "low", "The streamer's legs fly out from under them."),
  ),
  command(
    "pill-trip",
    "Pill Trip",
    "The streamer swallows the unlabeled pills: 40 seconds of swirling colours, saloon music and fake needles falling from the sky.",
    PLAYER,
    [],
    stateDiff("after.pillActive === true", 1000),
    design("chaos", "medium", "The world goes psychedelic and giant needles rain from the sky."),
  ),
  command(
    "sugar-rush",
    "Sugar Rush",
    "The streamer runs at 1.8x speed.",
    PLAYER,
    [seconds(20)],
    stateDiff("after.speedMultiplier > 1"),
    design("help", "low", "The streamer zooms around the field."),
  ),
  command(
    "heavy-boots",
    "Heavy Boots",
    "The streamer trudges at under half speed.",
    PLAYER,
    [seconds(20)],
    stateDiff("after.speedMultiplier < 1"),
    design("hinder", "low", "The streamer slows to a crawl."),
  ),
  command(
    "moon-jump",
    "Moon Jump",
    "Floaty moon gravity: huge, slow jumps.",
    PLAYER,
    [seconds(25)],
    stateDiff("after.moonJump === true"),
    design("help", "low", "The streamer bounces over the haystack in slow motion."),
  ),
  command(
    "send-home",
    "Send Home",
    "Drops whatever the streamer is holding and teleports them back to the crew van.",
    PLAYER,
    [],
    fired("send-home"),
    design("hinder", "medium", "The streamer vanishes from the field and reappears in the van."),
  ),
  command(
    "first-aid",
    "First Aid",
    "Heals the streamer to full, or revives them on the spot if they have just gone down.",
    PLAYER,
    [],
    fired("first-aid"),
    design("help", "low", "The streamer springs back up at full health."),
  ),
  command(
    "jail",
    "Jail",
    "Locks the streamer in a western jail cell: they can walk around inside but can't dig, grab or use tools until the time is up. More Jail adds to the time left.",
    PLAYER,
    [seconds(30, 300, 5)],
    stateDiff('after.jailed !== "none"', 1500),
    design(
      "hinder",
      "high",
      "A jail cell slams down around the streamer and a sheriff's sign counts down their sentence.",
    ),
  ),
  command(
    "release-jail",
    "Release From Jail",
    "Clears the streamer's whole jail time, including every stacked Jail, and opens the cell straight away.",
    PLAYER,
    [],
    stateDiff(
      'after.jailed === "none" && (after.jailReleases > before.jailReleases || before.jailed === "none")',
      1500,
    ),
    design("help", "medium", "The padlock drops, the door swings open and the cell lifts away: BAILED OUT!"),
  ),
  // ── Screen ─────────────────────────────────────────────────────────────────────
  command(
    "flip-screen",
    "Upside Down",
    "Turns the streamer's view upside down.",
    SCREEN,
    [seconds(15)],
    stateDiff("after.screenFlipped === true"),
    design("hinder", "medium", "The whole world flips upside down."),
  ),
  // ── Haystack ───────────────────────────────────────────────────────────────────
  command(
    "remove-hay",
    "Remove Hay",
    "Carves a crater out of the haystack where the streamer is looking and sells the hay on the spot.",
    HAYSTACK,
    [hay(1000)],
    hayRemoved(),
    design("help", "medium", "Hay tears out of the stack in bursts of chaff, then a '+$' sale pops up."),
  ),
  command(
    "add-hay",
    "Add Hay",
    "Dug-out hay grows back into the stack in its original places, nearest the streamer first.",
    HAYSTACK,
    [hay(3000)],
    hayRestored(),
    design("hinder", "medium", "Holes in the haystack puff and fill back in, undoing the streamer's digging."),
  ),
  command(
    "black-hole",
    "Black Hole",
    "A black hole opens in the haystack where the streamer is looking and swallows hay in a swirl, then sells it.",
    HAYSTACK,
    [hay(20000)],
    hayRemoved(),
    design("chaos", "high", "A dark orb spirals the hay into itself and pulls the streamer towards it."),
  ),
  command(
    "sky-laser",
    "Sky Laser",
    "A laser beam from the sky cuts a canyon through the haystack, then sells the hay.",
    HAYSTACK,
    [hay(20000)],
    hayRemoved(),
    design("chaos", "high", "A beam comes down from the sky and slices a trench through the stack."),
  ),
  command(
    "haircut",
    "Haircut",
    "Shaves the haystack from the top down so it gets shorter, then sells the hay.",
    HAYSTACK,
    [hay(50000)],
    hayRemoved(),
    design("help", "medium", "A golden blade ring slides down the stack and the dome gets shorter."),
  ),
  command(
    "drill",
    "Drill",
    "A giant drill bores a shaft from the top of the haystack down, spraying hay out of the hole, then sells it.",
    HAYSTACK,
    [hay(20000)],
    hayRemoved(),
    design("chaos", "medium", "A spinning drill sinks into the stack with a fountain of hay."),
  ),
  command(
    "locust-swarm",
    "Locust Swarm",
    "A swarm of bugs circles the haystack and eats its outer layer everywhere at once, then the hay sells.",
    HAYSTACK,
    [hay(50000)],
    hayRemoved(),
    design("chaos", "medium", "A buzzing cloud circles the stack and the whole dome shrinks."),
  ),
  command(
    "white-hole",
    "White Hole",
    "A glowing orb sprays hay back into the dug-out holes nearest to it.",
    HAYSTACK,
    [hay(20000)],
    hayRestored(),
    design("hinder", "medium", "A bright orb blasts straws into the holes and fills them."),
  ),
  command(
    "hay-rain",
    "Hay Rain",
    "Hay rains down from the sky and fills dug-out parts of the stack.",
    HAYSTACK,
    [hay(50000)],
    hayRestored(),
    design("hinder", "medium", "Straws pour down from the sky onto the stack."),
  ),
  command(
    "rising-tide",
    "Rising Tide",
    "Dug-out hay comes back from the ground up, all around the stack at once.",
    HAYSTACK,
    [hay(50000)],
    hayRestored(),
    design("hinder", "medium", "A golden line rises up the stack as the hay fills back in beneath it."),
  ),
  command(
    "cave-in",
    "Cave-In",
    "The tunnels and craters nearest the streamer collapse shut with a rumble.",
    HAYSTACK,
    [hay(20000)],
    hayRestored(),
    design("hinder", "high", "The ground shakes and the holes around the streamer cave in."),
  ),
  command(
    "airdrop",
    "Airdrop",
    "A supply plane flies over and drops hay bales that burst open and fill the stack.",
    HAYSTACK,
    [hay(50000)],
    hayRestored(),
    design("hinder", "medium", "A plane roars over and hay bales thump into the stack."),
  ),
  // ── Money ──────────────────────────────────────────────────────────────────────
  command(
    "payday",
    "Payday",
    "Adds cash to the crew's wallet.",
    MONEY,
    [dollars(5)],
    stateDiff("after.crewCash > before.crewCash"),
    design("help", "medium", "A big green '+$' bursts onto the screen."),
  ),
  command(
    "tax-man",
    "Tax Man",
    "Takes cash from the crew's wallet.",
    MONEY,
    [dollars(5)],
    stateDiff("after.crewCash < before.crewCash || before.crewCash === 0"),
    design("hinder", "medium", "The crew's money ticks down in red."),
  ),
  // ── Items ──────────────────────────────────────────────────────────────────────
  command(
    "lucky-hay",
    "Lucky Hay",
    "A rare gold, lapis or diamond hay piece appears in front of the streamer, worth far more than normal hay.",
    ITEMS,
    [],
    fired("lucky-hay"),
    design("help", "low", "A glittering rare hay piece pops up in front of the streamer."),
  ),
  command(
    "tool-crate",
    "Tool Crate",
    "Drops a free tool in front of the streamer: jetpack, laser, fan, magnet, vacuum or metal detector.",
    ITEMS,
    [],
    fired("tool-crate"),
    design("help", "medium", "A surprise tool pops out of thin air."),
  ),
  command(
    "mystery-present",
    "Mystery Present",
    "A wrapped present appears. Unwrap it for a surprise, which might be treasure or might be a snake.",
    ITEMS,
    [],
    fired("mystery-present"),
    design("chaos", "low", "A gift box floats in front of the streamer, begging to be opened."),
  ),
  // ── Helpers ────────────────────────────────────────────────────────────────────
  // After the money and item commands, so a verify-game run checks crew cash before any helper is selling hay.
  command(
    "helpers",
    "Helpers",
    "A helper with the viewer's name above their head walks up to the haystack and cleans it at the chosen speed, selling the hay: a crew worker vacuums, a horse or pig eats. Limited helpers leave when their amount is done; unlimited ones keep going until Remove Worker.",
    HELPERS,
    [
      {
        name: "helper",
        label: "Helper",
        type: "select",
        defaultValue: "crew",
        exampleValue: "crew",
        options: [
          { label: "Crew Worker", value: "crew" },
          { label: "Horse", value: "horse" },
          { label: "Pig", value: "pig" },
          { label: "Random", value: "random" },
        ],
      },
      {
        name: "colour",
        label: "Colour",
        type: "select",
        defaultValue: "streamer",
        exampleValue: "blue",
        options: [
          { label: "Same as streamer", value: "streamer" },
          { label: "Random", value: "random" },
          ...SUIT_COLOURS.map((colour) => ({ label: colour, value: colour.toLowerCase() })),
        ],
      },
      {
        name: "limit",
        label: "Hay limit",
        type: "select",
        defaultValue: "limited",
        exampleValue: "limited",
        options: [
          { label: "Limited", value: "limited" },
          { label: "Unlimited", value: "unlimited" },
        ],
        ui: { control: "segmented" },
      },
      {
        name: "amount",
        label: "Amount",
        type: "number",
        defaultValue: "10000",
        exampleValue: "500",
        minimum: 1,
        step: 1,
        ui: { control: "input", suffix: "hay" },
      },
      {
        name: "rate",
        label: "Speed",
        type: "number",
        defaultValue: "250",
        exampleValue: "500",
        minimum: 10,
        maximum: 10000,
        step: 10,
        ui: { control: "input", suffix: "hay per second" },
      },
      attribution,
    ],
    stateDiff("after.helperGifts > before.helperGifts", 1500),
    design(
      "help",
      "medium",
      "A crew worker with the viewer's name overhead marches up to the stack and starts vacuuming.",
    ),
  ),
  command(
    "remove-worker",
    "Remove Worker",
    "Sends a random helper home: they stop work and walk away.",
    HELPERS,
    [],
    stateDiff("after.helpersRemoved > before.helpersRemoved || before.helpersActive === 0"),
    design("hinder", "low", "One of the helpers clocks off and walks away from the stack."),
  ),
  // ── Game resets ────────────────────────────────────────────────────────────────
  command(
    "reset-game",
    "Reset Game",
    "Starts a 60-second SAVE THE HAYSTACK? countdown. Unless Save Game is sent first, the run restarts on a fresh haystack.",
    RESETS,
    [],
    stateDiff("after.resetPending === true"),
    design("challenge", "high", "A countdown card appears: SAVE THE HAYSTACK?", true),
  ),
  command(
    "reset-game-now",
    "Reset Game Now",
    "Immediately restarts the run on a fresh haystack.",
    RESETS,
    [],
    stateDiff("after.resetsDone > before.resetsDone", 1500),
    design("chaos", "high", "The whole run wipes and the crew is back in the van on day one.", true),
  ),
  command(
    "save-reset",
    "Save Game",
    "Saves the run and cancels a running reset countdown.",
    RESETS,
    [],
    stateDiff("after.resetPending === false"),
    design("help", "low", "HAYSTACK SAVED! and the countdown disappears."),
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "needle-in-a-haystack",
  gameId: "game-needle-in-a-haystack",
  name: "Needle In A Haystack",
  engine: "unity",
  steamAppId: "5085740",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Needle In A Haystack/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "effect/",
        pattern: 'Register\\("effect/([a-z-]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5085740",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
