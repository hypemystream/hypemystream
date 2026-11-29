import type { Command, Design, Field, GameManifest, HandlerSource } from "../src/schema";

const STEAM_APP_ID = "1547000";
const SOURCE_DIR = "games/gta/San-Andreas-Mt-Chiliad";
const BINARIES_PATH = "Gameface/Binaries/Win64";

// Each command family lives in its own file under src/commands/ and registers every code through
// `Command("<family>/<name>", ...)`, so each prefix scans its own file for those registrations.
const FAMILY_SOURCES = {
  race: "Round.cpp",
  vehicle: "Vehicle.cpp",
  physics: "Physics.cpp",
  traffic: "Traffic.cpp",
  world: "World.cpp",
  player: "Player.cpp",
  camera: "Camera.cpp",
  spawn: "Spawn.cpp",
} as const;

const handlerSource = (prefix: keyof typeof FAMILY_SOURCES): HandlerSource => ({
  path: `${SOURCE_DIR}/src/commands/${FAMILY_SOURCES[prefix]}`,
  prefix: `${prefix}/`,
  pattern: `Command\\("${prefix}\\/([a-z0-9_]+)"`,
});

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

const secondsLabel = (seconds: number): string => {
  if (seconds === 60) return "1 Minute";
  if (seconds > 60 && seconds % 60 === 0) return `${seconds / 60} Minutes`;
  return `${seconds} Seconds`;
};

const durationField = (seconds: readonly number[], defaultSeconds: number): Field => ({
  name: "durationSeconds",
  label: "Duration",
  type: "select",
  defaultValue: String(defaultSeconds),
  options: seconds.map((value) => ({ label: secondsLabel(value), value: String(value) })),
});

const winsField: Field = {
  name: "amount",
  label: "Wins",
  type: "select",
  defaultValue: "1",
  exampleValue: "2",
  options: [1, 2, 3, 5, 10].map((value) => ({ label: String(value), value: String(value) })),
  ui: { control: "segmented" },
};

const climbTimeField: Field = {
  name: "amount",
  label: "Time",
  type: "select",
  defaultValue: "30",
  options: [10, 30, 60, 120].map((value) => ({ label: secondsLabel(value), value: String(value) })),
};

/** Traffic attacks read `count` (clamped 1..max per attack in Traffic.cpp). */
const carsField = (max: number, defaultCount: number): Field => ({
  name: "count",
  label: "Cars",
  type: "select",
  defaultValue: String(defaultCount),
  options: Array.from({ length: max }, (_, index) => index + 1).map((value) => ({
    label: value === 1 ? "1 Car" : `${value} Cars`,
    value: String(value),
  })),
  ui: { control: "segmented" },
});

/** `vehicle/replace_selected` reads `modelId` (clamped 400..611; a model missing from the game is a miss). */
const selectedVehicleField: Field = {
  name: "modelId",
  label: "Vehicle",
  type: "select",
  defaultValue: "411",
  options: (
    [
      [411, "Infernus"],
      [541, "Bullet"],
      [451, "Turismo"],
      [429, "Banshee"],
      [494, "Hotring Racer"],
      [522, "NRG-500"],
      [468, "Sanchez"],
      [424, "BF Injection"],
      [495, "Sandking"],
      [444, "Monster"],
      [471, "Quad"],
      [510, "Mountain Bike"],
      [481, "BMX"],
      [462, "Faggio"],
      [457, "Caddy"],
      [571, "Kart"],
      [532, "Combine Harvester"],
      [432, "Rhino"],
      [487, "Maverick"],
      [520, "Hydra"],
    ] as const
  ).map(([modelId, name]) => ({ label: name, value: String(modelId) })),
};

/** `/state` reports the code, outcome and detail of the last command the dispatcher ran. */
const ran = (code: string): string => `after.game.lastCode === "${code}" && after.game.lastStatus === "ok"`;
/** Commands with a documented precondition may end in a credited miss instead of an effect. */
const ranOrMissed = (code: string, okCheck = "true"): string =>
  `after.game.lastCode === "${code}" && ((after.game.lastStatus === "ok" && ${okCheck}) || after.game.lastStatus === "miss")`;
/** A timed effect is listed in `/state`'s activeEffects while it runs. */
const effectActive = (code: string): string => `after.game.activeEffects.includes("${code}")`;
// Not "more than before": attack crews stay tracked until CJ leaves them, so an attack can replace older entries.
const spawnedSome = "after.game.ownedEntities > 0";

const command = (
  spec: Omit<Command, "enabled" | "fields" | "design"> & { fields?: Field[]; design: Design; enabled?: boolean },
): Command => ({
  ...spec,
  fields: [...(spec.fields ?? []), attributionField],
  enabled: spec.enabled ?? true,
});

/** A swap onto one fixed model (or a small fixed pool): `/state` reports the model CJ ends up in. */
const fixedSwap = (
  code: string,
  name: string,
  description: string,
  models: readonly number[],
  design: Design,
): Command =>
  command({
    code,
    name,
    description,
    category: "Vehicle Swap",
    verify: {
      kind: "state-diff",
      settleMs: 2500,
      assert:
        models.length === 1
          ? `${ran(code)} && after.game.vehicleModel === ${models[0]}`
          : `${ran(code)} && [${models.join(", ")}].includes(after.game.vehicleModel)`,
    },
    design,
  });

/** A swap onto a random model from a pool: the runtime never picks the model CJ is already in. */
const poolSwap = (code: string, name: string, description: string, design: Design): Command =>
  command({
    code,
    name,
    description,
    category: "Vehicle Swap",
    verify: {
      kind: "state-diff",
      settleMs: 2500,
      assert: `${ran(code)} && after.game.vehicleModel !== before.game.vehicleModel`,
    },
    design,
  });

/** A per-vehicle timed effect (Needs::Vehicle) that follows CJ through swaps until it expires. */
const vehicleEffect = (
  code: string,
  name: string,
  description: string,
  duration: Field,
  design: Design,
  category = "Vehicle Effects",
): Command =>
  command({
    code,
    name,
    description,
    category,
    fields: [duration],
    verify: { kind: "state-diff", settleMs: 1000, assert: ranOrMissed(code, effectActive(code)) },
    design,
  });

/** An instant vehicle action (Needs::Vehicle): a credited miss on foot. */
const vehicleAction = (
  code: string,
  name: string,
  description: string,
  category: string,
  design: Design,
  okCheck = "true",
): Command =>
  command({
    code,
    name,
    description,
    category,
    verify: { kind: "state-diff", settleMs: 750, assert: ranOrMissed(code, okCheck) },
    design,
  });

/** A traffic attack: spawned crews are tracked owned entities for their lifetime. */
const trafficAttack = (
  code: string,
  name: string,
  description: string,
  fields: Field[],
  design: Design,
  category = "Traffic",
): Command =>
  command({
    code,
    name,
    description,
    category,
    fields,
    verify: { kind: "state-diff", settleMs: 4000, assert: `${ran(code)} && ${spawnedSome}` },
    design,
  });

const NEEDS_VEHICLE = "Needs CJ to be in a vehicle.";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "gta-san-andreas-mt-chiliad",
  gameId: "game-gta-san-andreas-mt-chiliad",
  name: "GTA San Andreas: Mt Chiliad",
  engine: "gta",
  steamAppId: STEAM_APP_ID,
  mod: {
    // Flipped to true together with the first accepted mod.staging-autopublish.lock (/ship-mod).
    stagingAutopublish: true,
    port: 9887,
    pathPrefix: "",
    // The loopback HTTP host verifies each command with the desktop-issued per-session HMAC key.
    hmacRequired: true,
    handlerSources: [
      handlerSource("race"),
      handlerSource("vehicle"),
      handlerSource("physics"),
      handlerSource("traffic"),
      handlerSource("world"),
      handlerSource("player"),
      handlerSource("camera"),
      handlerSource("spawn"),
    ],
    sourceDir: SOURCE_DIR,
  },
  // HMS's own native runtime: the winmm.dll proxy and the mod are this SKU's whole hashed footprint,
  // interleaved next to SanAndreas.exe. No CLEO Redux, no Ultimate ASI Loader, no shared runtime.
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
  },
  desktop: {
    detector: `steam:${STEAM_APP_ID}`,
    ipcChannels: [],
  },
  engineConfig: {
    engine: "gta",
    profile: "san-andreas-de-native",
    steamAppId: STEAM_APP_ID,
    baseGameName: "Grand Theft Auto: San Andreas – The Definitive Edition",
    binariesPath: BINARIES_PATH,
    launcherExe: "PlayGTASanAndreas.exe",
    epicAppName: "0828ecd4297c4f89bfcc45420e695b67",
    port: 9887,
    modPlugin: `${BINARIES_PATH}/HypeMyStreamSAChiliad.dll`,
    proxyDll: `${BINARIES_PATH}/winmm.dll`,
    modFiles: [`${BINARIES_PATH}/winmm.dll`, `${BINARIES_PATH}/HypeMyStreamSAChiliad.dll`],
    antiCheat: null,
    // The mod writes HypeMyStreamSAChiliad.ini (its settings) at runtime; it is the streamer's, not
    // part of the footprint, and survives uninstall.
    ipcDirs: [],
  },
  commands: [
    // --- Round ----------------------------------------------------------------------------------
    command({
      code: "race/restart",
      name: "Back to the Start",
      description: "Fades CJ back to the Los Santos airport start on a Sanchez. Starts the race if it isn't running.",
      category: "Round",
      verify: {
        kind: "state-diff",
        settleMs: 6000,
        assert: `${ran("race/restart")} && after.game.raceActive === true`,
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The screen fades and CJ is back at the bottom of Mount Chiliad on a Sanchez.",
        streamerSensitive: true,
      },
    }),
    command({
      code: "race/finish",
      name: "Summit Teleport",
      description: "Drops CJ 13 m short of the summit finish line — he still has to cross it himself.",
      category: "Round",
      verify: {
        kind: "state-diff",
        settleMs: 6000,
        assert: `${ran("race/finish")} && after.game.summitDistance < 30`,
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "CJ is dropped just short of the summit and has to cross the finish line.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "race/add_win",
      name: "Add Wins",
      description: "Adds wins to the Mt Chiliad win counter.",
      category: "Round",
      fields: [winsField],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("race/add_win")} && after.game.wins === before.game.wins + Number(params.amount ?? 1)`,
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer's summit win counter goes up.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "race/remove_win",
      name: "Remove Wins",
      description: "Removes wins from the Mt Chiliad win counter.",
      category: "Round",
      fields: [winsField],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("race/remove_win")} && after.game.wins === before.game.wins - Number(params.amount ?? 1)`,
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer's summit win counter goes down.",
        streamerSensitive: true,
      },
    }),
    command({
      code: "race/add_time",
      name: "Add Climb Time",
      description: "Adds time to the climb timer. Only works while the climb timer is on.",
      category: "Round",
      fields: [climbTimeField],
      verify: { kind: "state-diff", settleMs: 750, assert: ranOrMissed("race/add_time") },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Extra seconds land on the streamer's climb timer.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "race/remove_time",
      name: "Remove Climb Time",
      description: "Removes time from the climb timer. Only works while the climb timer is on.",
      category: "Round",
      fields: [climbTimeField],
      verify: { kind: "state-diff", settleMs: 750, assert: ranOrMissed("race/remove_time") },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Seconds are ripped off the streamer's climb timer.",
        streamerSensitive: true,
      },
    }),

    // --- Vehicle Swap ---------------------------------------------------------------------------
    command({
      code: "vehicle/replace_random",
      name: "Random Vehicle",
      description: "Swaps CJ's vehicle for a random drivable or flyable San Andreas vehicle, keeping his momentum.",
      category: "Vehicle Swap",
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: `${ran("vehicle/replace_random")} && after.game.vehicleModel !== before.game.vehicleModel`,
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "CJ's ride turns into a random San Andreas vehicle mid-climb without losing speed.",
        streamerSensitive: false,
      },
    }),
    poolSwap(
      "vehicle/replace_bad",
      "Terrible Vehicle",
      "Swaps CJ's vehicle for something awful — a lawnmower, kart, golf caddy, scooter, BMX, tractor, combine harvester, tug, sweeper or Vortex.",
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "CJ's ride turns into a lawnmower, golf caddy or something equally useless for a mountain.",
        streamerSensitive: false,
      },
    ),
    poolSwap(
      "vehicle/replace_good",
      "Supercar",
      "Swaps CJ into a fast ride — Infernus, Bullet, Turismo, NRG-500, Sanchez, Monster, Sandking or Patriot — keeping his momentum.",
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "CJ's ride is upgraded to a supercar, superbike or off-roader mid-climb.",
        streamerSensitive: false,
      },
    ),
    poolSwap("vehicle/replace_boat", "Boat Time", "Swaps CJ's vehicle for a random boat — on a mountain.", {
      intent: "chaos",
      intensity: "high",
      viewerFacing: "CJ is suddenly sitting in a boat halfway up Mount Chiliad.",
      streamerSensitive: false,
    }),
    poolSwap("vehicle/replace_air", "Take Off", "Swaps CJ into a random helicopter or plane.", {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "CJ's ride turns into a helicopter or plane on the mountain trail.",
      streamerSensitive: false,
    }),
    poolSwap(
      "vehicle/replace_plane",
      "Plane Time",
      "Swaps CJ into a random plane — anything from a Cropduster to an AT-400.",
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "CJ is suddenly at the controls of a plane on the mountain side.",
        streamerSensitive: false,
      },
    ),
    command({
      code: "vehicle/replace_selected",
      name: "Vehicle Delivery",
      description: "Swaps CJ into the chosen vehicle, keeping his momentum on land.",
      category: "Vehicle Swap",
      fields: [selectedVehicleField],
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: `${ran("vehicle/replace_selected")} && after.game.vehicleModel === Number(params.modelId ?? 411)`,
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "CJ's ride is swapped for the exact vehicle the viewer's gift delivers.",
        streamerSensitive: false,
      },
    }),
    fixedSwap(
      "vehicle/chiliad_challenge",
      "Chiliad Challenge Bike",
      "Swaps CJ onto the Mountain Bike from San Andreas' own Chiliad Challenge.",
      [510],
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "CJ suddenly has to pedal up the mountain on the classic Chiliad Challenge bike.",
        streamerSensitive: false,
      },
    ),
    fixedSwap("vehicle/bmx_time", "BMX Time", "Swaps CJ onto a BMX.", [481], {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "CJ is squeezed onto a tiny BMX halfway up the mountain.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/scooter_time", "Scooter Time", "Swaps CJ onto a Faggio scooter.", [462], {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "CJ putters up the mountain on a Faggio scooter.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/tractor_time", "Tractor Time", "Swaps CJ into a tractor.", [531], {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "CJ crawls up the mountain trail in a farm tractor.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/bus_life", "Bus Life", "Swaps CJ into a city bus.", [431], {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "CJ has to drive a full-size city bus up the mountain.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/trucker_bob", "Trucker", "Swaps CJ into a Linerunner truck cab.", [403], {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "CJ's ride turns into a big Linerunner truck cab.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/tiny_car", "Tiny Car", "Swaps CJ into a go-kart.", [571], {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "CJ is crammed into a tiny go-kart on the mountain trail.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/limo_time", "Limo Time", "Swaps CJ into a Stretch limo.", [409], {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "CJ tries to get a long Stretch limo round the mountain bends.",
      streamerSensitive: false,
    }),
    fixedSwap("vehicle/monster_truck", "Monster Truck", "Swaps CJ into a monster truck.", [444, 556, 557], {
      intent: "help",
      intensity: "medium",
      viewerFacing: "CJ's ride turns into a monster truck that climbs over everything.",
      streamerSensitive: false,
    }),

    // --- Vehicle Effects ------------------------------------------------------------------------
    vehicleEffect(
      "vehicle/low_traction",
      "Ice Tyres",
      "Turns the tyres to ice for a while. Needs CJ to be in a vehicle.",
      durationField([5, 10, 15, 20, 30, 45, 60], 15),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "CJ's tyres lose all grip and the vehicle slides around the mountain trail.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/rocket_car",
      "Rocket Car",
      `The vehicle keeps speeding up on its own for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 10),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "CJ's vehicle takes off like a rocket and won't stop accelerating.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/mega_gravity",
      "Mega Gravity",
      `Makes the vehicle super heavy and pins it to the ground for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "CJ's vehicle turns to lead and struggles up every slope.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/bouncy_cars",
      "Bouncy Car",
      `The vehicle bounces into the air every second or so for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "CJ's vehicle keeps bouncing up off the trail like a pogo stick.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/disco_mode",
      "Disco Mode",
      `The vehicle's paint flashes through random colours for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "CJ's vehicle cycles through random paint colours like a disco ball.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/ghost_car",
      "Ghost Car",
      `Makes CJ's vehicle invisible for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "CJ's vehicle vanishes and he rides up the mountain on thin air.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/kill_engine",
      "Engine Dead",
      `Kills the engine for a while — the vehicle can only coast. ${NEEDS_VEHICLE}`,
      durationField([5, 8, 10, 15, 20], 8),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ's engine cuts out and he rolls to a stop on the slope.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/car_dance",
      "Lowrider Dance",
      `Fits hydraulics and rocks the vehicle side to side for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "cosmetic",
        intensity: "medium",
        viewerFacing: "CJ's vehicle starts a lowrider hydraulics dance on the mountain.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/door_dance",
      "Door Dance",
      `The doors flap open and shut for a while. ${NEEDS_VEHICLE}`,
      durationField([6, 12, 20, 30], 12),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "All of CJ's car doors flap open and shut in rhythm.",
        streamerSensitive: false,
      },
    ),
    vehicleEffect(
      "vehicle/no_brakes",
      "No Brakes",
      `The brakes barely work for a while — the vehicle holds on to its top speed. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 10),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ's brakes give out and he can't slow down for the bends.",
        streamerSensitive: false,
      },
    ),
    vehicleAction(
      "vehicle/spin",
      "Spin Out",
      `Sends the vehicle into a sudden spin. ${NEEDS_VEHICLE}`,
      "Vehicle Effects",
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "CJ's vehicle suddenly spins out on the trail.",
        streamerSensitive: false,
      },
    ),
    vehicleAction(
      "vehicle/turn_around",
      "Turn Around",
      `Turns the vehicle 180° at the same speed — straight back down the mountain. ${NEEDS_VEHICLE}`,
      "Vehicle Effects",
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ's vehicle snaps round and races back down the mountain.",
        streamerSensitive: false,
      },
    ),
    vehicleAction(
      "vehicle/flip",
      "Flip Vehicle",
      `Flips the vehicle onto its roof. ${NEEDS_VEHICLE}`,
      "Vehicle Effects",
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ's vehicle is flipped upside down on the trail.",
        streamerSensitive: false,
      },
    ),

    // --- Vehicle Damage -------------------------------------------------------------------------
    vehicleAction("vehicle/pop_one_tyre", "Flat Tyre", `Bursts one random tyre. ${NEEDS_VEHICLE}`, "Vehicle Damage", {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "One of CJ's tyres bursts and the vehicle starts to pull.",
      streamerSensitive: false,
    }),
    vehicleAction(
      "vehicle/pop_all_tyres",
      "Pop All Tyres",
      `Bursts all four tyres. ${NEEDS_VEHICLE}`,
      "Vehicle Damage",
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "All of CJ's tyres burst and he grinds up the mountain on the rims.",
        streamerSensitive: false,
      },
    ),
    command({
      code: "vehicle/engine_fire",
      name: "Engine Fire",
      description: `Sets the engine on fire — the vehicle explodes a few seconds later unless CJ bails out or gets a repair. ${NEEDS_VEHICLE}`,
      category: "Vehicle Damage",
      // Lethal if the streamer doesn't react: streamer opt-in.
      enabled: false,
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: ranOrMissed("vehicle/engine_fire", "after.game.vehicleHealth <= 250"),
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ's engine bursts into flames and he has to bail before it blows.",
        streamerSensitive: true,
      },
    }),
    vehicleAction(
      "vehicle/doors_gone",
      "Doors Gone",
      `Rips off every door and the boot. ${NEEDS_VEHICLE}`,
      "Vehicle Damage",
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "Every door and the boot fly off CJ's vehicle.",
        streamerSensitive: false,
      },
    ),
    vehicleAction(
      "vehicle/break_vehicle",
      "Wrecked",
      `Rips off the doors and panels, bursts a tyre and leaves the vehicle badly damaged. ${NEEDS_VEHICLE}`,
      "Vehicle Damage",
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ's vehicle is torn to pieces and left smoking on the trail.",
        streamerSensitive: false,
      },
      "after.game.vehicleHealth <= 400",
    ),

    // --- Vehicle Help ---------------------------------------------------------------------------
    vehicleAction(
      "vehicle/repair",
      "Repair",
      `Fully repairs the vehicle. ${NEEDS_VEHICLE}`,
      "Vehicle Help",
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "CJ's battered vehicle is instantly repaired like new.",
        streamerSensitive: false,
      },
      "after.game.vehicleHealth >= 990",
    ),
    vehicleAction("vehicle/repair_tyres", "New Tyres", `Fixes all four tyres. ${NEEDS_VEHICLE}`, "Vehicle Help", {
      intent: "help",
      intensity: "low",
      viewerFacing: "CJ's flat tyres are swapped for fresh ones.",
      streamerSensitive: false,
    }),
    vehicleAction(
      "vehicle/nitrous",
      "Nitrous",
      `Fits nitro to the vehicle — fire it with the vehicle's nitro button. ${NEEDS_VEHICLE}`,
      "Vehicle Help",
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "CJ's vehicle gets a nitro kit for a burst of speed up the mountain.",
        streamerSensitive: false,
      },
    ),

    // --- Physics --------------------------------------------------------------------------------
    command({
      code: "physics/launch",
      name: "Launch",
      description: "Launches CJ (and his vehicle) into the air.",
      category: "Physics",
      fields: [
        {
          name: "intensity",
          label: "Intensity",
          type: "select",
          defaultValue: "1",
          options: [
            { label: "Hop (~5 m)", value: "1" },
            { label: "Launch (~10 m)", value: "2" },
            { label: "Big Launch (~25 m)", value: "3" },
            { label: "Sky High (~100 m)", value: "4" },
            { label: "Into Orbit (~500 m)", value: "5" },
          ],
        },
      ],
      verify: { kind: "state-diff", settleMs: 1500, assert: ran("physics/launch") },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "CJ and his ride are flung into the air above the trail.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/rocket_boost",
      name: "Rocket Boost",
      description: "Blasts the vehicle forward with a burst of speed — or throws CJ forward on foot.",
      category: "Physics",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("physics/rocket_boost") },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "CJ is rocketed forward up the trail.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/yeet",
      name: "Yeet",
      description: "Throws CJ (and his vehicle) forward and up — further than a launch.",
      category: "Physics",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("physics/yeet") },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "CJ and his ride are yeeted forward through the air.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/kickflip",
      name: "Kickflip",
      description: `Pops the vehicle into the air and spins it through a full barrel roll. ${NEEDS_VEHICLE}`,
      category: "Physics",
      verify: { kind: "state-diff", settleMs: 750, assert: ranOrMissed("physics/kickflip") },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "CJ's vehicle pops up and barrel-rolls through the air.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/hard_left",
      name: "Hard Left",
      description: "Shoves CJ (and his vehicle) hard to the left.",
      category: "Physics",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("physics/hard_left") },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "CJ is slammed sideways to the left.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/hard_right",
      name: "Hard Right",
      description: "Shoves CJ (and his vehicle) hard to the right.",
      category: "Physics",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("physics/hard_right") },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "CJ is slammed sideways to the right.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/wind_gust",
      name: "Wind Gust",
      description: "A gust of wind shoves CJ (and his vehicle) in a random direction.",
      category: "Physics",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("physics/wind_gust") },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A gust of wind knocks CJ off his line.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "physics/earthquake",
      name: "Earthquake",
      description: "Shakes the camera and rattles CJ's vehicle around for a while.",
      category: "Physics",
      fields: [durationField([5, 10, 15, 20, 30], 10)],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("physics/earthquake")} && ${effectActive("physics/earthquake")}`,
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The mountain shakes and CJ's vehicle rattles around the trail.",
        streamerSensitive: false,
      },
    }),

    // --- Traffic --------------------------------------------------------------------------------
    trafficAttack(
      "traffic/ballas_attack",
      "Ballas Attack",
      "Purple Ballas cars spawn behind the streamer and try to ram them.",
      [carsField(3, 1), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Purple Ballas cars roar up behind the streamer and try to ram them off the mountain.",
        streamerSensitive: true,
      },
    ),
    trafficAttack(
      "traffic/taxi_attack",
      "Taxi Attack",
      "Taxis spawn behind the streamer and try to ram them.",
      [carsField(3, 2), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A pack of taxis chases the streamer up the mountain trying to ram them.",
        streamerSensitive: false,
      },
    ),
    trafficAttack(
      "traffic/bus_attack",
      "Bus Attack",
      "Buses come down the road at the streamer and try to ram them.",
      [carsField(3, 1), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A bus comes barrelling down the mountain straight at the streamer.",
        streamerSensitive: false,
      },
    ),
    trafficAttack(
      "traffic/truck_attack",
      "Truck Attack",
      "Big trucks come down the road at the streamer and try to ram them.",
      [carsField(3, 1), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A big rig comes thundering down the mountain straight at the streamer.",
        streamerSensitive: false,
      },
    ),
    trafficAttack(
      "traffic/wrong_way_convoy",
      "Wrong-Way Convoy",
      "A convoy of trucks comes head-on down the road and tries to ram the streamer.",
      [carsField(4, 3), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A whole convoy of trucks comes head-on down the trail at the streamer.",
        streamerSensitive: true,
      },
    ),
    trafficAttack(
      "traffic/ice_cream_attack",
      "Ice Cream Attack",
      "Mr. Whoopee ice cream vans chase the streamer and try to ram them.",
      [carsField(3, 2), durationField([10, 15, 20, 30], 15)],
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Ice cream vans chase the streamer up the mountain trying to ram them.",
        streamerSensitive: false,
      },
    ),
    trafficAttack(
      "traffic/rhino_chase",
      "Rhino Chase",
      "A Rhino tank chases the streamer and tries to ram them.",
      [carsField(3, 1), durationField([10, 15, 20, 30], 20)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "An army Rhino tank rolls up behind the streamer and tries to flatten them.",
        streamerSensitive: true,
      },
    ),
    trafficAttack(
      "traffic/street_racers",
      "Street Racers",
      "Fast street racers speed up behind the streamer and try to block them.",
      [carsField(3, 3), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Street racers in supercars swarm the streamer and cut them off.",
        streamerSensitive: false,
      },
    ),
    trafficAttack(
      "traffic/ghost_car",
      "Ghost Rammer",
      "An invisible, indestructible car spawns behind the streamer and tries to ram them.",
      [carsField(3, 1), durationField([10, 15, 20, 30], 15)],
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Something invisible keeps slamming into the streamer's vehicle.",
        streamerSensitive: false,
      },
    ),

    // --- Police ---------------------------------------------------------------------------------
    trafficAttack(
      "traffic/police_ambush",
      "Police Ambush",
      "Hostile police cars come down the road at the streamer and try to ram them.",
      [carsField(3, 2), durationField([10, 15, 20, 30], 15)],
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Police cruisers come screaming down the mountain to ram the streamer.",
        streamerSensitive: true,
      },
      "Police",
    ),
    command({
      code: "traffic/police_roadblock",
      name: "Police Roadblock",
      description: "Parks three police cars across the road ahead of CJ for a while.",
      category: "Police",
      fields: [durationField([10, 15, 20, 30], 15)],
      verify: {
        kind: "state-diff",
        settleMs: 4000,
        assert: `${ran("traffic/police_roadblock")} && ${spawnedSome}`,
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A police roadblock appears across the trail ahead of the streamer.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "player/wanted_level",
      name: "Wanted Level",
      description: "Gives CJ wanted stars for a while. They clear again when the time is up.",
      category: "Police",
      fields: [
        {
          name: "level",
          label: "Stars",
          type: "select",
          defaultValue: "2",
          options: [1, 2, 3, 4, 5, 6].map((value) => ({
            label: value === 1 ? "1 Star" : `${value} Stars`,
            value: String(value),
          })),
          ui: { control: "segmented" },
        },
        durationField([15, 30, 45, 60], 30),
      ],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("player/wanted_level")} && after.game.wanted >= 1 && ${effectActive("player/wanted_level")}`,
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Wanted stars light up and the cops start chasing CJ up the mountain.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "player/wanted_clear",
      name: "Clear Wanted",
      description: "Clears CJ's wanted level.",
      category: "Police",
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("player/wanted_clear")} && after.game.wanted === 0`,
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "CJ's wanted stars disappear and the cops back off.",
        streamerSensitive: false,
      },
    }),

    // --- Explosions -----------------------------------------------------------------------------
    command({
      code: "world/explosion_small",
      name: "Explosion Ahead",
      description: "Sets off a small explosion about 2 m ahead of CJ — a little further when he's moving.",
      category: "Explosions",
      verify: { kind: "state-diff", settleMs: 1000, assert: ran("world/explosion_small") },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A small explosion goes off on the trail just ahead of CJ.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/explosion_large",
      name: "Big Explosion",
      description: "Sets off a big explosion just ahead of CJ that takes 70% of his health. It never kills him.",
      category: "Explosions",
      verify: { kind: "state-diff", settleMs: 1000, assert: ran("world/explosion_large") },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A huge explosion erupts on the trail ahead of CJ.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/air_strike",
      name: "Air Strike",
      description: "A line of explosions walks across the route ahead of CJ.",
      category: "Explosions",
      fields: [
        {
          name: "intensity",
          label: "Intensity",
          type: "select",
          defaultValue: "2",
          options: [
            { label: "Light (4 blasts)", value: "1" },
            { label: "Heavy (7 blasts)", value: "2" },
            { label: "Devastating (10 blasts)", value: "3" },
          ],
        },
      ],
      verify: { kind: "state-diff", settleMs: 1000, assert: ran("world/air_strike") },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "An air strike carpets the trail ahead of CJ with explosions.",
        streamerSensitive: false,
      },
    }),

    // --- Sky Drops ------------------------------------------------------------------------------
    command({
      code: "world/drop_truck",
      name: "Truck Drop",
      description:
        "A truck falls from the sky into CJ's path, timed to land just ahead of him, and stays there. It never lands within 12 m of CJ.",
      category: "Sky Drops",
      verify: { kind: "state-diff", settleMs: 4000, assert: `${ran("world/drop_truck")} && ${spawnedSome}` },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A truck falls out of the sky and crashes onto the trail ahead.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/drop_boat",
      name: "Boat Drop",
      description:
        "A boat falls from the sky into CJ's path, timed to land just ahead of him, and stays there. It never lands within 12 m of CJ.",
      category: "Sky Drops",
      verify: { kind: "state-diff", settleMs: 4000, assert: `${ran("world/drop_boat")} && ${spawnedSome}` },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A boat falls out of the sky and lands on the mountain trail ahead.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/cash_rain",
      name: "Cash Rain",
      description: "Drops a ring of ten cash pickups around CJ.",
      category: "Sky Drops",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("world/cash_rain") },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Stacks of cash appear in a ring around CJ.",
        streamerSensitive: false,
      },
    }),

    // --- World Chaos ----------------------------------------------------------------------------
    command({
      code: "world/raining_cars",
      name: "Raining Cars",
      description:
        "Cars fall onto the route ahead for a while. They never land within 18 m of CJ and can't burn or explode.",
      category: "World Chaos",
      fields: [durationField([5, 10, 15, 20, 30], 10)],
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: `${ran("world/raining_cars")} && ${effectActive("world/raining_cars")}`,
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Cars rain out of the sky onto the trail ahead of CJ.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/lightning_strike",
      name: "Lightning Strike",
      description: "Rain rolls in and lightning strikes beside the road ahead of CJ.",
      category: "World Chaos",
      verify: { kind: "state-diff", settleMs: 1000, assert: ran("world/lightning_strike") },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Rain sweeps in and a lightning bolt strikes right beside the trail.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/la_riots",
      name: "LA Riots",
      description: "Switches on San Andreas' riot mode for a while.",
      category: "World Chaos",
      fields: [durationField([15, 30, 45, 60], 30)],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("world/la_riots")} && ${effectActive("world/la_riots")}`,
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "San Andreas erupts into its infamous riot mode.",
        streamerSensitive: false,
      },
    }),

    // --- World ----------------------------------------------------------------------------------
    command({
      code: "world/weather",
      name: "Weather Change",
      description: "Forces the chosen weather for a while.",
      category: "World",
      fields: [
        {
          name: "weather",
          label: "Weather",
          type: "select",
          defaultValue: "16",
          options: [
            { label: "Sunny", value: "0" },
            { label: "Fog", value: "9" },
            { label: "Rain", value: "16" },
            { label: "Sandstorm", value: "19" },
          ],
          ui: { control: "segmented" },
        },
        durationField([30, 60, 120, 180, 300], 60),
      ],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("world/weather")} && ${effectActive("world/weather")}`,
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The weather on the mountain instantly changes to sun, fog, rain or a sandstorm.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/night_time",
      name: "Night Time",
      description: "Sets the clock to midnight.",
      category: "World",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("world/night_time") },
      design: {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "It's suddenly the middle of the night on Mount Chiliad.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/day_time",
      name: "Day Time",
      description: "Sets the clock to midday.",
      category: "World",
      verify: { kind: "state-diff", settleMs: 750, assert: ran("world/day_time") },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The sun jumps to midday over Mount Chiliad.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/slow_motion",
      name: "Slow Motion",
      description: "Slows the whole game to half speed for a while. Ends Fast Forward.",
      category: "World",
      fields: [durationField([5, 10, 15, 20, 30], 10)],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("world/slow_motion")} && ${effectActive("world/slow_motion")}`,
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Everything drops into slow motion.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "world/fast_speed",
      name: "Fast Forward",
      description: "Speeds the whole game up to 1.5× for a while. Ends Slow Motion.",
      category: "World",
      fields: [durationField([5, 10, 15, 20, 30], 10)],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("world/fast_speed")} && ${effectActive("world/fast_speed")}`,
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The whole game runs in fast forward.",
        streamerSensitive: false,
      },
    }),

    // --- Player ---------------------------------------------------------------------------------
    command({
      code: "player/eject",
      name: "Eject",
      description: `Throws CJ out of his vehicle and up into the air. ${NEEDS_VEHICLE}`,
      category: "Player",
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: ranOrMissed("player/eject", "after.game.inVehicle === false"),
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ is launched out of his seat and left without a ride.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "player/sky_dive",
      name: "Sky Dive",
      description: "Lifts CJ high into the sky with a parachute. His vehicle stays behind.",
      category: "Player",
      fields: [
        {
          name: "height",
          label: "Height",
          type: "select",
          defaultValue: "250",
          options: [100, 250, 400, 600].map((value) => ({ label: `${value} m`, value: String(value) })),
          ui: { control: "segmented" },
        },
      ],
      verify: { kind: "state-diff", settleMs: 6000, assert: ran("player/sky_dive") },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "CJ is suddenly high in the sky with a parachute and no vehicle.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "player/random_teleport",
      name: "Random Teleport",
      description: "Teleports CJ (and his vehicle) to a random spot nearby, 120–300 m away in any direction.",
      category: "Player",
      verify: { kind: "state-diff", settleMs: 6000, assert: ran("player/random_teleport") },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The screen fades and CJ reappears a few hundred metres away, somewhere nearby.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "player/kill",
      name: "Wasted",
      description: "Kills CJ instantly.",
      category: "Player",
      // Instantly lethal: streamer opt-in.
      enabled: false,
      verify: { kind: "state-diff", settleMs: 750, assert: ran("player/kill") },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CJ drops dead on the spot — WASTED.",
        streamerSensitive: true,
      },
    }),

    // --- Player Help ----------------------------------------------------------------------------
    command({
      code: "player/heal",
      name: "Heal",
      description: "Heals CJ to full health and full armour.",
      category: "Player Help",
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("player/heal")} && after.game.health >= 100`,
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "CJ's health and armour bars fill back up.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "player/jetpack",
      name: "Jetpack",
      description: "Straps a jetpack onto CJ. Only works on foot.",
      category: "Player Help",
      verify: { kind: "state-diff", settleMs: 750, assert: ranOrMissed("player/jetpack") },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "CJ straps on a jetpack and can fly up the mountain.",
        streamerSensitive: false,
      },
    }),

    // --- Camera ---------------------------------------------------------------------------------
    command({
      code: "camera/drunk",
      name: "Drunk",
      description: "CJ gets drunk for a while — wobbly camera and delayed controls.",
      category: "Camera",
      fields: [durationField([10, 20, 30, 45, 60], 20)],
      verify: {
        kind: "state-diff",
        settleMs: 750,
        assert: `${ran("camera/drunk")} && ${effectActive("camera/drunk")}`,
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The camera sways and CJ drives like he's had one too many.",
        streamerSensitive: false,
      },
    }),
    vehicleEffect(
      "camera/high_pov",
      "High Camera",
      `Moves the camera high above and behind the vehicle for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The camera jumps high above CJ's vehicle for a bird's-eye view.",
        streamerSensitive: false,
      },
      "Camera",
    ),
    vehicleEffect(
      "camera/low_pov",
      "Low Camera",
      `Drops the camera to bumper height behind the vehicle for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The camera drops to road level right behind CJ's bumper.",
        streamerSensitive: false,
      },
      "Camera",
    ),
    vehicleEffect(
      "camera/spin",
      "Camera Spin",
      `The camera circles around the vehicle for a while. ${NEEDS_VEHICLE}`,
      durationField([5, 10, 15, 20, 30], 15),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The camera starts orbiting round and round CJ's vehicle.",
        streamerSensitive: false,
      },
      "Camera",
    ),

    // --- Spawns ---------------------------------------------------------------------------------
    command({
      code: "spawn/police_helicopter",
      name: "Police Helicopter",
      description: "A police helicopter swoops in behind CJ and hunts him for a while.",
      category: "Spawns",
      fields: [durationField([10, 20, 30, 45, 60], 20)],
      verify: {
        kind: "state-diff",
        settleMs: 4000,
        assert: `${ran("spawn/police_helicopter")} && ${spawnedSome}`,
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A police helicopter swoops over the ridge and starts hunting CJ.",
        streamerSensitive: false,
      },
    }),
    command({
      code: "spawn/hunter_strike",
      name: "Hunter Strike",
      description: "A Hunter gunship hunts CJ with its guns and rockets for a while.",
      category: "Spawns",
      // The Hunter fires real guns and rockets: lethal, streamer opt-in.
      enabled: false,
      fields: [durationField([10, 20, 30, 45, 60], 20)],
      verify: {
        kind: "state-diff",
        settleMs: 4000,
        assert: `${ran("spawn/hunter_strike")} && ${spawnedSome}`,
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A Hunter attack helicopter rises over the mountain and opens fire on CJ.",
        streamerSensitive: true,
      },
    }),
  ],
};

export default manifest;
