import type { Command, Field, GameManifest } from "../src/schema";

// The Roblox place is edited in Studio (not in this repo). Its HMS command handlers live in
// ServerScriptService.GloveCommand (movement effects) and ServerScriptService.CinematicCommands
// (restart/finish). A step amount is only honoured if it is listed in the place's
// ReplicatedStorage.EffectConfig.STEP_PRESETS — keep these options in step with that list.
const STEP_PRESETS = ["1", "5", "10", "25", "50", "100", "250", "500", "1000"];

const direction: Field = {
  name: "direction",
  label: "Direction",
  type: "select",
  defaultValue: "up",
  options: [
    { label: "Up", value: "up" },
    { label: "Down", value: "down" },
  ],
  ui: { control: "segmented" },
};

/** `minimum` trims the smallest presets (the place refuses Magnet/Helicopter below 10 steps). */
function steps(defaultValue: string, minimum = 1): Field {
  return {
    name: "steps",
    label: "Steps",
    type: "select",
    defaultValue,
    options: STEP_PRESETS.filter((value) => Number(value) >= minimum).map((value) => ({ label: value, value })),
    ui: { control: "select" },
  };
}

function effect(code: string, name: string, description: string, fields: Field[]): Command {
  return {
    code,
    name,
    description,
    category: "Effects",
    fields,
    enabled: true,
    verify: { kind: "visual", hint: description },
  };
}

function action(code: string, name: string, description: string): Command {
  return {
    code,
    name,
    description,
    category: "Game",
    fields: [],
    enabled: true,
    verify: { kind: "visual", hint: description },
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "roblox-parkour",
  // Adopted from live production (see catalog id-adoption). Prod is canonical for an existing
  // game's id; manifest + staging match prod so admin "Pull & release" reconciles by-id.
  // Command codes and field wire values (direction / steps) match the production catalog the
  // live place already handles; release reconciles commands by code, so existing mappings keep working.
  gameId: "31af6d0f-4841-4597-948c-e0cf765131ab",
  name: "Roblox: Parkour",
  engine: "roblox",
  mod: {
    port: 1024,
    pathPrefix: "/api",
    hmacRequired: false,
    handlerSources: [],
  },
  footprint: {
    archetype: "no-physical",
  },
  commands: [
    effect(
      "angrywall",
      "Angry Wall",
      "An angry wall shoves the streamer up or down the selected number of platforms.",
      [direction, steps("1")],
    ),
    effect(
      "glove",
      "Boxing Glove",
      "A giant boxing glove punches the streamer up or down the selected number of platforms.",
      [direction, steps("1")],
    ),
    effect("troll", "Troll Face", "Troll Face drags the streamer up or down the selected number of platforms.", [
      direction,
      steps("1"),
    ]),
    effect("nyan", "Nyan Cat", "Nyan Cat carries the streamer up or down the selected number of platforms.", [
      direction,
      steps("1"),
    ]),
    effect("goku", "Goku", "Goku flies the streamer up or down the selected number of platforms.", [
      direction,
      steps("1"),
    ]),
    effect("magnet", "Magnet", "A magnet pulls the streamer up or down the selected number of platforms.", [
      direction,
      steps("25", 25),
    ]),
    effect(
      "helicopter",
      "Helicopter",
      "A helicopter carries the streamer up or down the selected number of platforms.",
      [direction, steps("25", 25)],
    ),
    effect("superjump", "Super Jump", "The streamer super-jumps up the selected number of platforms.", [
      steps("10", 10),
    ]),
    action(
      "restart",
      "Restart Game",
      "Sends the streamer back to the first platform. Also resets their wins if they turned that on in the game's settings.",
    ),
    action("finish", "Last Platform", "Teleports the streamer to the last platform to start the win countdown."),
  ],
};

export default manifest;
