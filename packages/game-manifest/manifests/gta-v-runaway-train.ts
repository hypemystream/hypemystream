import type { Field, GameManifest, HandlerSource } from "../src/schema";

// Every dispatchable code lives as a string literal in the kCommands table
// of the dispatcher; one handlerSource per namespace lets verify T2 diff
// manifest codes against that table.
const DISPATCHER = "games/gta/Runaway-Train/gamemodes/Commands/CommandDispatcher.cpp";
const dispatcherSource = (prefix: string): HandlerSource => ({
  path: DISPATCHER,
  prefix: `${prefix}/`,
  pattern: `\\{"${prefix}/([a-z0-9_]+)"`,
});

const winAmountField: Field = {
  name: "amount",
  label: "Wins",
  type: "number",
  defaultValue: "1",
  exampleValue: "3",
};

const healthField: Field = {
  name: "amount",
  label: "Health",
  type: "number",
  defaultValue: "1000",
  exampleValue: "500",
};

// train/drop_vehicle keeps the legacy named-vehicle select the mod's HTTP
// layer maps (taxi/bus/box_truck -> preset args 1/2/3); anything else falls
// back to a random class draw.
const dropVehicleField: Field = {
  name: "vehicle",
  label: "Vehicle",
  type: "select",
  defaultValue: "random",
  options: [
    { label: "Random", value: "random" },
    { label: "Taxi", value: "taxi" },
    { label: "Bus", value: "bus" },
    { label: "Box Truck", value: "box_truck" },
  ],
};

type Intent = "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
type Intensity = "low" | "medium" | "high";
type Spec = {
  code: string;
  name: string;
  description: string;
  category: string;
  fields?: Field[];
  intent?: Intent;
  intensity?: Intensity;
  sensitive?: boolean;
};

// The viewer drives the train around the loop; gifts drop vehicles on the
// rails ahead (one event per vehicle class) to crash the consist's health
// ledger to zero, or tune the counter/health directly.
const specs: Spec[] = [
  {
    code: "race/start",
    name: "Start Run",
    description:
      "Start a Runaway Train run: a freight consist spawns on the selected line with the player in the cab, finish-line flags, and the lap HUD.",
    category: "Round",
    intent: "challenge",
    intensity: "medium",
    sensitive: true,
  },
  {
    code: "race/end",
    name: "End Run",
    description: "End the current run immediately without awarding a win.",
    category: "Round",
    intent: "challenge",
    intensity: "medium",
    sensitive: true,
  },
  {
    code: "race/add_win",
    name: "Add Win",
    description: "Add the selected number of wins to the persistent counter while a run is active.",
    category: "Round",
    fields: [winAmountField],
    intent: "social",
    intensity: "low",
  },
  {
    code: "race/remove_win",
    name: "Remove Win",
    description: "Remove the selected number of wins from the persistent counter while a run is active.",
    category: "Round",
    fields: [winAmountField],
    intent: "hinder",
    intensity: "low",
  },
  {
    code: "train/set_health",
    name: "Set Train Health",
    description: "Set the train's health to the selected value; 0 destroys the consist and respawns it at the start.",
    category: "Train",
    fields: [healthField],
    intent: "challenge",
    intensity: "low",
  },
  {
    code: "train/drop_vehicle",
    name: "Drop Vehicle (Random)",
    description: "Drop a random vehicle on the rails about 40 meters ahead of the train.",
    category: "Train",
    fields: [dropVehicleField],
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "train/drop_small",
    name: "Drop Small Vehicle",
    description: "Drop a small car on the rails ahead of the train.",
    category: "Train",
    intent: "chaos",
    intensity: "low",
  },
  {
    code: "train/drop_medium",
    name: "Drop Medium Vehicle",
    description: "Drop a medium van or truck on the rails ahead of the train.",
    category: "Train",
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "train/drop_large",
    name: "Drop Large Vehicle",
    description: "Drop a large truck or bus on the rails ahead of the train.",
    category: "Train",
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "train/drop_boat",
    name: "Drop Boat",
    description: "Drop a boat on the rails ahead of the train.",
    category: "Train",
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "train/drop_plane",
    name: "Drop Plane",
    description: "Drop an airplane on the rails ahead of the train.",
    category: "Train",
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "train/drop_heli",
    name: "Drop Helicopter",
    description: "Drop a helicopter on the rails ahead of the train.",
    category: "Train",
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "train/drop_tank",
    name: "Drop Tank",
    description: "Drop an armored tank on the rails ahead of the train — heavy impact damage.",
    category: "Train",
    intent: "chaos",
    intensity: "high",
  },
  {
    code: "train/restart",
    name: "Restart Round",
    description: "Delete the current consist and respawn it at the start line with the player aboard.",
    category: "Round",
    intent: "challenge",
    intensity: "medium",
    sensitive: true,
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "gta-v-runaway-train",
  gameId: "game-gta-v-runaway-train",
  name: "GTA V: Runaway Train",
  engine: "gta",
  mod: {
    // false until the mod:ship lockfile flow is adopted (the lockfile-managed
    // declaration test requires a checked-in lock for autopublish games);
    // dashboard upload path applies until then.
    stagingAutopublish: false,
    port: 9881,
    pathPrefix: "",
    hmacRequired: true,
    handlerSources: [dispatcherSource("race"), dispatcherSource("train")],
    sourceDir: "games/gta/Runaway-Train",
    buildInputs: ["games/gta/shared"],
  },
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
    sharedRuntime: "scripthookv",
  },
  engineConfig: {
    engine: "gta",
    steamAppIds: { legacy: "271590", enhanced: "3240220" },
    port: 9881,
    modPlugin: "HypeMyStreamTrain.asi",
    antiCheat: {
      type: "launch-flag",
      flag: "-nobattleye",
      steamAppId: "271590",
      label: "BattlEye",
    },
    // Same Epic SKU declaration as gta-v-mt-chiliad — one physical GTA V Legacy install serves
    // every GTA V manifest, so the Epic statement must match across all of them.
    stores: {
      epic: { antiCheat: null, launch: "epic-launcher-uri" },
    },
    ipcDirs: [],
  },
  commands: specs.map((spec) => ({
    code: spec.code,
    name: spec.name,
    description: spec.description,
    category: spec.category,
    fields: spec.fields ?? [],
    enabled: true,
    verify: {
      kind: "state-diff" as const,
      settleMs: 750,
      assert: `after.commandsExecuted > before.commandsExecuted && after.lastCommand === "${spec.code}"`,
    },
    design: {
      intent: spec.intent ?? "chaos",
      intensity: spec.intensity ?? "medium",
      viewerFacing: spec.description,
      streamerSensitive: spec.sensitive ?? false,
    },
  })),
};

export default manifest;
