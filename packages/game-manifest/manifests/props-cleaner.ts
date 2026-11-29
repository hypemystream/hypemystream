import type { GameManifest } from "../src/schema";

// GameTik: Props Cleaner: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "props-cleaner",
  gameId: "d5099c35-5a32-4950-9f50-0da3d3ae527f",
  name: "GameTik: Props Cleaner",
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
      description: "Number of wins removed",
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
      code: "destroy_all_props",
      name: "Destroy All Props",
      description: "This destroy all the props on the map and start the last timer to get win",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/destroyAll",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "multiplier",
      name: "Multiplier",
      description: "Activates the multiplier",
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
      description: "Number of wins removed",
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
      code: "roll_down",
      name: "Roll Down",
      description: "This decrease the broom horizontal size",
      category: "General",
      fields: [
        {
          name: "duration",
          type: "number",
          defaultValue: "30",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/rollDown",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "roll_up",
      name: "Roll Up",
      description: "This increase the broom horizontal size to help you cleaning faster",
      category: "General",
      fields: [
        {
          name: "duration",
          type: "number",
          defaultValue: "30",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/rollUp",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_props",
      name: "Spawn Props",
      description: "This will spawn props onto the platform in your game",
      category: "General",
      fields: [
        {
          name: "random",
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
              label: "Green Apple (Quarter)",
              value: "2",
            },
            {
              label: "Yellow Apple",
              value: "3",
            },
            {
              label: "Yellow Apple (Half)",
              value: "4",
            },
            {
              label: "Yellow Apple (Quarter)",
              value: "5",
            },
            {
              label: "Red Apple",
              value: "6",
            },
            {
              label: "Red Apple (Half)",
              value: "7",
            },
            {
              label: "Red Apple (Quarter)",
              value: "8",
            },
            {
              label: "Avocado",
              value: "9",
            },
            {
              label: "Avocado (Half)",
              value: "10",
            },
            {
              label: "Banana",
              value: "11",
            },
            {
              label: "Banana (Pealed)",
              value: "12",
            },
            {
              label: "Bread",
              value: "13",
            },
            {
              label: "Carrot",
              value: "14",
            },
            {
              label: "Cheese Wheel",
              value: "15",
            },
            {
              label: "Cheese (Quarter)",
              value: "16",
            },
            {
              label: "Soda (Red)",
              value: "17",
            },
            {
              label: "Soda (Orange)",
              value: "18",
            },
            {
              label: "Soda (Silver)",
              value: "19",
            },
            {
              label: "Croissant",
              value: "20",
            },
            {
              label: "Croissant (Half)",
              value: "21",
            },
            {
              label: "Sugar Donut",
              value: "22",
            },
            {
              label: "Chocolate Donut",
              value: "23",
            },
            {
              label: "Pink Donut",
              value: "24",
            },
            {
              label: "Pink Donut 2",
              value: "25",
            },
            {
              label: "Purple Donut",
              value: "26",
            },
            {
              label: "Egg",
              value: "27",
            },
            {
              label: "Egg (Cracked)",
              value: "28",
            },
            {
              label: "Fish",
              value: "29",
            },
            {
              label: "Fish Bones",
              value: "30",
            },
            {
              label: "Fish Slice",
              value: "31",
            },
            {
              label: "Grapes",
              value: "32",
            },
            {
              label: "Grapes (Green)",
              value: "33",
            },
            {
              label: "Grapes (Purple)",
              value: "34",
            },
            {
              label: "Burger",
              value: "35",
            },
            {
              label: "Hotdog",
              value: "36",
            },
            {
              label: "Lolly (Pink)",
              value: "37",
            },
            {
              label: "Lolly (Purple)",
              value: "38",
            },
            {
              label: "Lolly (Green)",
              value: "39",
            },
            {
              label: "Mushroom",
              value: "40",
            },
            {
              label: "Mushroom 2",
              value: "41",
            },
            {
              label: "Mushroom 3",
              value: "42",
            },
            {
              label: "Beef Rib",
              value: "43",
            },
            {
              label: "Beef Joint",
              value: "44",
            },
            {
              label: "Pear",
              value: "45",
            },
            {
              label: "Pear (Half)",
              value: "46",
            },
            {
              label: "Pear (Quarter)",
              value: "47",
            },
            {
              label: "Yellow Pear",
              value: "48",
            },
            {
              label: "Yellow Pear (Half)",
              value: "49",
            },
            {
              label: "Yellow Pear (Quarter)",
              value: "50",
            },
            {
              label: "Pizza",
              value: "51",
            },
            {
              label: "Whole Chicken",
              value: "52",
            },
            {
              label: "Chicken Leg",
              value: "53",
            },
            {
              label: "Sandwich",
              value: "54",
            },
            {
              label: "Tomato Sauce",
              value: "55",
            },
            {
              label: "Mayo",
              value: "56",
            },
            {
              label: "Mustard",
              value: "57",
            },
            {
              label: "Sausage",
              value: "58",
            },
            {
              label: "Sausage 2",
              value: "59",
            },
            {
              label: "Rib 2",
              value: "60",
            },
            {
              label: "Beef",
              value: "61",
            },
            {
              label: "Steak",
              value: "62",
            },
            {
              label: "Egg on Toast",
              value: "63",
            },
            {
              label: "Jam on Toast",
              value: "64",
            },
            {
              label: "Watermelon",
              value: "65",
            },
            {
              label: "Watermelon (Half)",
              value: "66",
            },
            {
              label: "Watermelon (Quarter)",
              value: "67",
            },
            {
              label: "Watermelon (Slice)",
              value: "68",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "cancelTimer",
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
      webhookUrl: "http://localhost:5729/spwanProps",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
