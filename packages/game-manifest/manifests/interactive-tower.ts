import type { GameManifest } from "../src/schema";

// GameTik: Interactive Tower: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "interactive-tower",
  gameId: "cad372cd-69df-4a78-bd0b-dc3262c82e73",
  name: "GameTik: Interactive Tower",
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
      code: "add_blocks",
      name: "Add Blocks",
      description: "Number of blocks added",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/addBlocks",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "add_blocks_(%)",
      name: "Add Blocks (%)",
      description: "Represents the percentage of the maximum tower size to add",
      category: "General",
      fields: [
        {
          name: "percent",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/addBlocksPercent",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "add_blocks_by_tool",
      name: "Add Blocks by Tool",
      description: "Number of blocks removed",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "toolId",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Axe",
              value: "0",
            },
            {
              label: "Hammer",
              value: "1",
            },
            {
              label: "Demon King",
              value: "2",
            },
            {
              label: "Dragon",
              value: "3",
            },
          ],
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/addBlocksByTool",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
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
          defaultValue: "30",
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
      code: "multiplier",
      name: "Multiplier",
      description: "Activates multiplier for set time",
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
      code: "remove_blocks",
      name: "Remove Blocks",
      description: "Number of blocks removed",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeBlocks",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_blocks_(%)",
      name: "Remove Blocks (%)",
      description: "Represents the percentage of the maximum tower size to remove",
      category: "General",
      fields: [
        {
          name: "percent",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeBlocksPercent",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_blocks_by_tool",
      name: "Remove Blocks by Tool",
      description: "Number of blocks removed",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "toolId",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Axe",
              value: "0",
            },
            {
              label: "Hammer",
              value: "1",
            },
            {
              label: "Demon King",
              value: "2",
            },
            {
              label: "Dragon",
              value: "3",
            },
          ],
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeBlocksByTool",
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
      description: "",
      category: "General",
      fields: [
        {
          name: "block",
          type: "number",
          defaultValue: "25",
        },
        {
          name: "time",
          type: "number",
          defaultValue: "0",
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
