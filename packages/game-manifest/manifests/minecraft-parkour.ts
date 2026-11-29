import type { Field } from "../src/schema";
import type { Command, GameManifest } from "../src/schema";

/**
 * Minecraft Parkour: a Minecraft remote game. HMS hosts the server and the streamer joins it from Minecraft with
 * their personal address, so there is no local server, plugin install or mod binary here: the plugin
 * (games/minecraft/parkour) ships with the server (deploy/minecraft). Command codes are `parkour/<command>`, and field
 * names are the params ParkourPlugin reads.
 */
const VERIFY = {
  kind: "none",
  reason: "remote game: verified on the staging server (games/minecraft/parkour)",
} as const;

function select(name: string, label: string, defaultValue: string, options: [string, string][]): Field {
  return {
    name,
    label,
    type: "select",
    defaultValue,
    options: options.map(([value, optionLabel]) => ({ label: optionLabel, value })),
    ui: { control: "select" },
  };
}

const LEVELS = select("levels", "Levels", "1", [
  ["1", "1"],
  ["5", "5"],
  ["10", "10"],
  ["50", "50"],
]);
const STRENGTH = select("strength", "Strength", "medium", [
  ["light", "Light"],
  ["medium", "Medium"],
  ["strong", "Strong"],
]);
const seconds = (defaultValue: string, values: string[]): Field =>
  select(
    "seconds",
    "Seconds",
    defaultValue,
    values.map((v) => [v, `${v} seconds`]),
  );
const SHORT = ["5", "10", "15", "30"];

function command(
  name: string,
  displayName: string,
  description: string,
  category: string,
  fields: Field[] = [],
): Command {
  return {
    code: `parkour/${name}`,
    name: displayName,
    description,
    category,
    fields,
    enabled: true,
    verify: VERIFY,
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "minecraft-parkour",
  gameId: "6f1d2c7e-3a94-4b58-9e21-7c40d8a5b163",
  name: "Minecraft Parkour",
  engine: "minecraft",
  mod: { port: 9876, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: { engine: "minecraft", hosting: "remote", serverVersion: "26.3" },
  commands: [
    // Levels
    command("forward", "Skip Levels", "Jump ahead to a later level", "Levels", [LEVELS]),
    command("back", "Send Back Levels", "Send the streamer back to an earlier level", "Levels", [LEVELS]),
    command("restart", "Restart Run", "Back to the start: level and timer reset", "Levels"),
    command("restart_level", "Restart Level", "Send the streamer back to the start of this level", "Levels"),
    command("reset_timer", "Reset Timer", "A big countdown: if it reaches 0, the run restarts", "Levels", [
      seconds("60", ["30", "60", "90", "120"]),
    ]),
    command("reset_save", "Reset Save", "Stop a running reset timer and save the streamer", "Levels"),
    // Movement
    command("jump", "Launch Up", "Launch the streamer into the air", "Movement", [STRENGTH]),
    command("nudge_left", "Push Left", "Push the streamer to their left", "Movement", [STRENGTH]),
    command("nudge_right", "Push Right", "Push the streamer to their right", "Movement", [STRENGTH]),
    command("punch", "Punch", "Knock the streamer in a random direction", "Movement", [STRENGTH]),
    // Effects
    command("web", "Spider Web", "Stick the streamer in a cobweb", "Effects", [seconds("5", SHORT)]),
    command("moon_jump", "Moon Jump", "Low gravity: floaty, high jumps", "Effects", [seconds("10", SHORT)]),
    command("heavy", "Heavy", "High gravity: short, heavy jumps", "Effects", [seconds("10", SHORT)]),
    command("slow_mo", "Slow Motion", "Slow the streamer down", "Effects", [seconds("10", SHORT)]),
    command("speed", "Speed Boost", "Speed the streamer up", "Effects", [seconds("10", SHORT)]),
    command("darkness", "Darkness", "Dim the streamer's view", "Effects", [seconds("5", SHORT)]),
    // Jail
    command("jail", "Jail", "Lock the streamer in a cage with a countdown", "Jail", [
      seconds("10", ["5", "10", "20", "30"]),
    ]),
    command("unjail", "Release from Jail", "Let the streamer out of jail early", "Jail"),
    // Celebration
    command("fireworks", "Fireworks", "A harmless fireworks show around the streamer", "Celebration", [
      select("count", "Count", "5", [
        ["3", "3"],
        ["5", "5"],
        ["10", "10"],
      ]),
    ]),
  ],
};

export default manifest;
