import type { GameManifest } from "../src/schema";

// GameTik: Interactive Ladder: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "interactive-ladder",
  gameId: "8135cabd-44d1-4ab4-b809-fd4e3b8585ba",
  name: "GameTik: Interactive Ladder",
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
      code: "add_meters",
      name: "Add Meters",
      description: "Number of meters added",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/addMeters",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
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
      code: "exit_jail",
      name: "Exit Jail",
      description: "Get out of the jail cell early!",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/exitJail",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "jail",
      name: "Jail",
      description: "",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "15",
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
      code: "remove_jail_time",
      name: "Remove Jail time",
      description: "Removes time for current jail time",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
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
      code: "remove_meters",
      name: "Remove Meters",
      description: "Number of meters removed",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeMeters",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_win",
      name: "Remove Win",
      description: "Remove win from the win count",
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
      description: "Reset the player position to the start",
      category: "General",
      fields: [
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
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
      description: "Shield protect you from any remove meters",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/shield",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
