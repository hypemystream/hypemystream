import type { GameManifest } from "../src/schema";

// GameTik: Food Avalanche: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "food-avalanche",
  gameId: "8bb7a013-2a4b-4f00-869e-5106e9e3cfa3",
  name: "GameTik: Food Avalanche",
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
      code: "dance",
      name: "Dance",
      description: "The player is dancing and you can't do anything in the air",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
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
      code: "jetpack",
      name: "Jetpack",
      description: "Jetpack is pushing you up and you can't do anything in the air",
      category: "General",
      fields: [
        {
          name: "height",
          type: "number",
          defaultValue: "100",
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
      code: "multiplier",
      name: "Multiplier",
      description: "When the multiplier is active everything is multiplied by the value defined",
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
      code: "spawn_foods",
      name: "Spawn Foods",
      description: "Spawns food down the hill",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Banana",
              value: "0",
            },
            {
              label: "Croissant",
              value: "1",
            },
            {
              label: "Coconut",
              value: "2",
            },
            {
              label: "Chicken Leg",
              value: "3",
            },
            {
              label: "Taco",
              value: "4",
            },
            {
              label: "Burger",
              value: "5",
            },
            {
              label: "Fries",
              value: "6",
            },
            {
              label: "Bowl",
              value: "7",
            },
            {
              label: "Soda",
              value: "8",
            },
            {
              label: "Sushi",
              value: "9",
            },
            {
              label: "Apple",
              value: "10",
            },
            {
              label: "Pear",
              value: "11",
            },
            {
              label: "Orange",
              value: "12",
            },
            {
              label: "Pineapple",
              value: "13",
            },
            {
              label: "Chilli",
              value: "14",
            },
            {
              label: "Watermelon",
              value: "15",
            },
            {
              label: "Fish",
              value: "16",
            },
            {
              label: "Candy Cane",
              value: "17",
            },
            {
              label: "Donut",
              value: "18",
            },
            {
              label: "Kiwi",
              value: "19",
            },
            {
              label: "Pepper",
              value: "20",
            },
            {
              label: "Mushroom",
              value: "21",
            },
            {
              label: "Sandwich",
              value: "22",
            },
            {
              label: "Crisps",
              value: "23",
            },
            {
              label: "Whole Chicken",
              value: "24",
            },
            {
              label: "Crab",
              value: "25",
            },
            {
              label: "Shell",
              value: "26",
            },
            {
              label: "Cookie",
              value: "27",
            },
            {
              label: "Bagel",
              value: "28",
            },
            {
              label: "Ice Cream",
              value: "29",
            },
            {
              label: "Cake",
              value: "30",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "50",
        },
        {
          name: "size",
          type: "number",
          defaultValue: "3",
        },
        {
          name: "ragdoll",
          type: "select",
          defaultValue: "true",
          options: [
            {
              label: "True",
              value: "true",
            },
            {
              label: "False",
              value: "false",
            },
          ],
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/food",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "teleportation",
      name: "Teleportation",
      description: "",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "2",
          options: [
            {
              label: "0",
              value: "0",
            },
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
          ],
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/teleportation",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
