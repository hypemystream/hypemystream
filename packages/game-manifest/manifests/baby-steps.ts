import type { Command, Field, GameManifest, HandlerSource } from "../src/schema";

const MOD_PATH = "games/unity/Baby Steps/src/EmbeddedServer.Mod/EffectModule.cs";

const timedHandlerSource = (prefix: string): HandlerSource => ({
  path: MOD_PATH,
  prefix: `${prefix}/`,
  pattern: `AddTimed\\("${prefix}\\/([a-z_]+)"`,
});

const durationField: Field = { name: "duration", type: "number", defaultValue: "10", exampleValue: "15" };
const knockDownDurationField: Field = { name: "duration", type: "number", defaultValue: "4", exampleValue: "6" };
const footDurationField: Field = { name: "duration", type: "number", defaultValue: "3", exampleValue: "5" };
const launchDurationField: Field = { name: "duration", type: "number", defaultValue: "1.25", exampleValue: "2" };
const footDistanceField: Field = { name: "distance", type: "number", defaultValue: "0.7", exampleValue: "1" };
const fogDensityField: Field = { name: "density", type: "number", defaultValue: "0.08", exampleValue: "0.15" };
const shoveStrengthField: Field = {
  name: "strength",
  type: "select",
  defaultValue: "5",
  exampleValue: "8",
  options: [
    { label: "Nudge", value: "2" },
    { label: "Push", value: "5" },
    { label: "Shove", value: "8" },
    { label: "Hard Shove", value: "12" },
  ],
};
const launchStrengthField: Field = {
  name: "strength",
  type: "select",
  defaultValue: "12",
  exampleValue: "40",
  options: [
    { label: "Small", value: "12" },
    { label: "Medium", value: "24" },
    { label: "Big", value: "40" },
    { label: "Huge", value: "60" },
  ],
};

function makeCommand(
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  intensity: NonNullable<Command["design"]>["intensity"] = "medium",
): Command {
  return {
    code,
    name,
    description,
    category,
    fields,
    enabled: true,
    verify: { kind: "handler-ok" },
    design: {
      intent: "challenge",
      intensity,
      viewerFacing: description,
      streamerSensitive: intensity === "high",
    },
  };
}

const timedFields = [durationField];
const footFields = [footDurationField, footDistanceField];
const fogFields = [durationField, fogDensityField];
const shoveFields = [shoveStrengthField];
const launchFields = [launchDurationField, launchStrengthField];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "baby-steps",
  gameId: "game-baby-steps",
  name: "Baby Steps",
  engine: "unity",
  steamAppId: "1281040",
  mod: {
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      timedHandlerSource("camera"),
      timedHandlerSource("world"),
      timedHandlerSource("controls"),
      timedHandlerSource("gravity"),
      timedHandlerSource("player"),
      timedHandlerSource("foot"),
      {
        path: MOD_PATH,
        prefix: "player/",
        pattern: 'case\\s+"(shove_(?:forward|back|left|right))"\\s*:',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:1281040",
    ipcChannels: ["baby-steps:status"],
  },
  commands: [
    makeCommand("camera/wobbly_camera", "Wobbly Camera", "Wobble the camera for a short time.", "Camera", timedFields),
    makeCommand("camera/zoom_out", "Zoom Out", "Zoom the camera out for a short time.", "Camera", timedFields),
    makeCommand("camera/zoom_in", "Zoom In", "Zoom the camera in for a short time.", "Camera", timedFields),
    makeCommand(
      "camera/upside_down",
      "Upside Down",
      "Flip the game upside down for a short time.",
      "Camera",
      timedFields,
    ),

    makeCommand("world/fog", "Fog", "Add fog for a short time.", "World", fogFields, "low"),

    makeCommand(
      "controls/inverted",
      "Inverted Controls",
      "Reverse controls for a short time.",
      "Controls",
      timedFields,
    ),

    makeCommand("gravity/low", "Low Gravity", "Make the player floaty for a short time.", "Gravity", timedFields),
    makeCommand("gravity/high", "High Gravity", "Make the player heavy for a short time.", "Gravity", timedFields),
    makeCommand("gravity/zero", "Zero Gravity", "Remove gravity for a short time.", "Gravity", timedFields, "high"),

    makeCommand(
      "player/knock_down",
      "Knock Down",
      "Drop the player for a short time.",
      "Player",
      [knockDownDurationField],
      "high",
    ),
    makeCommand("player/shove_forward", "Shove Forward", "Shove the player forward.", "Player", shoveFields),
    makeCommand("player/shove_back", "Shove Back", "Shove the player back.", "Player", shoveFields),
    makeCommand("player/shove_left", "Shove Left", "Shove the player left.", "Player", shoveFields),
    makeCommand("player/shove_right", "Shove Right", "Shove the player right.", "Player", shoveFields),
    makeCommand("player/launch", "Launch", "Launch the player upward.", "Player", launchFields, "high"),

    makeCommand("foot/forward", "Foot Forward", "Move the active foot forward.", "Foot", footFields),
    makeCommand("foot/back", "Foot Back", "Move the active foot back.", "Foot", footFields),
    makeCommand("foot/left", "Foot Left", "Move the active foot left.", "Foot", footFields),
    makeCommand("foot/right", "Foot Right", "Move the active foot right.", "Foot", footFields),
    makeCommand("foot/up", "Foot Up", "Lift the active foot.", "Foot", footFields),
  ],
};

export default manifest;
