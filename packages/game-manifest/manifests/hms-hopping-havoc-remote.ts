import type { Field, GameManifest } from "../src/schema";

const nickname = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;

const scoreAmount = {
  name: "amount",
  label: "Score amount",
  type: "select",
  defaultValue: "25",
  exampleValue: "50",
  options: [1, 5, 10, 25, 50, 100, 250, 500, 750, 1000, 2500].map((value) => ({
    label: `${value.toLocaleString("en-GB")} ${value === 1 ? "point" : "points"}`,
    value: String(value),
  })),
} satisfies Field;

const actionDuration = {
  name: "time",
  label: "Duration",
  type: "select",
  defaultValue: "5",
  exampleValue: "3",
  options: Array.from({ length: 15 }, (_, index) => index + 1).map((value) => ({
    label: `${value} ${value === 1 ? "second" : "seconds"}`,
    value: String(value),
  })),
} satisfies Field;

const actionEventCommands: GameManifest["commands"] = [
  ["glove_uppercut_add_height", "Glove Uppercut", "up", "/gu7m2q9kx4"],
  ["glove_hammer_remove_height", "Glove Hammer Punch", "down", "/gh4v8n2pz6"],
  ["stapler_remove_height", "Stapler Slam", "down", "/ss8k3w5mq1"],
  ["magnet_add_height", "Magnet Lift", "up", "/ml2q7v9nx5"],
  ["pencil_catapult_add_height", "Pencil Catapult", "up", "/pc6m3k8wz2"],
  ["ink_bottle_remove_height", "Heavy Ink Bottle", "down", "/ib9v4q2mx7"],
  ["binder_clip_remove_height", "Binder-Clip Snap", "down", "/bc5n8k3qw6"],
  ["ruler_flick_add_height", "Ruler Flick", "up", "/rf3m7v9pz4"],
  ["textbook_remove_height", "Falling Textbook", "down", "/ft8q2k6nx5"],
].map(([code, name, direction, path]) => ({
  code,
  name,
  description:
    direction === "up"
      ? "Launch the jumper upward by the selected score over the selected duration."
      : "Push the jumper downward by the selected score over the selected duration.",
  category: direction === "up" ? "Boost" : "Disrupt",
  fields: [scoreAmount, actionDuration, nickname],
  enabled: true,
  verify: {
    kind: "visual",
    hint: `The ${name} sprite animates for the selected duration while the live level moves ${direction}.`,
  },
  design: {
    intent: direction === "up" ? "help" : "hinder",
    intensity: "high",
    viewerFacing: `${name} moves the jumper ${direction} through the live level over the selected duration.`,
    streamerSensitive: direction === "down",
  },
  webhook: { path, giftName: name },
}));

const quickScoreCommands: GameManifest["commands"] = [
  {
    code: "quick_add",
    name: "Quick Add",
    description: "Instantly teleport the jumper upward by the selected score.",
    category: "Boost",
    fields: [scoreAmount, nickname],
    enabled: true,
    verify: {
      kind: "visual",
      hint: "The live level teleports upward immediately and a green signed score popup follows the jumper for 1.2 seconds.",
    },
    design: {
      intent: "help",
      intensity: "high",
      viewerFacing: "The jumper instantly skips upward and a bright green score gain appears beside them.",
      streamerSensitive: false,
    },
    webhook: { path: "/qa8m3v6kx2", giftName: "Quick Add" },
  },
  {
    code: "quick_remove",
    name: "Quick Remove",
    description: "Instantly teleport the jumper downward by the selected score.",
    category: "Disrupt",
    fields: [scoreAmount, nickname],
    enabled: true,
    verify: {
      kind: "visual",
      hint: "The live level teleports downward immediately and a red signed score popup follows the jumper for 1.2 seconds.",
    },
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing:
        "The jumper instantly drops without passing the starting point and a red score loss appears beside them.",
      streamerSensitive: true,
    },
    webhook: { path: "/qr5n9w2pz7", giftName: "Quick Remove" },
  },
];

const cinematicEventCommands: GameManifest["commands"] = [
  ["guardian_add_height", "Guardian Rush", "up", "/gr4p8z2vn6"],
  ["tyrant_remove_height", "Ink Tyrant", "down", "/it7q3m9kx5"],
  ["ufo_add_height", "Sticky-Note UFO", "up", "/uf2n8w4pz7"],
  ["shredder_remove_height", "Paper Shredder", "down", "/ps6q1v9mk3"],
  ["destiny_add_height", "Dice of Destiny Boost", "up", "/du8k5n2qw4"],
  ["destiny_remove_height", "Dice of Destiny Drop", "down", "/dd3m7v9px6"],
  ["phoenix_add_height", "Origami Phoenix", "up", "/op5q2k8nz7"],
  ["skyfleet_add_height", "Paper Plane Skyfleet", "up", "/pf9m3w6kx2"],
  ["golem_remove_height", "Eraser Golem Quake", "down", "/eg4v8n1qz5"],
  ["whirlpool_remove_height", "Midnight Ink Whirlpool", "down", "/iw7k2m9px3"],
].map(([code, name, direction, path]) => ({
  code,
  name,
  description:
    direction === "up"
      ? "Play a cinematic boost that carries the jumper upward by the selected score."
      : "Play a cinematic attack that pushes the jumper downward by the selected score.",
  category: direction === "up" ? "Boost" : "Disrupt",
  fields: [scoreAmount, nickname],
  enabled: true,
  verify: {
    kind: "visual",
    hint:
      direction === "up"
        ? "The cinematic plays behind the live level while the jumper travels upward by the selected score."
        : "The cinematic plays behind the live level while the jumper travels downward by the selected score.",
  },
  design: {
    intent: direction === "up" ? "help" : "hinder",
    intensity: "high",
    viewerFacing:
      direction === "up"
        ? "A full-screen desk-world spectacle boosts the jumper through the live level."
        : "A full-screen desk-world spectacle disrupts the jumper through the live level.",
    streamerSensitive: direction === "down",
  },
  webhook: { path, giftName: name },
}));

const duration = {
  name: "seconds",
  label: "Duration",
  type: "select",
  defaultValue: "15",
  exampleValue: "30",
  options: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((value) => ({
    label: `${value} seconds`,
    value: String(value),
  })),
} satisfies Field;

const resetTimerDuration = {
  name: "amount",
  label: "Duration",
  type: "select",
  defaultValue: "60",
  exampleValue: "30",
  options: [5, 10, 15, 30, 45, 60, 90, 120, 180, 300].map((value) => ({
    label: `${value} seconds`,
    value: String(value),
  })),
} satisfies Field;

const padSpeed = {
  name: "time",
  label: "Pad speed",
  type: "number",
  defaultValue: "100",
  exampleValue: "175",
  minimum: 25,
  maximum: 300,
  step: 25,
  ui: { control: "slider", suffix: "%" },
} satisfies Field;

const wideSize = {
  name: "time",
  label: "Platform width",
  type: "number",
  defaultValue: "150",
  exampleValue: "200",
  minimum: 110,
  maximum: 250,
  step: 10,
  ui: { control: "slider", suffix: "%" },
} satisfies Field;

const tinySize = {
  name: "time",
  label: "Platform width",
  type: "number",
  defaultValue: "45",
  exampleValue: "35",
  minimum: 25,
  maximum: 75,
  step: 5,
  ui: { control: "slider", suffix: "%" },
} satisfies Field;

const jumper = {
  name: "amount",
  label: "Jumper",
  type: "select",
  defaultValue: "5",
  exampleValue: "1",
  options: ["Eraser", "Notebook", "Binder Clip", "Bookmark", "Random"].map((label, index) => ({
    label,
    value: String(index + 1),
  })),
} satisfies Field;

const jumperColour = {
  name: "amount",
  label: "Jumper colour",
  type: "select",
  defaultValue: "7",
  exampleValue: "1",
  options: ["Classic", "Mint Scribble", "Sunset Marker", "Blueprint Blue", "Midnight Ink", "Gold Star", "Random"].map(
    (label, index) => ({
      label,
      value: String(index + 1),
    }),
  ),
} satisfies Field;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-hopping-havoc-remote",
  gameId: "game-hms-hopping-havoc-remote",
  name: "Hopping Havoc",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "hopping-havoc",
    entry: "index.html",
    webhookPort: 7319,
    window: { width: 608, height: 1080 },
  },
  commands: [
    {
      code: "change_jumper",
      name: "Change Jumper",
      description: "Swap the jumper to Eraser, Notebook, Binder Clip, Bookmark, or a random one.",
      category: "Cosmetic",
      fields: [jumper],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The jumper sprite flashes into the selected catalog entry immediately.",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The character flashes into the selected jumper or a different random one immediately.",
        streamerSensitive: false,
      },
      webhook: { path: "/hh7c2j9nk4", giftName: "Change Jumper" },
    },
    {
      code: "change_jumper_colour",
      name: "Change Jumper Colour",
      description: "Recolour the current jumper with the selected palette, or choose a random one.",
      category: "Cosmetic",
      fields: [jumperColour],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The current jumper immediately changes to the selected colour palette.",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing:
          "The current character flashes into the selected colour or a different random colour immediately.",
        streamerSensitive: false,
      },
      webhook: { path: "/jc6p4m8vz2", giftName: "Change Jumper Colour" },
    },
    ...quickScoreCommands,
    ...actionEventCommands,
    ...cinematicEventCommands,
    {
      code: "moving_pads",
      name: "Moving Pads",
      description: "Slide platforms left and right for the selected duration and speed.",
      category: "Challenge",
      fields: [duration, padSpeed, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Pads oscillate horizontally at the selected strength while the event timer remains visible.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "Upcoming pads visibly slide left and right for the selected duration.",
        streamerSensitive: true,
      },
      webhook: { path: "/mp9k1n7wb3", giftName: "Moving Pads" },
    },
    {
      code: "spring_pads",
      name: "Spring Takeover",
      description:
        "Turn every platform into a spring for the selected duration and temporarily remove flight power-ups.",
      category: "Boost",
      fields: [duration, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Every visible and newly generated platform becomes a spring; rockets and balloons return after the timer.",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "Every platform becomes a high-bouncing spring for a limited time.",
        streamerSensitive: false,
      },
      webhook: { path: "/st4q8v2mx7", giftName: "Spring Takeover" },
    },
    {
      code: "wide_pads",
      name: "Wide Platforms",
      description: "Make platforms wider for the selected duration and width.",
      category: "Boost",
      fields: [duration, wideSize, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Visible and newly generated platforms widen immediately, then return to their original sizes.",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Platforms stretch wider, making the route easier to land on.",
        streamerSensitive: false,
      },
      webhook: { path: "/wp6d3k9cr1", giftName: "Wide Platforms" },
    },
    {
      code: "tiny_pads",
      name: "Tiny Platforms",
      description: "Make platforms tiny and thin for the selected duration and width.",
      category: "Challenge",
      fields: [duration, tinySize, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Visible and newly generated platforms shrink and thin immediately, then restore cleanly.",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "Platforms shrink into tiny, thin landing targets for a limited time.",
        streamerSensitive: true,
      },
      webhook: { path: "/tp2f7n5hs8", giftName: "Tiny Platforms" },
    },
    {
      code: "reset_game",
      name: "Reset Run",
      description: "Start a Save Me? countdown. If it hits zero, send the run to the first level.",
      category: "Disrupt",
      fields: [resetTimerDuration, nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "A large Save Me countdown starts immediately while queued gameplay events continue underneath.",
      },
      design: {
        intent: "social",
        intensity: "high",
        viewerFacing: "A visible rescue countdown gives chat one final chance to save the infinite run.",
        streamerSensitive: true,
      },
      webhook: { path: "/rg7v2m9kx4", giftName: "Reset Run" },
    },
    {
      code: "save_me",
      name: "Save Me",
      description: "Cancel the Save Me? countdown so the run stays on this level.",
      category: "Boost",
      fields: [nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "GAME SAVED appears with fireworks; the player and queued events continue from their current state.",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The reset threat vanishes in a bright firework celebration without interrupting the climb.",
        streamerSensitive: false,
      },
      webhook: { path: "/sm6q3w8nz5", giftName: "Save Me" },
    },
    {
      code: "game_over",
      name: "Game Over",
      description: "End the current climb with an unavoidable stamp and credit the gifter on the banner.",
      category: "Disrupt",
      fields: [nickname],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Pads peel away, a GAME OVER stamp is unavoidable, and the banner reads Thanks {nickname} until Restart.",
      },
      design: {
        intent: "social",
        intensity: "high",
        viewerFacing: "Pads peel off the page into an unavoidable stamp; Game Over — Thanks {nickname} then Restart.",
        streamerSensitive: true,
      },
      webhook: { path: "/go5h8q3zm6", giftName: "Game Over" },
    },
  ],
};

export default manifest;
