import type { GameManifest } from "../src/schema";

// GameTik: Interactive Swimmer: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "interactive-swimmer",
  gameId: "1535ae96-2299-4578-b40c-f1e204c6cd02",
  name: "GameTik: Interactive Swimmer",
  engine: "http_webhook",
  mod: {
    port: 5729,
    pathPrefix: "",
    hmacRequired: false,
    handlerSources: [],
  },
  footprint: {
    archetype: "no-physical",
  },
  engineConfig: {},
  commands: [
    {
      code: "add_win",
      name: "Add Win",
      description: "Add win to the win count, this helps you to finish faster",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/addWin",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "jail",
      name: "Jail",
      description: "Define the time during the jail is activate in seconds",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "20",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/jail",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "jetpack",
      name: "Jetpack",
      description: "Jetpack is pushing you up and you can't do anything in the air",
      category: "General",
      fields: [
        {
          name: "power",
          type: "number",
          defaultValue: "25",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/jetpack",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "lucky_wheel",
      name: "Lucky Wheel",
      description: "Start lucky wheel configured in settings",
      category: "General",
      fields: [
        {
          name: "id",
          type: "number",
          defaultValue: "0",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/wheel",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "multiplier",
      name: "Multiplier",
      description: "When the multiplier is active everything is multiplied by the value defined",
      category: "General",
      fields: [
        {
          name: "duration",
          type: "number",
          defaultValue: "30",
        },
        {
          name: "value",
          type: "number",
          defaultValue: "2",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/multiplier",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_jail_time",
      name: "Remove Jail Time",
      description: "Define the time to remove for current jail duration",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "20",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeJailTime",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_win",
      name: "Remove Win",
      description: "Remove win to the win count",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeWin",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "shield",
      name: "Shield",
      description: "Shield protect you from any cars and props",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "20",
        },
        {
          name: "maxHoldBlockDuration",
          type: "number",
          defaultValue: "5",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/shield",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_baby_shark",
      name: "Spawn Baby Shark",
      description: "This will spawn a set number of baby shark",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "2",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "35",
        },
        {
          name: "holdDuration",
          type: "number",
          defaultValue: "2",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnBabyShark",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_big_shark",
      name: "Spawn Big Shark",
      description: "This will spawn a set number of big sharks",
      category: "General",
      fields: [
        {
          name: "speed",
          type: "number",
          defaultValue: "35",
        },
        {
          name: "holdDuration",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnShark",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_crocodile",
      name: "Spawn Crocodile",
      description: "This will spawn a quantity of crocodiles",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "2",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "35",
        },
        {
          name: "holdDuration",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnCroco",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_medium_fish",
      name: "Spawn Medium Fish",
      description: "This will spawn medium fish in game",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "2",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "30",
        },
        {
          name: "holdDuration",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnMediumFish",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_small_fish",
      name: "Spawn Small Fish",
      description: "This will spawn small fish in game",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "2",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "25",
        },
        {
          name: "holdDuration",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnSmallFish",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
