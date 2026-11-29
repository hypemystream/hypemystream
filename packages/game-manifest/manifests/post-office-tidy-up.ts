import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Post Office Tidy Up! (Steam 5166890, Mao Den Games, Unity 6000.0.68 IL2CPP / BepInEx 6 be.755). One post hall:
// 3,360 parcels heaped on the floor, each addressed to exactly one slot (carrier · country · kind/bay/slot) across
// 48 carrier racks and 552 compartments. Design brief: games/unity/Post Office Tidy Up/docs/event-design.md.
//
// Every gift that moves parcels runs in one FIFO "post" lane (60 deep; repeats merge into the running or last
// queued batch), and batches are paced by size: ~0.35 s for a handful, ~1 s for 500, 6 s for 5,000.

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

function amount(defaultValue: number, maximum: number, suffix: string): Field {
  return {
    name: "amount",
    label: "Amount",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum, defaultValue * 4)),
    minimum: 1,
    maximum,
    step: 1,
    ui: { control: "input", suffix },
  };
}

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
}

// Parcel gifts share one FIFO lane: either the batch ran, or it is running / waiting behind another batch.
function postDiff(counter: string, code: string, settleMs = 2500): Verify {
  return stateDiff(
    `after.gifts.${counter} > before.gifts.${counter} || after.postActive === "${code}" || after.postQueued > before.postQueued`,
    settleMs,
  );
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

const PARCELS = "Parcels";
const HANDS = "Hands";
const MOVEMENT = "Movement";
const SCREEN = "Screen";
const UPGRADES = "Upgrades";
const CHALLENGES = "Challenges";
const RESETS = "Game Resets";

const commands: Command[] = [
  // ── Parcels ────────────────────────────────────────────────────────────────────
  command(
    "add-product",
    "File Parcels",
    "Files loose parcels into their exact compartments, starting with the racks nearest the streamer.",
    PARCELS,
    [amount(10, 5000, "parcels")],
    postDiff("filed", "effect/add-product"),
    design("help", "low", "Parcels vanish from the heap and pop into their slots on the nearby racks."),
  ),
  command(
    "remove-product",
    "Return to Sender",
    "Knocks filed parcels off the racks nearest the streamer and back onto the floor.",
    PARCELS,
    [amount(10, 5000, "parcels")],
    postDiff("spilled", "effect/remove-product"),
    design("hinder", "medium", "Sorted parcels tumble off the racks into the aisles."),
  ),
  command(
    "complete-compartment",
    "Compartment Complete",
    "Fills one nearby unfinished compartment with all of its loose parcels.",
    PARCELS,
    [],
    postDiff("filed", "effect/complete-compartment", 2000),
    design("help", "medium", "A whole compartment fills up at once."),
  ),
  command(
    "clear-compartment",
    "Compartment Spill",
    "Tips every parcel out of one full compartment near the streamer.",
    PARCELS,
    [],
    postDiff("spilled", "effect/clear-compartment", 2000),
    design("hinder", "medium", "A finished compartment spews its parcels across the floor."),
  ),
  command(
    "complete-rack",
    "Rack Complete",
    "Files every loose parcel that belongs on the nearest unfinished rack.",
    PARCELS,
    [],
    postDiff("filed", "effect/complete-rack", 2500),
    design("help", "high", "An entire carrier rack fills up, compartment after compartment."),
  ),
  command(
    "misfile-parcels",
    "Misfiled!",
    "Swaps filed parcels between compartments on the same rack, so they look sorted but are not.",
    PARCELS,
    [amount(3, 50, "swaps")],
    postDiff("misfiled", "effect/misfile-parcels", 2000),
    design("hinder", "medium", "The parcel counter drops and the streamer hunts for the swapped parcels."),
  ),
  command(
    "parcel-avalanche",
    "Parcel Avalanche",
    "Loose parcels from across the hall rain down from the ceiling onto the streamer.",
    PARCELS,
    [amount(25, 300, "parcels")],
    postDiff("rained", "effect/parcel-avalanche", 2500),
    design("chaos", "high", "A downpour of parcels buries the streamer."),
  ),
  command(
    "cat-burglar",
    "Cat Burglar",
    "Mao the office cat leaps into a full compartment near the streamer, knocks every parcel out and curls up in it.",
    PARCELS,
    [],
    stateDiff(
      'after.gifts.burglaries > before.gifts.burglaries || after.postActive === "effect/cat-burglar" || after.postQueued > before.postQueued',
      2500,
    ),
    design("chaos", "medium", "The cat scatters a compartment and sits in the gap until the streamer lifts it out."),
  ),
  // ── Hands ──────────────────────────────────────────────────────────────────────
  command(
    "drop-inventory",
    "Butterfingers",
    "Drops everything the streamer is carrying.",
    HANDS,
    [],
    stateDiff("after.fx.drops > before.fx.drops", 500),
    design("hinder", "low", "The carried stack clatters to the floor."),
  ),
  command(
    "replace-held-items",
    "Wrong Parcels",
    "Swaps the carried parcels for the same number of random parcels from anywhere in the hall.",
    HANDS,
    [],
    stateDiff("after.fx.swaps > before.fx.swaps", 500),
    design("hinder", "medium", "The streamer is suddenly carrying parcels for the other end of the hall."),
  ),
  command(
    "office-cat",
    "Office Cat",
    "Mao the office cat jumps into the streamer's arms, and anything carried is dropped.",
    HANDS,
    [],
    stateDiff("after.fx.catHeld === true && after.fx.cat > before.fx.cat", 500),
    design("chaos", "low", "Mao the cat lands in the streamer's arms, grinning."),
  ),
  // ── Movement ───────────────────────────────────────────────────────────────────
  command(
    "player-jump",
    "Hop!",
    "Makes the streamer jump.",
    MOVEMENT,
    [],
    stateDiff("after.fx.jumps > before.fx.jumps", 300),
    design("cosmetic", "low", "The streamer hops into the air."),
  ),
  command(
    "moon-jump",
    "Low Gravity",
    "Much higher, floatier jumps for a set time.",
    MOVEMENT,
    [seconds(20)],
    stateDiff("after.fx.moon === true", 500),
    design("chaos", "low", "Every jump floats up towards the ceiling lights."),
  ),
  command(
    "fast-speed",
    "Espresso Rush",
    "The streamer walks and runs much faster for a set time.",
    MOVEMENT,
    [seconds(15)],
    stateDiff("after.fx.speed > 1 || after.queues.legs !== undefined", 500),
    design("help", "low", "The streamer zips around the hall."),
  ),
  command(
    "slow-speed",
    "Heavy Boots",
    "The streamer walks and runs at less than half speed for a set time.",
    MOVEMENT,
    [seconds(15)],
    stateDiff("after.fx.speed < 1 || after.queues.legs !== undefined", 500),
    design("hinder", "medium", "The streamer trudges through the hall."),
  ),
  // ── Screen ─────────────────────────────────────────────────────────────────────
  command(
    "flip-screen",
    "Upside Down",
    "Turns the view upside down for a set time.",
    SCREEN,
    [seconds(12)],
    stateDiff("after.fx.flip === true", 500),
    design("chaos", "medium", "The whole hall hangs from the ceiling."),
  ),
  command(
    "lights-out",
    "Power Cut",
    "The hall lights fade out and the streamer sorts by torchlight for a set time.",
    SCREEN,
    [seconds(15)],
    stateDiff("after.fx.dark > 0", 800),
    design("hinder", "medium", "The lights fade to a single torch beam (a smooth fade, never a flicker)."),
  ),
  command(
    "smudged-labels",
    "Smudged Ink",
    "Hides the address read-outs on the HUD, so the streamer must read the labels on the parcels.",
    SCREEN,
    [seconds(20)],
    stateDiff("after.fx.smudge > 0", 800),
    design("hinder", "medium", "The streamer squints at barcodes to work out where parcels go."),
  ),
  // ── Challenges ─────────────────────────────────────────────────────────────────
  command(
    "deadline",
    "Deadline!",
    "Challenges the streamer to file a number of parcels by hand before the clock runs out: bonus upgrade points if they make it, a spilled compartment if they do not.",
    CHALLENGES,
    [amount(20, 200, "parcels"), seconds(60, 300, 15)],
    stateDiff("after.deadline !== null || after.queues.deadline !== undefined", 500),
    design("challenge", "medium", "A countdown card tracks the streamer racing to file parcels against the clock."),
  ),
  // ── Upgrades ───────────────────────────────────────────────────────────────────
  command(
    "give-points",
    "Bonus Stamps",
    "Gives the streamer upgrade points to spend on training.",
    UPGRADES,
    [amount(10, 200, "points")],
    stateDiff("after.points > before.points", 500),
    design("help", "medium", "Upgrade points for faster legs, bigger stacks or a trolley."),
  ),
  command(
    "take-points",
    "Postage Due",
    "Takes unspent upgrade points from the streamer.",
    UPGRADES,
    [amount(10, 200, "points")],
    stateDiff("after.points < before.points", 500),
    design("hinder", "medium", "Chat collects postage from the streamer's training fund."),
  ),
  // ── Game resets ────────────────────────────────────────────────────────────────
  command(
    "reset-game",
    "Reset Game Timer",
    "Freezes the hall and starts a 60-second Save the Post Office countdown before wiping the run.",
    RESETS,
    [],
    stateDiff("after.reset.countdownActive === true && after.reset.remaining > 0", 300),
    design("social", "high", "A SAVE THE POST OFFICE? envelope gives chat 60 seconds to rescue the run.", true),
  ),
  command(
    "reset-game-now",
    "Reset Game",
    "Immediately wipes the current run and tips every parcel back onto the floor.",
    RESETS,
    [],
    { kind: "none", reason: "Destructive by design; runtime verification must use a disposable run." },
    design("hinder", "high", "The whole hall is wiped and restarted with no rescue.", true),
  ),
  command(
    "save-reset",
    "Save Reset",
    "Saves the run and cancels an active reset countdown.",
    RESETS,
    [],
    stateDiff("after.reset.savedVisible === true && after.reset.countdownActive === false", 300),
    design("help", "high", "Chat rescues the shift: SHIFT SAVED, back to sorting."),
  ),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "post-office-tidy-up",
  gameId: "game-post-office-tidy-up",
  name: "Post Office Tidy Up!",
  engine: "unity",
  steamAppId: "5166890",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/Post Office Tidy Up/src/EmbeddedServer.Mod/EffectModule.Events.cs",
        prefix: "effect/",
        pattern: 'Code = "effect/([a-z-]+)"',
      },
      {
        path: "games/unity/Post Office Tidy Up/src/EmbeddedServer.Mod/EffectModule.Extras.cs",
        prefix: "effect/",
        pattern: 'Code = "effect/([a-z-]+)"',
      },
      {
        path: "games/unity/Post Office Tidy Up/src/EmbeddedServer.Mod/EffectModule.Reset.cs",
        prefix: "effect/",
        pattern: 'Code = "effect/([a-z-]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:5166890",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
