import type { Field } from "../src/schema";
import type { Command, GameManifest } from "../src/schema";

/**
 * Minecraft Dropper: a Minecraft remote game. HMS hosts the server and the streamer joins it from Minecraft with
 * their personal address, so there is no local server, plugin install or mod binary here: the plugin
 * (games/minecraft/dropper) ships with the server (deploy/minecraft). Command codes are `dropper/<command>`, and field
 * names are the params DropperPlugin reads.
 */
const VERIFY = {
  kind: "none",
  reason: "remote game: verified on the staging server (games/minecraft/dropper)",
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
  ["extreme", "Extreme"],
]);
const seconds = (defaultValue: string, values: string[]): Field =>
  select(
    "seconds",
    "Seconds",
    defaultValue,
    values.map((v) => [v, `${v} seconds`]),
  );
const EFFECT = ["5", "12", "20", "30"];

function command(
  name: string,
  displayName: string,
  description: string,
  category: string,
  fields: Field[] = [],
): Command {
  return {
    code: `dropper/${name}`,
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
  slug: "minecraft-dropper",
  gameId: "04f9acdd-6ba6-4773-80cd-b2e853333c16",
  name: "Minecraft Dropper",
  engine: "minecraft",
  mod: { port: 9876, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: { engine: "minecraft", hosting: "remote", serverVersion: "26.3" },
  commands: [
    // Levels
    command("next_level", "Next Level", "Send the streamer forward to a later level", "Levels", [LEVELS]),
    command("previous_level", "Previous Level", "Send the streamer back to an earlier level", "Levels", [LEVELS]),
    command("restart_level", "Restart Level", "Send the streamer back to the top of this level", "Levels"),
    command("restart_game", "Restart Game", "Send the streamer back to level 1", "Levels"),
    command(
      "reset_timer",
      "Reset Timer",
      "Freeze the streamer under a big countdown: if it reaches 0, they go back to level 1",
      "Levels",
      [seconds("60", ["30", "60", "90", "120"])],
    ),
    command("reset_save", "Reset Save", "Stop the countdown and let the streamer carry on", "Levels"),
    // Effects
    command("black_fog", "Black Fog", "Hide everything but what is close in black fog", "Effects", [
      seconds("12", EFFECT),
    ]),
    command("slow_down", "Slow Down", "The streamer falls slower", "Effects", [seconds("12", EFFECT)]),
    command("speed_up", "Speed Up", "The streamer falls faster", "Effects", [seconds("12", EFFECT)]),
    command("blur", "Blur Vision", "Blur the streamer's view", "Effects", [seconds("12", EFFECT)]),
    command("shield", "Shield", "The streamer falls through obstacles without failing", "Effects", [
      seconds("12", EFFECT),
    ]),
    // Movement
    command("push", "Push", "Shove the streamer sideways in a random direction", "Movement", [STRENGTH]),
  ],
};

export default manifest;
