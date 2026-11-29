import type { Field, GameManifest, HandlerSource } from "../src/schema";
import { gtaVVehicleOptions } from "./shared/gta-v-vehicle-models";

const HANDLER = "games/gta/Mt-Chiliad-V2/src/EventEngine.cpp";
const source = (prefix: string): HandlerSource => ({
  path: HANDLER,
  prefix: `${prefix}/`,
  pattern: `"${prefix}/([a-z0-9_]+)"`,
});

const durationField: Field = {
  name: "duration_ms",
  label: "Duration",
  type: "select",
  defaultValue: "10000",
  options: [
    { label: "5 Seconds", value: "5000" },
    { label: "10 Seconds", value: "10000" },
    { label: "15 Seconds", value: "15000" },
    { label: "20 Seconds", value: "20000" },
    { label: "30 Seconds", value: "30000" },
    { label: "45 Seconds", value: "45000" },
    { label: "60 Seconds", value: "60000" },
    { label: "90 Seconds", value: "90000" },
    { label: "120 Seconds", value: "120000" },
  ],
};

const lifetimeField: Field = {
  ...durationField,
  defaultValue: "20000",
};

const duration15Field: Field = {
  ...durationField,
  defaultValue: "15000",
};

const optionalDurationField: Field = {
  ...durationField,
  defaultValue: "0",
  options: [{ label: "No Timer", value: "0" }, ...durationField.options!],
};

const nameField: Field = {
  name: "name",
  label: "Display Name",
  type: "both",
  defaultValue: "{nickname}",
  exampleValue: "{nickname}",
};

const winAmountField: Field = {
  name: "amount",
  label: "Wins",
  type: "number",
  defaultValue: "1",
  exampleValue: "3",
};

// Climb-timer viewer events: the streamer types the amount in seconds
// (1 second to 999999 seconds). It shifts only the current round's timer;
// a reset (or a new round) restores the streamer's configured duration.
const timeSecondsField: Field = {
  name: "amount",
  label: "Seconds",
  type: "number",
  defaultValue: "30",
  exampleValue: "60",
  minimum: 1,
  maximum: 999999,
  step: 1,
  ui: { control: "input", suffix: "sec" },
};

// Jail sentence per gift, in seconds. Repeat Jails add to the time left
// with no cap, so this only bounds a single gift.
const jailSecondsField: Field = {
  name: "amount",
  label: "Jail Time",
  type: "number",
  defaultValue: "30",
  exampleValue: "45",
  minimum: 5,
  maximum: 3600,
  step: 5,
  ui: { control: "input", suffix: "sec" },
};

const vehicleModelField: Field = {
  name: "option",
  label: "Vehicle",
  type: "select",
  defaultValue: "adder",
  options: gtaVVehicleOptions,
};

const movementSpeedField: Field = {
  name: "level",
  label: "Movement Speed",
  type: "select",
  defaultValue: "10",
  options: [
    { label: "0.5x", value: "5" },
    { label: "1x", value: "10" },
    { label: "1.5x", value: "15" },
    { label: "2x", value: "20" },
    { label: "3x", value: "30" },
    { label: "4x", value: "40" },
    { label: "5x", value: "50" },
    { label: "7.5x", value: "75" },
    { label: "10x", value: "100" },
  ],
};

const airStrikeLevelField: Field = {
  name: "level",
  label: "Strike Level",
  type: "select",
  defaultValue: "2",
  options: [
    { label: "Light", value: "1" },
    { label: "Heavy", value: "2" },
    { label: "Devastating", value: "3" },
    { label: "Apocalypse", value: "4" },
  ],
};

const spinSpeedField: Field = {
  name: "level",
  label: "Spin Speed",
  type: "select",
  defaultValue: "2",
  options: [
    { label: "Slow", value: "1" },
    { label: "Medium", value: "2" },
    { label: "Fast", value: "3" },
    { label: "Ultra", value: "4" },
  ],
};

const strengthField: Field = {
  name: "level",
  label: "Strength",
  type: "select",
  defaultValue: "2",
  options: [
    { label: "Light", value: "1" },
    { label: "Medium", value: "2" },
    { label: "High", value: "3" },
    { label: "Ultra", value: "4" },
  ],
};

const earthquakeStrengthField: Field = {
  ...strengthField,
  defaultValue: "1",
  options: [
    { label: "Small", value: "1" },
    { label: "Medium", value: "2" },
    { label: "Large", value: "3" },
    { label: "Extreme", value: "4" },
  ],
};

const meteorSizeField: Field = {
  name: "level",
  label: "Meteor Size",
  type: "select",
  defaultValue: "0",
  options: [
    { label: "Random Mix", value: "0" },
    { label: "Small", value: "1" },
    { label: "Medium", value: "2" },
    { label: "Large", value: "3" },
    { label: "Giant Jumbo", value: "4" },
  ],
};

const trafficAmountField: Field = {
  ...strengthField,
  label: "Amount",
  defaultValue: "1",
};

const rocketStrengthField: Field = {
  ...strengthField,
  label: "Rocket Force",
  defaultValue: "4",
  options: [
    { label: "Low", value: "1" },
    { label: "Medium", value: "2" },
    { label: "High", value: "3" },
    { label: "Extreme", value: "4" },
  ],
};

const slowMotionField: Field = {
  ...strengthField,
  label: "Slowdown",
  defaultValue: "2",
  options: [
    { label: "Mild", value: "1" },
    { label: "Strong", value: "2" },
    { label: "Very Slow", value: "3" },
    { label: "Near Freeze", value: "4" },
  ],
};

const fastSpeedField: Field = {
  name: "level",
  label: "Speed Boost",
  type: "select",
  defaultValue: "2",
  options: [
    { label: "2x", value: "2" },
    { label: "3x", value: "3" },
    { label: "4x", value: "4" },
  ],
};

const countField: Field = {
  name: "amount",
  label: "Count",
  type: "select",
  defaultValue: "3",
  options: [
    { label: "1", value: "1" },
    { label: "3", value: "3" },
    { label: "5", value: "5" },
    { label: "8", value: "8" },
  ],
};

const crowdCountField: Field = {
  ...countField,
  defaultValue: "10",
  options: [
    { label: "8", value: "8" },
    { label: "10", value: "10" },
    { label: "12", value: "12" },
    { label: "16", value: "16" },
    { label: "20", value: "20" },
  ],
};

const animalCrossingCountField: Field = {
  ...countField,
  defaultValue: "24",
  options: [
    { label: "16", value: "16" },
    { label: "20", value: "20" },
    { label: "24", value: "24" },
    { label: "28", value: "28" },
    { label: "32", value: "32" },
  ],
};

const barricadeCountField: Field = {
  ...countField,
  defaultValue: "12",
  options: [
    { label: "10", value: "10" },
    { label: "12", value: "12" },
    { label: "16", value: "16" },
    { label: "18", value: "18" },
  ],
};

const coneCountField: Field = {
  ...countField,
  defaultValue: "16",
  options: [
    { label: "16", value: "16" },
    { label: "20", value: "20" },
    { label: "24", value: "24" },
  ],
};

const spawnDistanceField: Field = {
  name: "spawn_distance",
  label: "Spawn Distance",
  type: "select",
  defaultValue: "normal",
  options: [
    { label: "Close", value: "close" },
    { label: "Normal", value: "normal" },
    { label: "Far", value: "far" },
  ],
};

type Intent = "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
type Intensity = "low" | "medium" | "high";
type Spec = {
  code: string;
  name: string;
  description: string;
  category: string;
  timed?: boolean;
  counted?: boolean;
  fields?: Field[];
  intent?: Intent;
  intensity?: Intensity;
  sensitive?: boolean;
};

const specs: Spec[] = [
  {
    code: "race/add_win",
    name: "Add Win",
    description: "Add the selected number of wins to the persistent counter while a round is running.",
    category: "Round",
    fields: [winAmountField],
    intent: "social",
    intensity: "low",
  },
  {
    code: "race/remove_win",
    name: "Remove Win",
    description: "Remove the selected number of wins from the persistent counter while a round is running.",
    category: "Round",
    fields: [winAmountField],
    intent: "hinder",
    intensity: "low",
  },
  {
    code: "race/restart",
    name: "Restart Round",
    description:
      "Start or restart the Mt Chiliad round from the selected start with its GPS route, flag, and HUD active.",
    category: "Round",
    intent: "challenge",
    sensitive: true,
  },
  {
    code: "race/finish",
    name: "Finish",
    description: "Teleport the streamer to the summit finish and immediately start the original finish countdown.",
    category: "Round",
    intent: "help",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "race/add_time",
    name: "Add Time",
    description:
      "Add the selected number of seconds to the climb timer while a round is running (only when the streamer has the round timer enabled).",
    category: "Round",
    fields: [timeSecondsField],
    intent: "help",
    intensity: "low",
  },
  {
    code: "race/remove_time",
    name: "Remove Time",
    description:
      "Remove the selected number of seconds from the climb timer; hitting zero costs a win and sends the streamer back to the start.",
    category: "Round",
    fields: [timeSecondsField],
    intent: "hinder",
    intensity: "medium",
  },
  {
    code: "player/random_teleport",
    name: "Random Teleport",
    description: "Teleport the streamer to a safe random road in their current area with five seconds of protection.",
    category: "Player",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "player/wide_random_teleport",
    name: "Wide Random Teleport",
    description: "Teleport the streamer to a safe random road anywhere across GTA V with five seconds of protection.",
    category: "Player",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/replace_random",
    name: "Replace Vehicle (Random)",
    description:
      "Choose from GTA's full vehicle catalog while heavily favouring land vehicles, preserve velocity, and create one if the streamer is on foot.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/replace_bad",
    name: "Replace Vehicle (Bad)",
    description:
      "Choose from the full low-performance, bike, service, utility, and industrial pool while preserving momentum.",
    category: "Vehicle Swap",
    intent: "hinder",
  },
  {
    code: "vehicle/replace_good",
    name: "Replace Vehicle (Good)",
    description:
      "Choose from every super, sports, sports-classic, open-wheel, and off-road vehicle while preserving momentum.",
    category: "Vehicle Swap",
    intent: "help",
  },
  {
    code: "vehicle/replace_boat",
    name: "Replace Vehicle (Boat)",
    description: "Choose from every boat and submarine model while preserving momentum.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/replace_air",
    name: "Replace Vehicle (Aircraft)",
    description: "Choose from every plane, helicopter, jet, and blimp model while preserving momentum.",
    category: "Vehicle Swap",
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/replace_plane",
    name: "Replace Vehicle (Plane)",
    description: "Choose from every usable plane and jet model while preserving momentum.",
    category: "Vehicle Swap",
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/replace_blimp",
    name: "Replace Vehicle (Blimp)",
    description: "Replace the current vehicle with a random GTA blimp while preserving position and momentum.",
    category: "Vehicle Swap",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/replace_selected",
    name: "Replace Vehicle (Select)",
    description: "Replace the current vehicle with the exact model selected from GTA V's complete 881-model catalog.",
    category: "Vehicle Swap",
    fields: [vehicleModelField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/bmx_time",
    name: "BMX TIME",
    description: "Replace the current vehicle with a BMX.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/scooter_time",
    name: "Scooter Time",
    description: "Replace the current vehicle with a scooter.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/tractor_time",
    name: "TRACTOR!",
    description: "Replace the current vehicle with a tractor.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/bus_life",
    name: "BUS LIFE",
    description: "Replace the current vehicle with a bus.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/trucker_bob",
    name: "TRUCKER BOB",
    description: "Replace the current vehicle with a semi truck.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/tiny_car",
    name: "TINY CAR",
    description: "Replace the current vehicle with a tiny compact car.",
    category: "Vehicle Swap",
    intent: "chaos",
  },
  {
    code: "vehicle/limo_time",
    name: "LIMO TIME",
    description: "Replace the current vehicle with a limousine.",
    category: "Vehicle Swap",
    intent: "chaos",
  },

  {
    code: "physics/magnet",
    name: "Magnet Mode",
    description: "Pull nearby vehicles and props toward the streamer.",
    category: "Physics",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/tornado",
    name: "Tornado",
    description: "Make nearby vehicles and props orbit the streamer.",
    category: "Physics",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/black_hole",
    name: "Black Hole",
    description:
      "Create a growing visible black hole that pulls in the streamer and nearby world entities; entering its core is fatal.",
    category: "Physics",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/earthquake",
    name: "Earthquake",
    description: "Violently shake the streamer, nearby physics, and the camera.",
    category: "Physics",
    timed: true,
    fields: [earthquakeStrengthField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/wind_gust",
    name: "Wind Gust",
    description: "Apply a controlled sideways gust with visible wind and dust around the streamer.",
    category: "Physics",
    timed: true,
  },
  {
    code: "physics/launch",
    name: "Launch Player UP",
    description: "Throw the streamer or their current vehicle high into the air.",
    category: "Physics",
    fields: [strengthField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/rocket_boost",
    name: "Rocket Boost",
    description:
      "Blast the streamer, or their vehicle, straight up into the sky on a rocket flame with fireworks; on foot they get a parachute for the way down.",
    category: "Physics",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/yeet",
    name: "Yeet",
    description: "Launch the streamer upward and far toward the direction they are looking.",
    category: "Physics",
    fields: [strengthField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/kickflip",
    name: "Kickflip",
    description:
      "Launch the current vehicle upward from an off-centre point so GTA physics rolls it; on foot, ragdoll and flip the streamer.",
    category: "Physics",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "physics/hard_left",
    name: "Hard Left",
    description: "Hit the streamer with a sudden leftward impulse.",
    category: "Physics",
    fields: [{ ...strengthField, label: "Force", defaultValue: "3" }],
  },
  {
    code: "physics/hard_right",
    name: "Hard Right",
    description: "Hit the streamer with a sudden rightward impulse.",
    category: "Physics",
    fields: [{ ...strengthField, label: "Force", defaultValue: "3" }],
  },

  {
    code: "world/meteor_shower",
    name: "Meteor Shower",
    description:
      "Rain varied dynamic meteors, including giant boulders, mainly ahead of the moving streamer; each despawns after 60 seconds.",
    category: "World Chaos",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/road_hazard",
    name: "Traffic Barrage",
    description: "Continuously spawn the selected amount of temporary random vehicles across the route ahead.",
    category: "Traffic",
    timed: true,
    fields: [trafficAmountField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/human_bowling",
    name: "Human Bowling",
    description: "Drop a giant rolling bowling ball into the route ahead.",
    category: "World Chaos",
  },
  {
    code: "world/ufo_abduction",
    name: "UFO Abduction",
    description:
      "Summon a magical named UFO fleet and floating aliens; the beam captures the streamer through vehicle changes, lifts them into the craft, kills them, then cleans up.",
    category: "World Chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/roadworks",
    name: "Roadworks",
    description: "Build a temporary work-barrier line across the route ahead.",
    category: "Road Hazards",
    counted: true,
    fields: [barricadeCountField, spawnDistanceField],
  },
  {
    code: "world/ramps",
    name: "Ramp Roadblock",
    description: "Build ramps across the route ahead; every ramp despawns after 10 seconds.",
    category: "Road Hazards",
    counted: true,
    fields: [spawnDistanceField],
  },
  {
    code: "world/cone_barrier",
    name: "Cone Barrier",
    description: "Build a temporary cone line across the route ahead.",
    category: "Road Hazards",
    counted: true,
    fields: [coneCountField, spawnDistanceField],
  },
  {
    code: "world/barriers",
    name: "Barrier Roadblock",
    description: "Build temporary barriers across the route ahead.",
    category: "Road Hazards",
    counted: true,
    fields: [barricadeCountField, spawnDistanceField],
  },
  {
    code: "world/the_wall",
    name: "Mega Barricade",
    description: "Build a dense, gapless temporary barricade across the route ahead.",
    category: "Road Hazards",
    timed: true,
    counted: true,
    fields: [barricadeCountField, spawnDistanceField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/barrier_block",
    name: "Barrier Block",
    description:
      "Trap the streamer inside a ring of barriers around their car, or around them on foot; the barriers disappear when the duration ends.",
    category: "Road Hazards",
    timed: true,
    intensity: "medium",
    sensitive: true,
  },
  {
    code: "world/sniper_roulette",
    name: "Sniper Roulette",
    description: "Create repeated impacts near the streamer's predicted path, forcing movement.",
    category: "World Chaos",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/sky_drop",
    name: "Sky Drop",
    description: "Teleport the streamer hundreds of metres upward and let them recover.",
    category: "World Chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/airlift",
    name: "Airlift",
    description: "Lift and carry the current vehicle unpredictably before releasing it.",
    category: "World Chaos",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/drop_truck",
    name: "Truck Delivery",
    description:
      "Drop named giant trucks ahead; choose how long they remain before despawning (15 seconds by default).",
    category: "Sky Drops",
    counted: true,
    fields: [duration15Field],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/drop_boat",
    name: "Boat Delivery",
    description: "Drop named boats ahead; choose how long they remain before despawning (15 seconds by default).",
    category: "Sky Drops",
    counted: true,
    fields: [duration15Field],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/drop_whale",
    name: "Whale Delivery",
    description: "Drop named whales ahead; choose how long they remain before despawning (15 seconds by default).",
    category: "Sky Drops",
    counted: true,
    fields: [duration15Field],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/drop_meteors",
    name: "Drop Meteors",
    description:
      "Drop named physical meteor props ahead in selectable sizes from small to giant jumbo; every meteor despawns after 60 seconds.",
    category: "Sky Drops",
    counted: true,
    fields: [meteorSizeField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/explosion_small",
    name: "Small Explosion",
    description: "Create a small explosion safely ahead of the streamer.",
    category: "Explosions",
  },
  {
    code: "world/explosion_large",
    name: "Large Explosion",
    description: "Create a large explosion safely ahead of the streamer.",
    category: "Explosions",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/lightning_strike",
    name: "Lightning Strike",
    description: "Strike near the vehicle, briefly switch to thunder, then restore clear midday weather.",
    category: "Explosions",
  },
  {
    code: "world/raining_cars",
    name: "Raining Cars",
    description:
      "Rain named vehicles around and ahead of the moving streamer; the selected duration controls the shower and each car's cleanup (15 seconds by default).",
    category: "Sky Drops",
    fields: [duration15Field],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/alien_invasion",
    name: "Alien Invasion",
    description:
      "A pursuing UFO deploys named aliens, lifts nearby traffic with a tractor beam, and fires strikes around the route.",
    category: "World Chaos",
    timed: true,
    counted: true,
    fields: [{ ...countField, defaultValue: "5" }],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/insane_rain",
    name: "INSANE RAIN",
    description:
      "Unleash maximum thunder rain, violent wind, water eruptions, lightning, camera shake, and near-zero road grip.",
    category: "World Chaos",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/air_strike",
    name: "Air Strike",
    description:
      "Send named fighter jets over the streamer while repeated speed-aware strike patterns hit around and ahead of them.",
    category: "Explosions",
    timed: true,
    fields: [airStrikeLevelField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/boost_ramp",
    name: "Boost Ramp",
    description:
      "Spawn a named three-lane ramp ahead of the moving streamer and launch them forward and upward; despawns after 10 seconds.",
    category: "Road Hazards",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "world/vending_machine",
    name: "Vending Machine",
    description:
      "Spawn a functional Sprunk vending machine five metres ahead; it can be used once and completely despawns after 10 seconds.",
    category: "Spawns",
    intent: "help",
    intensity: "low",
  },
  {
    code: "world/acid_drip",
    name: "Acid Trip",
    description:
      "Trigger an intense psychedelic trip with shifting colours, motion blur, camera warping, and surreal particles.",
    category: "World Chaos",
    timed: true,
    intensity: "high",
    sensitive: true,
  },

  {
    code: "vehicle/low_traction",
    name: "Low Traction",
    description: "Dramatically reduce grip temporarily.",
    category: "Vehicle Effects",
    timed: true,
  },
  {
    code: "vehicle/bouncy_cars",
    name: "Bouncy Cars",
    description: "Make the current vehicle repeatedly bounce.",
    category: "Vehicle Effects",
    timed: true,
  },
  {
    code: "vehicle/rocket_car",
    name: "Rocket Car",
    description: "Give the current vehicle selectable rocket-powered acceleration without throwing it sideways.",
    category: "Vehicle Effects",
    timed: true,
    fields: [rocketStrengthField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/square_wheels",
    name: "Square Wheels",
    description: "Simulate awful square-wheel suspension with constant impacts.",
    category: "Vehicle Effects",
    timed: true,
  },
  {
    code: "vehicle/balloon_car",
    name: "Balloon Car",
    description: "Attach visible balloons and progressively lift the streamer at the selected speed.",
    category: "Vehicle Effects",
    timed: true,
    fields: [{ ...strengthField, defaultValue: "3" }],
  },
  {
    code: "vehicle/mega_gravity",
    name: "MEGA GRAVITY",
    description: "Hammer the vehicle downward with greatly increased gravity.",
    category: "Vehicle Effects",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/disco_mode",
    name: "Disco Mode",
    description: "Rapidly change vehicle colours and turn its horn into a rolling disco effect.",
    category: "Vehicle Effects",
    timed: true,
    intent: "cosmetic",
  },
  {
    code: "vehicle/ghost_car",
    name: "Ghost Car",
    description: "Turn the streamer's current vehicle invisible until the selected timer expires.",
    category: "Vehicle Effects",
    timed: true,
    intent: "cosmetic",
  },
  {
    code: "vehicle/spin",
    name: "Spin Vehicle",
    description: "Give the current vehicle a real angular spin at the selected strength.",
    category: "Vehicle Effects",
    fields: [strengthField],
  },
  {
    code: "vehicle/turn_around",
    name: "U-Turn",
    description: "Rotate the vehicle 180 degrees while preserving travel speed.",
    category: "Vehicle Effects",
  },
  {
    code: "vehicle/flip",
    name: "Flip Vehicle",
    description: "Flip the current vehicle onto its roof without launching it upward.",
    category: "Vehicle Effects",
  },
  {
    code: "vehicle/kill_engine",
    name: "Kill Engine",
    description: "Disable the current vehicle's engine temporarily.",
    category: "Vehicle Effects",
    timed: true,
  },
  {
    code: "vehicle/pop_one_tyre",
    name: "Pop One Tyre",
    description: "Burst one random tyre on the current vehicle.",
    category: "Vehicle Damage",
  },
  {
    code: "vehicle/pop_all_tyres",
    name: "Pop ALL Tyres",
    description: "Burst every tyre on the current vehicle.",
    category: "Vehicle Damage",
  },
  {
    code: "vehicle/repair",
    name: "Repair Vehicle",
    description: "Fully repair the current vehicle and all tyres.",
    category: "Vehicle Help",
    intent: "help",
  },
  {
    code: "vehicle/repair_tyres",
    name: "Repair Tyres",
    description: "Restore every tyre on the current vehicle.",
    category: "Vehicle Help",
    intent: "help",
  },
  {
    code: "vehicle/nitrous",
    name: "Nitrous",
    description: "Give the current vehicle a controllable temporary engine and top-speed boost.",
    category: "Vehicle Help",
    timed: true,
    intent: "help",
  },
  {
    code: "vehicle/power_limit",
    name: "Engine Power",
    description: "Temporarily limit engine power to the selected percentage.",
    category: "Vehicle Effects",
    timed: true,
    fields: [
      {
        name: "amount",
        label: "Power",
        type: "select",
        defaultValue: "50",
        options: [
          { label: "25%", value: "25" },
          { label: "50%", value: "50" },
          { label: "75%", value: "75" },
        ],
      },
    ],
  },
  {
    code: "vehicle/engine_fire",
    name: "Engine Fire",
    description: "Damage and ignite the current vehicle's engine temporarily.",
    category: "Vehicle Damage",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/drift_mode",
    name: "Drift Mode",
    description: "Enable GTA's drift tyres and loose grip while leaving steering in the player's hands.",
    category: "Vehicle Effects",
    timed: true,
  },
  {
    code: "vehicle/doors_gone",
    name: "DOORS GONE",
    description: "Remove all doors from the current vehicle.",
    category: "Vehicle Damage",
  },
  {
    code: "vehicle/break_vehicle",
    name: "Wreck Vehicle",
    description: "Tear off every door, smash every window, destroy the engine and body, and burst every tyre.",
    category: "Vehicle Damage",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "vehicle/door_dance",
    name: "Door Dance",
    description: "Make every available door and the boot repeatedly open and close.",
    category: "Vehicle Effects",
    timed: true,
    intent: "cosmetic",
  },
  {
    code: "vehicle/car_dance",
    name: "CAR DANCE",
    description: "Make the vehicle bounce and rotate rhythmically.",
    category: "Vehicle Effects",
    timed: true,
    intent: "cosmetic",
  },
  {
    code: "vehicle/no_brakes",
    name: "No Brakes",
    description: "Disable braking controls temporarily.",
    category: "Vehicle Effects",
    timed: true,
    intensity: "high",
    sensitive: true,
  },

  {
    code: "camera/drunk",
    name: "Drunk Camera",
    description: "Apply GTA's drunk movement, motion blur, colour grading, tilt, and camera shake.",
    category: "Camera",
    timed: true,
  },
  {
    code: "camera/upside_down",
    name: "Upside-Down Camera",
    description: "Roll the gameplay camera upside down temporarily.",
    category: "Camera",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "camera/front_view",
    name: "Front-Facing Camera",
    description: "Force the gameplay camera to look back at the front of the streamer or vehicle.",
    category: "Camera",
    timed: true,
  },
  {
    code: "camera/first_person",
    name: "First Person",
    description: "Force first-person camera temporarily.",
    category: "Camera",
    timed: true,
  },
  {
    code: "camera/cinematic",
    name: "Cinematic Mode",
    description: "Force GTA's cinematic camera temporarily.",
    category: "Camera",
    timed: true,
    intent: "cosmetic",
  },

  {
    code: "traffic/ghost_car",
    name: "Phantom Pursuit",
    description: "Spawn fast invincible pursuers that relentlessly ram the streamer.",
    category: "Traffic",
    timed: true,
    counted: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/police_ambush",
    name: "Police Ambush",
    description:
      "Start a fast temporary GTA police pursuit with police vehicles spawning ahead already facing the streamer.",
    category: "Police",
    counted: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/rush_hour",
    name: "Rush Hour",
    description: "Massively thicken traffic and send fast vehicles past from behind without magnetically following.",
    category: "Traffic",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/pedestrians_drive_backwards",
    name: "Pedestrians Drive Backwards",
    description: "Force all nearby NPC traffic to drive in reverse for the selected time.",
    category: "Traffic",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/pedestrian_driveby",
    name: "Pedestrians Drive-By Player",
    description: "Send five named NPC vehicles after the streamer while armed passengers fire from the windows.",
    category: "Traffic",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/road_rage",
    name: "Road Rage",
    description: "Make nearby NPC drivers turn around, chase, and attack the streamer using native driving AI.",
    category: "Traffic",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/street_racers",
    name: "Street Racers",
    description: "Spawn timed performance cars farther behind the streamer to race past them.",
    category: "Traffic",
    counted: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/taxi_attack",
    name: "Taxi Attack",
    description: "Spawn taxis ahead that turn around and keep chasing the moving streamer.",
    category: "Traffic",
    counted: true,
  },
  {
    code: "traffic/bus_attack",
    name: "Bus Attack",
    description: "Send a bus charging from ahead toward the streamer.",
    category: "Traffic",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/truck_attack",
    name: "Truck Attack",
    description: "Send a semi truck charging from ahead toward the streamer.",
    category: "Traffic",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/wrong_way_convoy",
    name: "Wrong-Way Convoy",
    description: "Spawn a spread convoy ahead that targets the moving streamer and chases after a miss.",
    category: "Traffic",
    counted: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/police_roadblock",
    name: "Police Roadblock",
    description: "Build a temporary police blockade ahead.",
    category: "Police",
    counted: true,
    fields: [{ ...countField, defaultValue: "5" }, spawnDistanceField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/police_helicopter",
    name: "Police Helicopter",
    description: "Send a police helicopter after the streamer.",
    category: "Police",
  },
  {
    code: "traffic/exploding",
    name: "Exploding Traffic",
    description: "Detonate nearby NPC vehicles with protected low damage so a single blast cannot kill the streamer.",
    category: "Traffic",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/animal_crossing",
    name: "Animal Crossing",
    description: "Spawn a large crowd close ahead, with some animals already mid-crossing when the event begins.",
    category: "Traffic",
    counted: true,
    fields: [animalCrossingCountField, spawnDistanceField],
  },
  {
    code: "traffic/animal_stampede",
    name: "Animal Stampede",
    description: "Send a huge fast crowd across the route from close range, with animals already filling the road.",
    category: "Traffic",
    counted: true,
    fields: [{ ...animalCrossingCountField, defaultValue: "32" }, spawnDistanceField],
  },
  {
    code: "traffic/honk_hell",
    name: "HONK HELL",
    description: "Make every nearby vehicle continuously honk.",
    category: "Traffic",
    timed: true,
    intent: "cosmetic",
  },
  {
    code: "traffic/clown_convoy",
    name: "CLOWN CONVOY",
    description: "Send brightly coloured clown cars that target, turn around, and pursue the streamer.",
    category: "Traffic",
    counted: true,
    fields: [{ ...countField, defaultValue: "5" }],
  },
  {
    code: "traffic/everyone_follows",
    name: "EVERYONE FOLLOWS BOB",
    description: "Make nearby traffic converge on the streamer.",
    category: "Traffic",
    timed: true,
  },
  {
    code: "camera/high_pov",
    name: "High Camera Height",
    description: "Follow the moving streamer from a high overhead chase camera.",
    category: "Camera",
    timed: true,
  },
  {
    code: "camera/low_pov",
    name: "Low Camera Height",
    description: "Follow the moving streamer from an extremely low road-level chase camera.",
    category: "Camera",
    timed: true,
  },
  {
    code: "camera/spin",
    name: "Orbit Camera",
    description: "Continuously orbit the camera around the streamer at the selected speed.",
    category: "Camera",
    timed: true,
    fields: [spinSpeedField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "traffic/everyone_exits_vehicles",
    name: "Everyone Exits Their Vehicles",
    description: "Make the streamer and every loaded NPC immediately leave their current vehicles.",
    category: "Traffic",
    intensity: "high",
    sensitive: true,
  },

  {
    code: "player/heal",
    name: "Heal Player to Max",
    description: "Restore the streamer to their configured maximum health.",
    category: "Player Help",
    intent: "help",
  },
  {
    code: "player/wanted_level",
    name: "Wanted Star Level",
    description: "Set the streamer's wanted level.",
    category: "Police",
    fields: [
      {
        name: "level",
        label: "Wanted Level",
        type: "select",
        defaultValue: "3",
        options: [
          { label: "1 Star", value: "1" },
          { label: "2 Stars", value: "2" },
          { label: "3 Stars", value: "3" },
          { label: "4 Stars", value: "4" },
          { label: "5 Stars", value: "5" },
        ],
      },
    ],
  },
  {
    code: "player/jail",
    name: "Jail",
    description:
      "Lock the streamer in an LSPD cell in the sky, out of any car, for the set time. Other events wait until release; more Jail adds time.",
    category: "Police",
    fields: [jailSecondsField],
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "player/wanted_five",
    name: "Wanted 5 Stars",
    description: "Set the streamer to a five-star wanted level.",
    category: "Police",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "player/wanted_clear",
    name: "Remove Wanted Stars",
    description: "Clear the streamer's wanted level.",
    category: "Player Help",
    intent: "help",
  },
  {
    code: "player/eject",
    name: "Exit Car",
    description: "Force the streamer out of their current vehicle.",
    category: "Player",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "player/movement_speed",
    name: "Movement Speed",
    description: "Temporarily set the streamer's on-foot movement speed from 0.5x to 10x.",
    category: "Player",
    timed: true,
    fields: [movementSpeedField],
    intensity: "high",
    sensitive: true,
  },
  {
    code: "player/sky_dive",
    name: "Forced Sky Dive",
    description: "Move the streamer high above their current area, equip a parachute, and force a sky dive.",
    category: "Player",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "player/kill",
    name: "Kill Player",
    description: "Immediately kill the streamer character.",
    category: "Player",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "spawn/police",
    name: "Spawn Police",
    description: "Spawn a temporary native GTA police pursuit with officers and police vehicles ahead.",
    category: "Spawns",
    counted: true,
    fields: [{ ...crowdCountField, defaultValue: "8" }],
  },
  {
    code: "spawn/animals",
    name: "Spawn Animals",
    description: "Spawn a large moving group of animals ahead of the streamer.",
    category: "Spawns",
    counted: true,
    fields: [crowdCountField, spawnDistanceField],
  },
  {
    code: "spawn/npcs",
    name: "Spawn NPCs",
    description: "Spawn a large active group of hostile NPCs ahead of the moving streamer.",
    category: "Spawns",
    counted: true,
    fields: [crowdCountField],
  },
  {
    code: "spawn/killer_clowns",
    name: "Killer Clowns",
    description: "Spawn five named killer clowns with varied costumes and weapons to hunt the streamer.",
    category: "Spawns",
    timed: true,
    intensity: "high",
    sensitive: true,
  },
  {
    code: "spawn/space_ranger",
    name: "Space Ranger",
    description: "Spawn a named hostile Space Ranger with a ray pistol; it despawns after 30 seconds.",
    category: "Spawns",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "spawn/random_passengers",
    name: "Random Passengers",
    description: "Replace occupied passenger seats if necessary and fill the current vehicle with named passengers.",
    category: "Spawns",
    counted: true,
  },
  {
    code: "spawn/giant_passengers",
    name: "Giant Passengers",
    description:
      "Replace existing passengers with the largest available named character models, visibly clipping through the car.",
    category: "Spawns",
    counted: true,
  },
  {
    code: "spawn/giant_animal_passengers",
    name: "Giant Animal Passengers",
    description: "Replace existing passengers with oversized named animal models that burst through the vehicle body.",
    category: "Spawns",
    counted: true,
  },
  {
    code: "spawn/exploding_zombies",
    name: "Exploding Zombies",
    description:
      "Spawn a named zombie horde ahead that pursues the streamer and detonates when the player or their vehicle gets close.",
    category: "Spawns",
    counted: true,
    fields: [{ ...crowdCountField, defaultValue: "8" }],
    intensity: "high",
    sensitive: true,
  },

  {
    code: "world/weather",
    name: "Weather",
    description: "Switch to the selected weather immediately.",
    category: "World",
    fields: [
      {
        name: "weather",
        label: "Weather",
        type: "select",
        defaultValue: "rain",
        options: [
          { label: "Rain", value: "rain" },
          { label: "Thunder", value: "thunder" },
          { label: "Fog", value: "fog" },
          { label: "Clear", value: "clear" },
          { label: "Snow", value: "snow" },
        ],
      },
    ],
  },
  { code: "world/night_time", name: "Night Time", description: "Set the world clock to 2 AM.", category: "World" },
  { code: "world/day_time", name: "Day Time", description: "Set the world clock to midday.", category: "World" },
  {
    code: "world/slow_motion",
    name: "Slow Motion",
    description: "Slow the whole game temporarily at the selected intensity.",
    category: "World",
    timed: true,
    fields: [slowMotionField],
  },
  {
    code: "world/fast_speed",
    name: "Fast Speed",
    description: "Temporarily boost on-foot movement and multiply vehicle engine power at the selected level.",
    category: "World",
    timed: true,
    fields: [fastSpeedField],
  },
  {
    code: "traffic/ballas_attack",
    name: "Ballas Attack",
    description:
      "Spawn fast named Ballas cars ahead already facing the streamer; drivers chase while armed passengers shoot from the windows.",
    category: "Traffic",
    timed: true,
    counted: true,
    intensity: "high",
    sensitive: true,
  },
];

const NAMED_COMMANDS = new Set([
  ...specs.filter((spec) => spec.code.startsWith("vehicle/replace_")).map((spec) => spec.code),
  "vehicle/bmx_time",
  "vehicle/scooter_time",
  "vehicle/tractor_time",
  "vehicle/bus_life",
  "vehicle/trucker_bob",
  "vehicle/tiny_car",
  "vehicle/limo_time",
  "world/meteor_shower",
  "traffic/road_hazard",
  "world/human_bowling",
  "world/ufo_abduction",
  "vehicle/balloon_car",
  "world/roadworks",
  "world/ramps",
  "world/cone_barrier",
  "world/barriers",
  "world/the_wall",
  "world/barrier_block",
  "world/drop_truck",
  "world/drop_boat",
  "world/drop_whale",
  "world/drop_meteors",
  "world/raining_cars",
  "world/alien_invasion",
  "world/air_strike",
  "world/boost_ramp",
  "world/vending_machine",
  "traffic/ghost_car",
  "traffic/pedestrian_driveby",
  "traffic/police_ambush",
  "traffic/rush_hour",
  "traffic/street_racers",
  "traffic/taxi_attack",
  "traffic/bus_attack",
  "traffic/truck_attack",
  "traffic/wrong_way_convoy",
  "traffic/police_roadblock",
  "traffic/police_helicopter",
  "traffic/animal_crossing",
  "traffic/animal_stampede",
  "traffic/clown_convoy",
  "traffic/ballas_attack",
  "player/jail",
  ...specs.filter((spec) => spec.code.startsWith("spawn/")).map((spec) => spec.code),
]);

const LIFETIME_COMMANDS = new Set([
  "world/human_bowling",
  "world/roadworks",
  "world/cone_barrier",
  "world/barriers",
  "traffic/police_ambush",
  "traffic/street_racers",
  "traffic/taxi_attack",
  "traffic/bus_attack",
  "traffic/truck_attack",
  "traffic/wrong_way_convoy",
  "traffic/police_roadblock",
  "traffic/police_helicopter",
  "traffic/animal_crossing",
  "traffic/animal_stampede",
  "traffic/clown_convoy",
  ...specs
    .filter((spec) => spec.code.startsWith("spawn/") && spec.code !== "spawn/space_ranger")
    .map((spec) => spec.code),
]);

const OPTIONAL_DURATION_COMMANDS = new Set(["player/wanted_level", "player/wanted_five", "player/wanted_clear"]);
const DEFAULT_15_SECOND_COMMANDS = new Set(["traffic/ballas_attack", "traffic/police_ambush"]);

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "gta-v-mt-chiliad-v2",
  gameId: "game-gta-v-mt-chiliad-v2",
  name: "GTA V Legacy: Mt Chiliad V2",
  engine: "gta",
  mod: {
    stagingAutopublish: true,
    port: 9883,
    pathPrefix: "",
    hmacRequired: true,
    handlerSources: ["race", "vehicle", "physics", "world", "traffic", "camera", "player", "spawn"].map(source),
    sourceDir: "games/gta/Mt-Chiliad-V2",
    buildInputs: ["games/gta/Mt-Chiliad/include"],
  },
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
    sharedRuntime: "scripthookv",
  },
  engineConfig: {
    engine: "gta",
    steamAppIds: { legacy: "271590", enhanced: "3240220" },
    port: 9883,
    modPlugin: "HypeMyStreamChiliadV2.asi",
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
  commands: specs.map((spec) => {
    const fields = [...(spec.fields ?? [])];
    if (NAMED_COMMANDS.has(spec.code)) fields.unshift(nameField);
    if (spec.timed) fields.push(DEFAULT_15_SECOND_COMMANDS.has(spec.code) ? duration15Field : durationField);
    else if (LIFETIME_COMMANDS.has(spec.code)) {
      fields.push(DEFAULT_15_SECOND_COMMANDS.has(spec.code) ? duration15Field : lifetimeField);
    }
    if (OPTIONAL_DURATION_COMMANDS.has(spec.code)) fields.push(optionalDurationField);
    if (spec.counted && !fields.some((field) => field.name === "amount")) fields.push(countField);
    return {
      code: spec.code,
      name: spec.name,
      description: spec.description,
      category: spec.category,
      fields,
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
    };
  }),
};

export default manifest;
