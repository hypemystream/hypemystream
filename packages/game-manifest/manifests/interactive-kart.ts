import type { GameManifest } from "../src/schema";

// GameTik: Interactive Kart: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "interactive-kart",
  gameId: "182f2ec7-c6f7-4dc6-9bcc-577ec8d323d2",
  name: "GameTik: Interactive Kart",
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
      description: "Add win to the win count, this help you to finish faster",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "userName",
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
      code: "blue_shell",
      name: "Blue Shell",
      description: "A blue shell explodes on the kart",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/blueShell",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "dance",
      name: "Dance",
      description: "Define the time during the dance is activate in seconds",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "15",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/dance",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "earthquake",
      name: "Earthquake",
      description: "Define the time during the earthquake is activate in seconds",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "15",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/earthquake",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "jail",
      name: "Jail",
      description: "Sends player to jail",
      category: "General",
      fields: [
        {
          name: "userName",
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
          name: "userName",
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
      description: "",
      category: "General",
      fields: [
        {
          name: "duration",
          type: "number",
          defaultValue: "60",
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
      code: "push_back",
      name: "Push Back",
      description: "The kart is pushed back",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/pushBack",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_win",
      name: "Remove Win",
      description: "Remove win to the win count to finish faster",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "userName",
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
      code: "reset",
      name: "Reset",
      description: "Reset the player position to the start, this triggers a special animation for reset",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/reset",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "shield",
      name: "Shield",
      description: "Define the time during the shield is activate in seconds",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "15",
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
      code: "spawn_banana",
      name: "Spawn Banana",
      description: "Spawn a banana that slow the kart",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/banana",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_kart",
      name: "Spawn Kart",
      description: "Define the time during the kart is visible in seconds",
      category: "General",
      fields: [
        {
          name: "duration",
          type: "number",
          defaultValue: "15",
        },
        {
          name: "userName",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnKart",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_poop",
      name: "Spawn Poop",
      description: "Spawn a poop that slow the kart",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/poop",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "teleportation",
      name: "Teleportation",
      description:
        "Id corresponds the checkpoints on the track, minimum id is 1 (start of track) and maximum id is 5 (end of track)",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "3",
          options: [
            {
              label: "1",
              value: "1",
            },
            {
              label: "2",
              value: "2",
            },
            {
              label: "3",
              value: "3",
            },
            {
              label: "4",
              value: "4",
            },
            {
              label: "5",
              value: "5",
            },
          ],
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/tp",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
