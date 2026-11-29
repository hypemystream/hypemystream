import type { GameManifest } from "../src/schema";

// GameTik: Props Avalanche: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "props-avalanche",
  gameId: "fb06c32c-5549-4939-9a45-67c225590f3f",
  name: "GameTik: Props Avalanche",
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
      code: "dance",
      name: "Dance",
      description: "The player is dancing and you can't do anything",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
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
      code: "jetpack",
      name: "Jetpack",
      description: "The jetpack will push you up into the air!",
      category: "General",
      fields: [
        {
          name: "height",
          type: "number",
          defaultValue: "50",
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
      description: "This will trigger the multiplier for a set time",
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
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/reset",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "running_man",
      name: "Running Man",
      description: "A character running down the ramp with sender name",
      category: "General",
      fields: [
        {
          name: "userName",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/runningMan",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "shield",
      name: "Shield",
      description: "Shield protects you from prop collision",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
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
      code: "smoke",
      name: "Smoke",
      description: "Smoke arrived on the map so it's harder to dodge props",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/smoke",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_props",
      name: "Spawn Props",
      description: "This will let you spawn props by type",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Green Apple",
              value: "0",
            },
            {
              label: "Green Apple (Half)",
              value: "1",
            },
            {
              label: "Yellow Apple",
              value: "2",
            },
            {
              label: "Yellow Apple (Half)",
              value: "3",
            },
            {
              label: "Red Apple",
              value: "4",
            },
            {
              label: "Red Apple (Half)",
              value: "5",
            },
            {
              label: "Avocado",
              value: "6",
            },
            {
              label: "Avocado (Half)",
              value: "7",
            },
            {
              label: "Banana",
              value: "8",
            },
            {
              label: "Peeled Banana",
              value: "9",
            },
            {
              label: "Slice of Bread",
              value: "10",
            },
            {
              label: "Load of Bread",
              value: "11",
            },
            {
              label: "Carrot",
              value: "12",
            },
            {
              label: "Cheese Block",
              value: "13",
            },
            {
              label: "Cheese Slice",
              value: "14",
            },
            {
              label: "Soda Can (Red)",
              value: "15",
            },
            {
              label: "Soda Can (Orange)",
              value: "16",
            },
            {
              label: "Soda Can (Silver)",
              value: "17",
            },
            {
              label: "Croissant",
              value: "18",
            },
            {
              label: "Chocolate Candy",
              value: "19",
            },
            {
              label: "Plain Donut",
              value: "20",
            },
            {
              label: "Choc Frosted Donut",
              value: "21",
            },
            {
              label: "Pink Frosted Donut",
              value: "22",
            },
            {
              label: "Strawberry Donut",
              value: "23",
            },
            {
              label: "Grape Donut",
              value: "24",
            },
            {
              label: "Egg",
              value: "25",
            },
            {
              label: "Cracked Egg",
              value: "26",
            },
            {
              label: "Fried Egg",
              value: "27",
            },
            {
              label: "Fish",
              value: "28",
            },
            {
              label: "Fish Skelenton",
              value: "29",
            },
            {
              label: "Sushi Roll",
              value: "30",
            },
            {
              label: "Grapes (Purple)",
              value: "31",
            },
            {
              label: "Grapes (Green)",
              value: "32",
            },
            {
              label: "Grapes (Dark)",
              value: "33",
            },
            {
              label: "Hamburger",
              value: "34",
            },
            {
              label: "Hot Dog",
              value: "35",
            },
            {
              label: "Lolly (Pink)",
              value: "36",
            },
            {
              label: "Lolly (Blue)",
              value: "37",
            },
            {
              label: "Lolly (Green)",
              value: "38",
            },
            {
              label: "Mushroom",
              value: "39",
            },
            {
              label: "Meat Bone",
              value: "40",
            },
            {
              label: "Ham Hock",
              value: "41",
            },
            {
              label: "Green Pear",
              value: "42",
            },
            {
              label: "Green Pear (Half)",
              value: "43",
            },
            {
              label: "Yellow Pear",
              value: "44",
            },
            {
              label: "Yellow Pear (Half)",
              value: "45",
            },
            {
              label: "Pizza",
              value: "46",
            },
            {
              label: "Roast Chicken",
              value: "47",
            },
            {
              label: "Chicken Leg",
              value: "48",
            },
            {
              label: "Sandwich",
              value: "49",
            },
            {
              label: "Ketchup Bottle",
              value: "50",
            },
            {
              label: "Mayo Bottle",
              value: "51",
            },
            {
              label: "Mustard Bottle",
              value: "52",
            },
            {
              label: "Sausage",
              value: "53",
            },
            {
              label: "Beef Rib",
              value: "54",
            },
            {
              label: "Steak",
              value: "55",
            },
            {
              label: "Egg on Toast",
              value: "56",
            },
            {
              label: "Jam on Toast",
              value: "57",
            },
            {
              label: "Watermelon",
              value: "58",
            },
            {
              label: "Watermelon (Half)",
              value: "59",
            },
            {
              label: "Watermelon (Quarter)",
              value: "60",
            },
            {
              label: "Watermelon (Slice)",
              value: "61",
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
        {
          name: "fromLikes",
          type: "select",
          defaultValue: "false",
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
        {
          name: "userName",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnProps",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_random_prop",
      name: "Spawn Random Prop",
      description: "Randomly spawn a prop in game!",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "50",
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
        {
          name: "userName",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnRandomProps",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "teleportation",
      name: "Teleportation",
      description: "Teleport the player to the mid or top map position to help you finish faster",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Middle",
              value: "0",
            },
            {
              label: "Top",
              value: "1",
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
