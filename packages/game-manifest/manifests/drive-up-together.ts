import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// Drive UP: Together (Steam 4058120, Gamevato / Caporta Games, Unity 6000.4.1 IL2CPP / stock BepInEx 6 be.788 plus the
// HmsInteropFixup preloader patcher). A physics driving climb to a finish line; solo is an invite-only lobby of one the
// streamer hosts, co-op is 1-8 players. Every effect acts on the streamer's own owner-simulated car only, so gifts land
// solo, as host and as a joined guest, and never touch another player's car. Leaderboards, achievements and score
// telemetry are blocked for the whole modded session. Design brief and evidence:
// games/unity/Drive UP Together/docs/event-design.md.

const MOD = "games/unity/Drive UP Together/src/EmbeddedServer.Mod";

function secondsField(defaultValue: number, minimum: number, maximum: number): Field {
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

// Shown on the in-game overlay next to the effect.
const attributionField: Field = {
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

// Upward speed in m/s: 9 is a ~4 m hop on flat ground (measured), 20 clears most obstacles.
const launchPowerField: Field = {
  name: "power",
  label: "Launch strength",
  type: "number",
  defaultValue: "9",
  exampleValue: "14",
  minimum: 3,
  maximum: 20,
  step: 1,
  ui: { control: "slider" },
};

const coneCountField: Field = {
  name: "count",
  label: "Cones",
  type: "number",
  defaultValue: "8",
  exampleValue: "12",
  minimum: 1,
  maximum: 20,
  step: 1,
  ui: { control: "slider" },
};

function stateDiff(assert: string, settleMs = 600): Verify {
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

/** A timed native Chat Chaos effect is running on the streamer's car. */
function chaosActive(id: string): string {
  return `after.chaos.active.includes("${id}")`;
}

/** A timed lane is running (robust when an earlier gift of the same kind is still going). */
function laneRunning(lane: string): string {
  return `after.effects.some((e) => e.lane === "${lane}")`;
}

/** Either the effect landed or the gift was an honest, credited miss (nothing to act on right now). */
function orMissed(assert: string, code: string): string {
  return `(${assert}) || (after.commands.misses["${code}"] || 0) > (before.commands.misses["${code}"] || 0)`;
}

const shovePowerField: Field = {
  name: "power",
  label: "Push strength",
  type: "number",
  defaultValue: "3",
  exampleValue: "6",
  minimum: 2,
  maximum: 15,
  step: 1,
  ui: { control: "slider" },
};

// The game's own Chat Chaos effect power. 3 is the measured default (wind: 2.5 m of drift in 3 s at speed).
const strengthField: Field = {
  name: "strength",
  label: "Strength",
  type: "number",
  defaultValue: "3",
  exampleValue: "6",
  minimum: 1,
  maximum: 10,
  step: 1,
  ui: { control: "slider" },
};

// Relative to where the car is facing.
const pushDirectionField: Field = {
  name: "direction",
  label: "Direction",
  type: "select",
  defaultValue: "random",
  exampleValue: "left",
  options: [
    { label: "Random", value: "random" },
    { label: "Left", value: "left" },
    { label: "Right", value: "right" },
  ],
  ui: { control: "segmented" },
};

const speedCapField: Field = {
  name: "kmh",
  label: "Top speed",
  type: "number",
  defaultValue: "20",
  exampleValue: "15",
  minimum: 5,
  maximum: 60,
  step: 1,
  ui: { control: "input", suffix: "km/h" },
};

const boostField: Field = {
  name: "percent",
  label: "Engine power",
  type: "number",
  defaultValue: "200",
  exampleValue: "250",
  minimum: 120,
  maximum: 400,
  step: 10,
  ui: { control: "input", suffix: "%" },
};

// The game's drivable cars (ObjectTable keys with a Vehicle prefab), read from build 26591945. Names are proper names.
const CARS: { label: string; value: string }[] = [
  { label: "Random", value: "random" },
  { label: "Avenor Urbanox", value: "Avenor" },
  { label: "Bagatata Shiron", value: "BagatataShiron" },
  { label: "Bemeve Dolpina Bix7", value: "BemeveDolpinaBix7" },
  { label: "Bemeve EX5 Medix", value: "BemeveEX5Medix" },
  { label: "Bemeve EXEM6", value: "BemeveEXEM6" },
  { label: "Bemeve EXEM6 Dakar", value: "BemeveEXEM6Dakar" },
  { label: "Bemeve EXEM7 Manyak", value: "BemeveEXEM7Manyak" },
  { label: "Bemeve G803", value: "BemeveG803" },
  { label: "Borsha Gayen", value: "BorshaGayen" },
  { label: "Borsha Glassik", value: "BorshaGlassik" },
  { label: "Dayoda Thunder", value: "DayodaThunder" },
  { label: "Dayoda Zoobra", value: "DayodaZoobra" },
  { label: "Dayoda Zoobra Pando", value: "DayodaZoobraPando" },
  { label: "Dayoda Zoobrawide", value: "DayodaZoobrawide" },
  { label: "Dofash Shahin", value: "DofashShahin" },
  { label: "Fiririri FLM40", value: "FiriririFLM40" },
  { label: "Folksfagn Pasaj", value: "FolksfagnPasaj" },
  { label: "Folksfagn Surf", value: "FolksfagnSurf" },
  { label: "Gadillak Premium", value: "GadillakPremium" },
  { label: "Geeb Grand Hawkeye", value: "GeebGrandHawkeye" },
  { label: "Geeb Krank Sharoki", value: "GeebKrankSharoki" },
  { label: "Geeb Rubengler", value: "GeebRubengler" },
  { label: "Geeb Showalye", value: "GeebShowalye" },
  { label: "Lamburgumbur Toros", value: "LamburgumburToros" },
  { label: "Lamburgumbur Toros Kevin", value: "LamburgumburTorosKevin" },
  { label: "Lamburgumbur Toros Vandal", value: "LamburgumburTorosVandal" },
  { label: "Lord Dually Tower", value: "LordDuallyTower" },
  { label: "Lord Haulerbed", value: "LordHaulerbed" },
  { label: "Lord Kity", value: "LordKity" },
  { label: "Lord Mastengo 55S", value: "LordMastengo55S" },
  { label: "Lord Mastengo Detective", value: "LordMastengoDetective" },
  { label: "Lord Mastengo Mak1", value: "LordMastengoMak1" },
  { label: "Lord Mastengo Widebody", value: "LordMastengoWidebody" },
  { label: "Lord Mega Dooty", value: "LordMegaDooty" },
  { label: "Lord Rancher", value: "LordRancher" },
  { label: "Lord Rancher Rotpar", value: "LordRancherRotpar" },
  { label: "Lord Terrakha", value: "LordTerrakha" },
  { label: "Lord Thomas Truck", value: "LordThomasTruck" },
  { label: "Mazerotti Lavanta", value: "MazerottiLavanta" },
  { label: "Mazot Miyav", value: "MazotMiyav" },
  { label: "Mazot Wankelo", value: "MazotWankelo" },
  { label: "Merele Benzin Gelato", value: "MereleBenzinGelato" },
  { label: "Merele Brobas Gigante 6x6", value: "MereleBrobasGigante6x6" },
  { label: "Merele Brobas Grandbus", value: "MereleBrobasGrandbus" },
  { label: "Merele Eyemci Gigante", value: "MereleEyemciGigante" },
  { label: "Merele Eyemci Gigante Hammer", value: "MereleEyemciGiganteHammer" },
  { label: "Merele Eyemci Gigantelimo", value: "MereleEyemciGigantelimo" },
  { label: "Merele Eyemci Grandel", value: "MereleEyemciGrandel" },
  { label: "Muthisbihis Panzervo", value: "MuthisbihisPanzervo" },
  { label: "Muthisbihis Panzervo X", value: "MuthisbihisPanzervoX" },
  { label: "Nassen Kingzilla R34", value: "NassenKingzillaR34" },
  { label: "Nassen Kingzilla R34 Run", value: "NassenKingzillaR34Run" },
  { label: "Nassen Kingzilla R35", value: "NassenKingzillaR35" },
  { label: "Nassen Kingzilla R50", value: "NassenKingzillaR50" },
  { label: "Nassen Kingzilla Widebody", value: "NassenKingzillaWidebody" },
  { label: "Oddi G8", value: "OddiG8" },
  { label: "Ranch Roamer", value: "RanchRoamer" },
  { label: "Ranch Roamer Monarch", value: "RanchRoamerMonarch" },
  { label: "Ranch Roamer Velour", value: "RanchRoamerVelour" },
  { label: "Rough Jam", value: "RoughJam" },
  { label: "Rough Jam Goliath", value: "RoughJamGoliath" },
  { label: "Rough Jam Medix", value: "RoughJamMedix" },
  { label: "Rough Sharjor Artie", value: "RoughSharjorArtie" },
  { label: "Rough Sharjor Cateye", value: "RoughSharjorCateye" },
  { label: "Rough Sharjor Heaventcat", value: "RoughSharjorHeaventcat" },
  { label: "Rough Shellenger Dakar", value: "RoughShellengerDakar" },
  { label: "Rough Shellenger Heavencat", value: "RoughShellengerHeavencat" },
  { label: "Rough Snow Sharjor", value: "RoughSnowSharjor" },
  { label: "Rozirozi Galinon", value: "RoziroziGalinon" },
  { label: "Shavrole Dajooa", value: "ShavroleDajooa" },
  { label: "Shavrole Silver", value: "ShavroleSilver" },
  { label: "Shavrole Silver Patrol", value: "ShavroleSilverPatrol" },
  { label: "Terra Roamer Guardian", value: "TerraRoamerGuardian" },
  { label: "Tiger Space", value: "TigerSpace" },
  { label: "Tiger Space Trail", value: "TigerSpaceTrail" },
];

function numberField(
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
  exampleValue: number,
): Field {
  return {
    name,
    label,
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(exampleValue),
    minimum,
    maximum,
    step: 1,
    ui: { control: "slider" },
  };
}

function distanceField(defaultValue: number): Field {
  return {
    name: "distance",
    label: "Distance ahead",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(defaultValue + 10),
    minimum: 5,
    maximum: 60,
    step: 1,
    ui: { control: "slider", suffix: "m" },
  };
}

const colourField: Field = {
  name: "colour",
  label: "Colour",
  type: "select",
  defaultValue: "random",
  exampleValue: "random",
  options: [
    { label: "Random", value: "random" },
    { label: "Red", value: "red" },
    { label: "Orange", value: "orange" },
    { label: "Yellow", value: "yellow" },
    { label: "Green", value: "green" },
    { label: "Teal", value: "teal" },
    { label: "Blue", value: "blue" },
    { label: "Purple", value: "purple" },
    { label: "Pink", value: "pink" },
    { label: "White", value: "white" },
    { label: "Black", value: "black" },
    { label: "Gold", value: "gold" },
    { label: "Silver", value: "silver" },
  ],
  ui: { control: "select" },
};

const carField: Field = {
  name: "car",
  label: "Car",
  type: "select",
  defaultValue: "random",
  exampleValue: "random",
  options: CARS,
  ui: { control: "select" },
};

const PUSH = "Push";
const DRIVING = "Driving";
const OBSTACLES = "Obstacles";
const HELP = "Help";
const FUN = "Fun";
const CHECKPOINTS = "Checkpoints";
const RESET = "Reset";

/** The car was moved (checkpoint or back to the start), or the gift was an honest miss (no checkpoint that way). */
function moved(code: string): string {
  return orMissed(
    "after.checkpoints.moves > before.checkpoints.moves || after.checkpoints.resets > before.checkpoints.resets",
    code,
  );
}

const commands: Command[] = [
  {
    code: "push/launch",
    name: "Launch Car",
    description: "Pops the streamer's car straight up into the air; where it lands is up to physics and their saves.",
    category: PUSH,
    fields: [launchPowerField, attributionField],
    enabled: true,
    verify: stateDiff(
      "after.chaos.launches > before.chaos.launches && (after.car.grounded === false || after.car.pos[1] > before.car.pos[1] + 0.5)",
      350,
    ),
    design: design("chaos", "high", "The streamer's car pops straight up into the air."),
  },
  {
    code: "push/wind",
    name: "Strong Wind",
    description: "A gust shoves the car sideways for the duration; strongest in the air. Repeat gifts add time.",
    category: PUSH,
    fields: [strengthField, secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(`${laneRunning("wind")} && after.wind.accel > 0`),
    design: design(
      "hinder",
      "medium",
      "A gust shoves the car sideways while the streamer fights to stay on the track.",
    ),
  },
  {
    code: "driving/slippery",
    name: "Slippery Tires",
    description: "The tyres lose grip for the duration: wheelspin, slides on every slope. Replaces Sticky Tires.",
    category: DRIVING,
    fields: [secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(`${laneRunning("grip")} && after.grip.sideMul < 0.5`),
    design: design("hinder", "medium", "The tyres spin and the car slides on every slope."),
  },
  {
    code: "driving/low_gravity",
    name: "Low Gravity",
    description: "Gravity drops for the duration: jumps fly higher and landings float. Repeat gifts add time.",
    category: DRIVING,
    fields: [secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(chaosActive("moon")),
    design: design("chaos", "medium", "The car floats: every bump becomes a huge, slow jump."),
  },
  {
    code: "driving/swap_steering",
    name: "Swap Steering",
    description: "Left steers right and right steers left for the duration. Repeat gifts add time.",
    category: DRIVING,
    fields: [secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(chaosActive("reverse")),
    design: design("hinder", "medium", "The streamer turns left and the car goes right."),
  },
  {
    code: "obstacles/cones",
    name: "Drop Cones",
    description:
      "Traffic cones rain onto the road just ahead of the car and stay for 15 seconds; one carries the gifter's name.",
    category: OBSTACLES,
    fields: [coneCountField, distanceField(19), attributionField],
    enabled: true,
    verify: stateDiff("after.chaos.cones.dropped > before.chaos.cones.dropped"),
    design: design("hinder", "low", "Traffic cones drop onto the road right in front of the car."),
  },
  {
    code: "help/sticky",
    name: "Sticky Tires",
    description: "The tyres grip like glue for the duration, so steep ramps get easier. Replaces Slippery Tires.",
    category: HELP,
    fields: [secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(`${laneRunning("grip")} && after.grip.sideMul > 1.5`),
    design: design("help", "low", "The tyres grip like glue and steep ramps get easy."),
  },
  {
    code: "push/shove",
    name: "Push Car",
    description: "One hard shove to the left, the right or a random side; on a narrow ledge it can push the car off.",
    category: PUSH,
    fields: [shovePowerField, pushDirectionField, attributionField],
    enabled: true,
    verify: stateDiff("after.car2.shoves > before.car2.shoves", 400),
    design: design("hinder", "high", "The car is shoved sideways out of its line."),
  },
  {
    code: "push/bumps",
    name: "Bumpy Ride",
    description: "Random little kicks rock the car for the duration. Repeat gifts add time.",
    category: PUSH,
    fields: [strengthField, secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(chaosActive("bumpy")),
    design: design("chaos", "medium", "The car hops and rocks as if the road were full of potholes."),
  },
  {
    code: "driving/engine_off",
    name: "Stall Engine",
    description:
      "The engine cuts out and the gas pedal does nothing; brakes and steering still work, so a ramp means rolling back.",
    category: DRIVING,
    fields: [secondsField(4, 1, 10), attributionField],
    enabled: true,
    verify: stateDiff("after.car2.stalled === true && after.car2.engineRunning === false", 400),
    design: design("hinder", "high", "The engine dies and the car starts rolling back down the ramp.", true),
  },
  {
    code: "driving/swap_pedals",
    name: "Swap Pedals",
    description: "Gas reverses and the brake drives forward for the duration. Steering is unchanged.",
    category: DRIVING,
    fields: [secondsField(8, 3, 30), attributionField],
    enabled: true,
    verify: stateDiff("after.car2.pedalsSwapped === true && after.car2.inputTaken === true", 400),
    design: design("hinder", "high", "The streamer hits the gas and the car shoots backwards.", true),
  },
  {
    code: "driving/speed_limit",
    name: "Slow Down",
    description: "The car cannot go faster than the chosen top speed for the duration; falling is never slowed.",
    category: DRIVING,
    fields: [speedCapField, secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(`${laneRunning("speed")} && after.car2.speedCapKmh !== null`),
    design: design("hinder", "low", "The car crawls no matter how hard the streamer floors it."),
  },
  {
    code: "help/engine_boost",
    name: "Boost Engine",
    description:
      "Multiplies the engine's power for the duration, so steep ramps are easier to climb. Repeat gifts add time.",
    category: HELP,
    fields: [boostField, secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(`${laneRunning("boost")} && after.car2.boost > 1`),
    design: design("help", "low", "The car surges forward with much more power."),
  },
  {
    code: "fun/honk",
    name: "Honk Horn",
    description: "The car's horn blares for a moment. Sound only: the lights never flash.",
    category: FUN,
    fields: [secondsField(2, 1, 5), attributionField],
    enabled: true,
    verify: stateDiff("after.car2.honking === true", 300),
    design: design("cosmetic", "low", "The streamer's car horn blares."),
  },
  {
    code: "fun/zoom_out",
    name: "Zoom Out",
    description:
      "Pulls the chase camera far back for the duration. Misses when the streamer uses a first-person or hood view.",
    category: FUN,
    fields: [secondsField(10, 3, 60), attributionField],
    enabled: true,
    verify: stateDiff(orMissed(`${laneRunning("zoom")} && after.car2.cameraDistance >= 20`, "fun/zoom_out")),
    design: design("cosmetic", "low", "The camera pulls way back and the car looks tiny on the course."),
  },
  {
    code: "obstacles/balls",
    name: "Drop Balls",
    description:
      "Giant footballs drop onto the road ahead; on a climb they roll back down at the car. Gone after 20 seconds.",
    category: OBSTACLES,
    fields: [
      numberField("count", "Balls", 2, 1, 6, 3),
      numberField("size", "Ball size (m)", 3, 1, 5, 4),
      distanceField(21),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(orMissed("after.drops.ballsDropped > before.drops.ballsDropped", "obstacles/balls")),
    design: design("hinder", "medium", "Giant footballs bounce down the road straight at the car."),
  },
  {
    code: "obstacles/cone_wall",
    name: "Cone Wall",
    description: "A straight wall of traffic cones lands across the road just ahead of the car.",
    category: OBSTACLES,
    fields: [numberField("count", "Cones", 10, 4, 20, 14), distanceField(16), attributionField],
    enabled: true,
    verify: stateDiff("after.drops.coneWalls > before.drops.coneWalls"),
    design: design("hinder", "low", "A line of cones blocks the road right in front of the car."),
  },
  {
    code: "fun/pulse",
    name: "Pulse Size",
    description:
      "The car's body swells bigger and shrinks smaller over and over. Looks only: it drives exactly the same.",
    category: FUN,
    fields: [
      numberField("speed", "Pulse speed", 2, 1, 5, 3),
      { ...numberField("size", "Pulse size", 160, 120, 250, 200), step: 10, ui: { control: "input", suffix: "%" } },
      secondsField(10, 3, 60),
      attributionField,
    ],
    enabled: true,
    verify: stateDiff(`${laneRunning("pulse")} && after.drops.pulseParts > 0`),
    design: design("cosmetic", "low", "The streamer's car balloons up and shrinks down like it is breathing."),
  },
  {
    code: "fun/change_car",
    name: "Change Car",
    description:
      "Swaps the streamer's car for another model right where it is, locked or not. Their garage is never changed. Host or solo only.",
    category: FUN,
    fields: [carField, attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.vehicle.swaps > before.vehicle.swaps", "fun/change_car"), 2500),
    design: design("chaos", "medium", "The streamer's car turns into a completely different vehicle mid-climb."),
  },
  {
    code: "fun/paint",
    name: "Change Colour",
    description:
      "Repaints the streamer's car, a random colour or the one picked. Their saved paint comes back on respawn.",
    category: FUN,
    fields: [colourField, attributionField],
    enabled: true,
    verify: stateDiff("after.paint.count > before.paint.count"),
    design: design("cosmetic", "low", "The streamer's car changes colour on the spot."),
  },
  // Checkpoint moves work even when the lobby has checkpoints switched off. "Next Checkpoint" moving the streamer up
  // the course is a deliberate product decision (2026-11-12), against design rule 3.
  {
    code: "checkpoint/next",
    name: "Next Checkpoint",
    description: "Moves the car forward to the next checkpoint on the course, even when checkpoints are switched off.",
    category: CHECKPOINTS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(moved("checkpoint/next"), 800),
    design: design("help", "high", "The car jumps ahead to the next checkpoint.", true),
  },
  {
    code: "checkpoint/previous",
    name: "Previous Checkpoint",
    description: "Sends the car back to the checkpoint before the one it last reached (the start if there is none).",
    category: CHECKPOINTS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(moved("checkpoint/previous"), 800),
    design: design("hinder", "high", "The car is sent back one checkpoint down the course.", true),
  },
  {
    code: "checkpoint/back",
    name: "Back to Checkpoint",
    description: "Puts the car back on the last checkpoint it reached (the start if it has not reached one).",
    category: CHECKPOINTS,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(moved("checkpoint/back"), 800),
    design: design("hinder", "medium", "The car is put back on its last checkpoint.", true),
  },
  {
    code: "reset/game",
    name: "Reset Game",
    description: "Sends the car all the way back to the start of the map.",
    category: RESET,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff("after.checkpoints.resets > before.checkpoints.resets", 800),
    design: design("hinder", "high", "The car is sent back to the start line.", true),
  },
  {
    code: "reset/timer",
    name: "Reset Game Timer",
    description:
      "Freezes the car and shows a big SAVE ME? countdown. Other gifts wait in a queue. At zero the car goes back to the start; Save Game stops it.",
    category: RESET,
    fields: [secondsField(60, 10, 300), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.saveMe.active === true && after.saveMe.frozen === true", "reset/timer"), 500),
    design: design("chaos", "high", "SAVE ME? fills the screen and a countdown starts while the car is frozen.", true),
  },
  {
    code: "reset/save",
    name: "Save Game",
    description:
      "Stops a running SAVE ME? countdown: the car is free where it stands and GAME SAVED! fills the screen.",
    category: RESET,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.saveMe.saved > before.saveMe.saved", "reset/save"), 500),
    design: design("help", "medium", "GAME SAVED! fills the screen and the countdown is gone."),
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "drive-up-together",
  gameId: "game-drive-up-together",
  name: "Drive UP: Together",
  engine: "unity",
  steamAppId: "4058120",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6165,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      { path: `${MOD}/Car.cs`, prefix: "push/", pattern: 'Register\\("push/([a-z_]+)"' },
      { path: `${MOD}/Car.cs`, prefix: "driving/", pattern: 'Register\\("driving/([a-z_]+)"' },
      { path: `${MOD}/Car.cs`, prefix: "obstacles/", pattern: 'Register\\("obstacles/([a-z_]+)"' },
      { path: `${MOD}/Car.cs`, prefix: "help/", pattern: 'Register\\("help/([a-z_]+)"' },
      { path: `${MOD}/Car2.cs`, prefix: "push/", pattern: 'Register\\("push/([a-z_]+)"' },
      { path: `${MOD}/Car2.cs`, prefix: "driving/", pattern: 'Register\\("driving/([a-z_]+)"' },
      { path: `${MOD}/Car2.cs`, prefix: "help/", pattern: 'Register\\("help/([a-z_]+)"' },
      { path: `${MOD}/Car2.cs`, prefix: "fun/", pattern: 'Register\\("fun/([a-z_]+)"' },
      { path: `${MOD}/Drops.cs`, prefix: "obstacles/", pattern: 'Register\\("obstacles/([a-z_]+)"' },
      { path: `${MOD}/Drops.cs`, prefix: "fun/", pattern: 'Register\\("fun/([a-z_]+)"' },
      { path: `${MOD}/Paint.cs`, prefix: "fun/", pattern: 'Register\\("fun/([a-z_]+)"' },
      { path: `${MOD}/Vehicles.cs`, prefix: "fun/", pattern: 'Register\\("fun/([a-z_]+)"' },
      { path: `${MOD}/Checkpoints.cs`, prefix: "checkpoint/", pattern: 'Register\\("checkpoint/([a-z_]+)"' },
      { path: `${MOD}/Checkpoints.cs`, prefix: "reset/", pattern: 'Register\\("reset/([a-z_]+)"' },
      { path: `${MOD}/SaveMe.cs`, prefix: "reset/", pattern: 'Register\\("reset/([a-z_]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4058120",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
