import type { Command, Field, GameManifest } from "../src/schema";

// HMS - Tidy Up (Roblox): tidy a messy shop (Candy Shop 1,500 items, Bakery 3,500) while chat
// sends events that help, hinder or reset it. Separate Roblox universe from the other HMS Roblox
// games, so it has its own catalog identity and credentials.

// Every add / remove event takes up to 10,000 items (room for bigger levels later); the game uses
// as many as the current shop has.
const MAX_ITEMS = 10000;

function amount(defaultValue: number): Field {
  return {
    name: "count",
    label: "Amount",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue * 2),
    minimum: 1,
    maximum: MAX_ITEMS,
    step: 1,
    ui: { control: "input", suffix: "items" },
  };
}

function duration(defaultValue: number, maximum: number, minimum = 1): Field {
  return {
    name: "duration",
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

const sections: Field = {
  name: "count",
  label: "Sections",
  type: "number",
  defaultValue: "1",
  exampleValue: "2",
  minimum: 1,
  maximum: 10,
  step: 1,
  ui: { control: "input" },
};

// Categories, in the order the app shows them.
const HELPFUL = "Helpful";
const HELPFUL_CINEMATIC = "Helpful (Cinematic)";
const HINDER = "Hinder";
const HINDER_CINEMATIC = "Hinder (Cinematic)";
const OTHER = "Other";
const RESET = "Reset";

type EventOptions = {
  fields?: Field[];
  intent?: "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
  intensity?: "low" | "medium" | "high";
  sensitive?: boolean;
};

function event(code: string, name: string, description: string, category: string, options: EventOptions = {}): Command {
  return {
    code: `tidy/${code}`,
    name,
    description,
    category,
    fields: options.fields ?? [],
    enabled: true,
    verify: { kind: "visual", hint: description },
    design: {
      intent: options.intent ?? "chaos",
      intensity: options.intensity ?? "medium",
      viewerFacing: description,
      streamerSensitive: options.sensitive ?? false,
    },
  };
}

const help = (fields: Field[], intensity: EventOptions["intensity"] = "medium"): EventOptions => ({
  fields,
  intent: "help",
  intensity,
});
const hinder = (fields: Field[], intensity: EventOptions["intensity"] = "medium", sensitive = false): EventOptions => ({
  fields,
  intent: "hinder",
  intensity,
  sensitive,
});

const commands: Command[] = [
  // Helpful
  event("add-to-shelf", "Magic Tidy", "Items magically fly back onto their shelves.", HELPFUL, help([amount(20)])),
  event(
    "magnet",
    "Magnet",
    "Items zoom past the streamer onto their shelves for the chosen time.",
    HELPFUL,
    help([duration(10, 60)]),
  ),
  event(
    "xray",
    "X-Ray Vision",
    "Every loose item matching what the streamer is holding glows through walls.",
    HELPFUL,
    help([duration(15, 60)], "low"),
  ),
  event(
    "robo-sweeper",
    "Robo Sweeper",
    "A little robot zooms around the shop tidying items.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "shop-worker",
    "Shop Helper",
    "A copy of the streamer in a shop outfit walks round tidying items.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "section-finisher",
    "Section Finisher",
    "Instantly finishes the shelf sections closest to being complete.",
    HELPFUL,
    help([sections], "high"),
  ),
  event(
    "fairy",
    "Tidy Fairy",
    "A fairy flits between the piles and sprinkles items back onto the shelves.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "rainbow-beam",
    "Rainbow Beam",
    "A rainbow shines down on the biggest pile and items spiral up onto their shelves.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "drone-squad",
    "Drone Squad",
    "A swarm of drones flies in and carries items to their shelves.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "magic-broom",
    "Magic Broom",
    "An enchanted broom sweeps the aisles, flicking items onto shelves.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "magic-hat",
    "Magic Hat",
    "A giant magic hat gobbles items up and shoots them onto their shelves.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "bubble-lift",
    "Bubble Lift",
    "Items float up in soap bubbles, drift to their shelves and pop into place.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "trolley-train",
    "Trolley Train",
    "A train of self-driving trolleys collects items and shelves them as it rolls by.",
    HELPFUL,
    help([amount(20)]),
  ),
  event(
    "penguin-pals",
    "Penguin Pals",
    "A line of penguins waddles in and carries items to their shelves.",
    HELPFUL,
    help([amount(20)]),
  ),

  // Helpful (Cinematic)
  event(
    "airdrop",
    "Airdrop",
    "A cargo plane parachutes crates into the roofless shop and they burst onto the shelves.",
    HELPFUL_CINEMATIC,
    help([amount(40)], "high"),
  ),
  event(
    "giant-hand",
    "Giant's Hand",
    "A giant hand reaches in through the roof and neatly shelves whole piles.",
    HELPFUL_CINEMATIC,
    help([amount(30)], "high"),
  ),
  event(
    "speedster",
    "Speedster",
    "Time stops and a lightning streak tidies items in the blink of an eye.",
    HELPFUL_CINEMATIC,
    help([amount(50)], "high"),
  ),

  // Hinder
  event(
    "remove-from-shelf",
    "Knock Items Off",
    "Items get knocked off the shelves onto the floor.",
    HINDER,
    hinder([amount(20)]),
  ),
  event("rewind", "Rewind", "A VHS rewind zips items backwards off their shelves.", HINDER, hinder([amount(20)])),
  event(
    "earthquake",
    "Earthquake",
    "The whole shop shakes and items tumble off the shelves.",
    HINDER,
    hinder([amount(30)]),
  ),
  event(
    "runaway-ball",
    "Runaway Ball",
    "A giant ball rolls down an aisle and knocks items flying. STRIKE!",
    HINDER,
    hinder([amount(15)]),
  ),
  event(
    "sticky-flood",
    "Sticky Flood",
    "The floor floods and washes items off the lower shelves.",
    HINDER,
    hinder([amount(25)]),
  ),
  event(
    "raccoon-raid",
    "Raccoon Raid",
    "A gang of raccoons scurries in and knocks items off the shelves.",
    HINDER,
    hinder([amount(20)]),
  ),
  event(
    "tornado",
    "Tornado",
    "A tornado wanders the shop ripping items off the shelves.",
    HINDER,
    hinder([amount(20)]),
  ),
  event(
    "ant-invasion",
    "Ant Invasion",
    "Ants march in and carry items off to random spots.",
    HINDER,
    hinder([amount(20)]),
  ),
  event(
    "surprise-delivery",
    "Surprise Delivery",
    "A lorry pulls up and dumps a pile of items at the door.",
    HINDER,
    hinder([amount(30)]),
  ),
  event(
    "seagull-swoop",
    "Seagull Swoop",
    "Seagulls fly in, snatch items off the shelves and drop them everywhere.",
    HINDER,
    hinder([amount(20)]),
  ),
  event(
    "goat-rampage",
    "Goat Rampage",
    "A goat charges in and headbutts the shelves until items fall off.",
    HINDER,
    hinder([amount(20)]),
  ),
  event(
    "firework-frenzy",
    "Firework Frenzy",
    "Rockets blast items up to the ceiling, where they burst and rain down.",
    HINDER,
    hinder([amount(20)]),
  ),
  event(
    "power-cut",
    "Power Cut",
    "The lights go out and the streamer has to tidy by torchlight.",
    HINDER,
    hinder([duration(15, 60)], "medium", true),
  ),
  event(
    "freeze",
    "Freeze",
    "The streamer is frozen solid in a block of ice.",
    HINDER,
    hinder([duration(5, 30)], "high", true),
  ),

  // Hinder (Cinematic)
  event(
    "ufo",
    "UFO Abduction",
    "A UFO beams items out of the roofless shop and dumps them in a heap.",
    HINDER_CINEMATIC,
    hinder([amount(20)], "high"),
  ),
  event(
    "balloon-heist",
    "Balloon Heist",
    "Balloons tie onto items and float them away, then pop and rain them everywhere.",
    HINDER_CINEMATIC,
    hinder([amount(20)], "high"),
  ),
  event(
    "meteor",
    "Meteor Strike",
    "A flaming meteor slams into the shop and blasts items off the shelves.",
    HINDER_CINEMATIC,
    hinder([amount(40)], "high"),
  ),
  event(
    "black-hole",
    "Black Hole",
    "A black hole swallows items off the shelves, then spits them out everywhere.",
    HINDER_CINEMATIC,
    hinder([amount(40)], "high"),
  ),
  event(
    "monster-truck",
    "Monster Truck",
    "A monster truck tears round the aisles sending items flying.",
    HINDER_CINEMATIC,
    hinder([amount(35)], "high"),
  ),
  event(
    "kraken",
    "Kraken",
    "Giant tentacles burst up through the floor and swipe items off the shelves.",
    HINDER_CINEMATIC,
    hinder([amount(30)], "high"),
  ),

  // Other
  event("mystery-fog", "Mystery Fog", "A thick fog fills the shop so the streamer can barely see.", OTHER, {
    fields: [duration(15, 60)],
  }),
  event("teleport", "Teleport", "The streamer is whisked away to somewhere outside the shop.", OTHER),
  event("upside-down", "Upside Down", "The streamer's camera flips upside down.", OTHER, {
    fields: [duration(12, 60)],
    sensitive: true,
  }),
  event("camera-spin", "Dizzy Spin", "The streamer's camera spins round and round.", OTHER, {
    fields: [duration(12, 60)],
    sensitive: true,
  }),

  // Reset
  event("dragon", "Dragon Attack", "A dragon burns the shop down and the level resets to a fresh mess.", RESET, {
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  }),
  event(
    "reset-game-timer",
    "Reset Game Timer",
    "SAVE ME? A countdown starts and the streamer is frozen. If chat doesn't send Reset Game Save in time, the dragon resets the shop.",
    RESET,
    { fields: [duration(60, 300, 5)], intent: "challenge", intensity: "high", sensitive: true },
  ),
  event("reset-game-save", "Reset Game Save", "Stops the Reset Game Timer countdown and saves the shop.", RESET, {
    intent: "help",
    intensity: "high",
  }),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "roblox-tidy-up",
  gameId: "cd723550-1df3-4ba2-9eef-6f1efbd05b71",
  name: "HMS - Tidy Up",
  engine: "roblox",
  mod: {
    port: 1024,
    pathPrefix: "/api",
    hmacRequired: false,
    sourceDir: "games/roblox/HMS-Tidy-Up",
    handlerSources: [
      {
        path: "games/roblox/HMS-Tidy-Up/src/server/TidyEvents.luau",
        prefix: "tidy/",
        pattern: 'command == "([a-z-]+)"',
      },
    ],
  },
  footprint: { archetype: "no-physical" },
  commands,
};

export default manifest;
