import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Bunker Tidy Up (Steam 5212940, Unity 6000.0.59 Mono / BepInEx 5). One bunker level: 17,437 items
// across 136 products and 136 shelf boards — one board per product, so completing a board completes
// (and scores) a product. Design brief: games/unity/Bunker Tidy Up/docs/event-design.md.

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

function amount(defaultValue: number, maximum: number): Field {
  return {
    name: "amount",
    label: "Amount",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum, defaultValue * 4)),
    minimum: 1,
    maximum,
    step: 1,
    ui: { control: "input", suffix: "items" },
  };
}

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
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

const STOCK = "Stock";
const CHAOS = "Chaos";
const HANDS = "Hands";
const MOVEMENT = "Movement";
const SKILLS = "Skills";
const SCREEN = "Screen";
const RESETS = "Game Resets";

const commands: Command[] = [
  // ── Stock ──────────────────────────────────────────────────────────────────────
  command(
    "add-product",
    "Add Product to Shelf",
    "Loose items near the streamer fly onto their correct shelves.",
    STOCK,
    [amount(10, 5000)],
    stateDiff("after.addPlaced > before.addPlaced", 3000),
    design("help", "low", "Items lift off the floor and arc onto their proper shelves."),
  ),
  command(
    "remove-product",
    "Remove Product from Shelf",
    "Knocks items off nearby shelves and scatters them across the floor.",
    STOCK,
    [amount(10, 5000)],
    stateDiff("after.removeLaunched > before.removeLaunched || before.placedProducts === 0", 3000),
    design("hinder", "medium", "Items pop off the shelves and bounce across the bunker floor."),
  ),
  command(
    "complete-shelf",
    "Complete Shelf",
    "Fills one shelf with its product until it is complete, scoring that product.",
    STOCK,
    [],
    stateDiff("after.completeShelfPlaced > before.completeShelfPlaced", 2000),
    design("help", "high", "A whole shelf fills up in seconds and the product is finished."),
  ),
  command(
    "clear-shelf",
    "Clear Shelf",
    "Empties a completed shelf onto the floor, or the fullest half-finished shelf if none are complete.",
    STOCK,
    [],
    stateDiff("after.clearShelfRemoved > before.clearShelfRemoved || before.placedProducts === 0", 2000),
    design("hinder", "high", "A finished shelf spews every item back onto the floor."),
  ),
  command(
    "complete-rack",
    "Complete Rack",
    "Completes every shelf on the nearest unfinished shelving rack.",
    STOCK,
    [],
    // Stock events share one FIFO queue: placed now, or accepted and waiting behind a running stock job.
    stateDiff(
      'after.completeRackPlaced > before.completeRackPlaced || ((after.fireCounts["effect/complete-rack"] || 0) > (before.fireCounts["effect/complete-rack"] || 0) && (after.stockJobActive === true || after.stockJobsQueued > 0))',
      2000,
    ),
    design("help", "high", "An entire shelving unit fills up, product after product."),
  ),
  command(
    "shelf-shuffle",
    "Shelf Mix-Up",
    "Moves correctly shelved items onto shelves where they do not belong.",
    STOCK,
    [amount(5, 100)],
    stateDiff(
      // Stock events share one FIFO queue: moved now, or queued behind a still-running stock job.
      'after.totalProducts === before.totalProducts && (after.shuffleMoved > before.shuffleMoved || before.correctlyPlaced === 0 || ((after.fireCounts["effect/shelf-shuffle"] || 0) > (before.fireCounts["effect/shelf-shuffle"] || 0) && (after.stockJobActive === true || after.stockJobsQueued > 0)))',
      2500,
    ),
    design("hinder", "medium", "Sorted items sneak onto the wrong shelves and the labels turn red."),
  ),
  // ── Chaos (physics set-pieces with the bunker's real items) ───────────────────
  command(
    "tornado",
    "Tornado",
    "A tornado wanders around the streamer, sucking up items and ripping them off shelves, then flings them everywhere.",
    CHAOS,
    [seconds(12, 60, 4)],
    stateDiff("after.tornadoActive === true && after.tornadoCaptured > before.tornadoCaptured", 1500),
    design("chaos", "high", "A swirling funnel of tins and boxes tears through the bunker."),
  ),
  command(
    "black-hole",
    "Black Hole",
    "A black hole opens in front of the streamer, swallows nearby items into orbit, then explodes them across the bunker.",
    CHAOS,
    [],
    stateDiff("after.blackHoleCaptured > before.blackHoleCaptured", 1500),
    design("chaos", "high", "Items spiral into a black hole that bursts with a KABOOM."),
  ),
  command(
    "earthquake",
    "Earthquake",
    "The bunker shakes, items tumble off shelves and the floor pile jumps.",
    CHAOS,
    [amount(12, 80)],
    stateDiff("after.earthquakeRuns > before.earthquakeRuns && after.earthquakeHops > before.earthquakeHops", 1500),
    design("chaos", "medium", "The screen shakes as the whole bunker rumbles."),
  ),
  command(
    "anti-gravity",
    "Anti-Gravity",
    "Every loose item in the bunker floats up and drifts in the air, then settles back exactly where it was.",
    CHAOS,
    [seconds(12, 60, 3)],
    stateDiff("after.antiGravityActive === true && after.antiGravityLifted > before.antiGravityLifted", 1500),
    design("chaos", "high", "The whole bunker's mess rises into the air, then lands back exactly where it was."),
  ),
  // ── Hands ──────────────────────────────────────────────────────────────────────
  command(
    "drop-inventory",
    "Butterfingers",
    "Throws everything the streamer is carrying.",
    HANDS,
    [],
    stateDiff("after.inventoryCount === 0", 1500),
    design("chaos", "medium", "Everything in the streamer's hands goes flying."),
  ),
  command(
    "replace-held-items",
    "Replace Held Items",
    "Drops everything being carried and fills the hands with different random items.",
    HANDS,
    [],
    stateDiff("after.replaceRuns > before.replaceRuns", 2000),
    design("chaos", "medium", "The streamer's hands swap to a random pile of other products."),
  ),
  command(
    "magnet-hands",
    "Magnet Hands",
    "Nearby copies of the item being held leap into the streamer's hands for a set time.",
    HANDS,
    [seconds(15)],
    stateDiff("after.magnetActive === true", 500),
    design("help", "low", "Matching items zoom into the streamer's hands."),
  ),
  // ── Movement ───────────────────────────────────────────────────────────────────
  command(
    "player-jump",
    "Jump",
    "Makes the streamer jump.",
    MOVEMENT,
    [],
    stateDiff("after.jumpCount > before.jumpCount", 1200),
    design("chaos", "low", "The streamer suddenly hops into the air."),
  ),
  command(
    "moon-jump",
    "Moon Jump",
    "Jumps soar about five metres high in floaty moon gravity for a set time.",
    MOVEMENT,
    [seconds(20)],
    stateDiff("after.jumpMultiplier > 1.5 && after.gravityScale < 1", 500),
    design("chaos", "medium", "Every jump launches the streamer toward the ceiling and floats them down."),
  ),
  command(
    "freeze-player",
    "Frozen Solid",
    "Freezes the streamer in place for a few seconds.",
    MOVEMENT,
    [seconds(6, 30)],
    stateDiff("after.playerFrozen === true", 500),
    design("hinder", "medium", "The streamer is frozen solid behind frosted glass."),
  ),
  command(
    "fast-speed",
    "Super Speed",
    "Doubles movement speed for a set time.",
    MOVEMENT,
    [seconds(15)],
    stateDiff("after.speedMultiplier > 1.5", 500),
    design("help", "low", "The streamer races around the bunker at double speed."),
  ),
  command(
    "slow-speed",
    "Slow Speed",
    "Cuts movement speed to under half for a set time.",
    MOVEMENT,
    [seconds(15)],
    // Opposing speeds run in trigger order, so Slow Speed may be queued behind an active Super Speed.
    stateDiff("after.speedMultiplier < 0.5 || after.speedJobsQueued > before.speedJobsQueued", 500),
    design("hinder", "medium", "The streamer trudges around in slow motion."),
  ),
  command(
    "icy-floor",
    "Icy Floors",
    "The floor turns to ice: slow to start, impossible to stop.",
    MOVEMENT,
    [seconds(15)],
    stateDiff("after.icyFloor === true", 500),
    design("hinder", "medium", "The streamer slides helplessly past every shelf."),
  ),
  command(
    "invert-controls",
    "Inverted Controls",
    "Reverses movement and mouse look for a set time.",
    MOVEMENT,
    [seconds(15)],
    stateDiff("after.controlsInverted === true", 500),
    design("hinder", "medium", "Every direction the streamer presses goes the wrong way."),
  ),
  // ── Skills ─────────────────────────────────────────────────────────────────────
  command(
    "ability-refresh",
    "Skill Refresh",
    "Resets the cooldowns of every unlocked skill.",
    SKILLS,
    [],
    stateDiff(
      '(after.fireCounts["effect/ability-refresh"] || 0) > (before.fireCounts["effect/ability-refresh"] || 0)',
      500,
    ),
    design("help", "low", "Every unlocked skill is ready to use again."),
  ),
  command(
    "item-radar",
    "Item Radar",
    "Highlights every loose copy of the held item and the shelves it belongs on.",
    SKILLS,
    [seconds(20)],
    stateDiff("after.radarActive === true", 1500),
    design("help", "low", "Matching items and their shelves glow through the mess."),
  ),
  // ── Screen ─────────────────────────────────────────────────────────────────────
  command(
    "flip-screen",
    "Upside Down",
    "Turns the screen upside down for a set time.",
    SCREEN,
    [seconds(12)],
    stateDiff("after.screenFlipped === true", 500),
    design("chaos", "medium", "The whole bunker turns upside down."),
  ),
  command(
    "mirror-screen",
    "Mirror World",
    "Mirrors the screen left to right for a set time.",
    SCREEN,
    [seconds(15)],
    stateDiff("after.screenMirrored === true", 500),
    design("chaos", "medium", "Left is right and right is left."),
  ),
  command(
    "screen-spin",
    "Screen Spin",
    "Spins the view round and round for a set time.",
    SCREEN,
    [seconds(10)],
    stateDiff("after.screenSpinning === true", 500),
    design("chaos", "medium", "The camera spins in slow circles."),
  ),
  command(
    "drunk-vision",
    "Wobbly Vision",
    "The view sways, warps and splits colours for a set time.",
    SCREEN,
    [seconds(15)],
    stateDiff("after.drunkVision === true", 500),
    design("chaos", "medium", "The bunker wobbles and blurs like a bad dream."),
  ),
  command(
    "zoom-in",
    "Tunnel Vision",
    "Zooms the camera right in for a set time.",
    SCREEN,
    [seconds(12)],
    stateDiff("after.zoomIn === true", 500),
    design("hinder", "low", "The streamer can only see a narrow slice of the bunker."),
  ),
  command(
    "zoom-out",
    "Fisheye",
    "Stretches the camera to an extreme wide angle for a set time.",
    SCREEN,
    [seconds(12)],
    stateDiff("after.zoomOut === true", 500),
    design("chaos", "low", "Everything bulges into an extreme fisheye view."),
  ),
  command(
    "black-and-white",
    "Black & White",
    "Drains all colour from the game for a set time.",
    SCREEN,
    [seconds(20)],
    stateDiff("after.blackAndWhite === true", 500),
    design("hinder", "medium", "Every product turns the same shade of grey."),
  ),
  command(
    "disco",
    "Bunker Rave",
    "Floods the bunker with pulsing, colour-cycling rave lighting.",
    SCREEN,
    [seconds(15)],
    stateDiff("after.disco === true", 500),
    design("cosmetic", "low", "The bunker turns into a rave with shifting colours."),
  ),
  command(
    "cctv",
    "Security Cam",
    "Switches the view to a grainy black-and-white security camera feed.",
    SCREEN,
    [seconds(15)],
    stateDiff("after.cctv === true", 500),
    design("hinder", "medium", "The stream becomes a grainy CCTV recording."),
  ),
  command(
    "lights-out",
    "Lights Out",
    "The lights fade out, blacking out the screen for a set time.",
    SCREEN,
    [seconds(10)],
    stateDiff("after.lightsOut === true", 500),
    design("hinder", "high", "The bunker goes pitch black under a visible countdown."),
  ),
  command(
    "torchlight",
    "Power Cut",
    "The power fails and the streamer tidies by torchlight for a set time.",
    SCREEN,
    [seconds(20)],
    stateDiff("after.torchlight === true", 500),
    design("hinder", "medium", "Only a small torch beam lights the bunker."),
  ),
  // ── Game resets ────────────────────────────────────────────────────────────────
  command(
    "reset-game",
    "Reset Game Timer",
    "Pauses play and starts a 60-second Save the Bunker countdown before wiping the save.",
    RESETS,
    [],
    stateDiff("after.resetCountdownActive === true && after.resetCountdownRemaining > 0", 300),
    design("social", "high", "A SAVE THE BUNKER? countdown gives chat 60 seconds to rescue the run.", true),
  ),
  command(
    "reset-game-now",
    "Reset Game",
    "Immediately wipes the current save and restarts the bunker from scratch.",
    RESETS,
    [],
    { kind: "none", reason: "Destructive by design; runtime verification must use a disposable save slot." },
    design("hinder", "high", "The whole bunker is wiped and restarted with no rescue.", true),
  ),
  command(
    "save-reset",
    "Save Reset",
    "Saves the game and cancels an active reset countdown.",
    RESETS,
    [],
    stateDiff(
      "after.resetCountdownActive === false && after.resetSavedMessageVisible === true && after.resetCancelledCount > before.resetCancelledCount",
      300,
    ),
    design("help", "high", "Chat rescues the bunker: BUNKER SAVED, back to tidying."),
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "bunker-tidy-up",
  gameId: "game-bunker-tidy-up",
  name: "Bunker Tidy Up",
  engine: "unity",
  steamAppId: "5212940",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Bunker Tidy Up/src/EmbeddedServer.Mod/EffectModule.cs",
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
    detector: "steam:5212940",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
