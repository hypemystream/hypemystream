import type { GameManifest } from "../src/schema";

// GameTik: Interactive Runner: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "interactive-runner",
  gameId: "daa608cd-b739-4959-907f-dcc0efe9a00f",
  name: "GameTik: Interactive Runner",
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
      description: "The player is dancing and you can't do anything",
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
      code: "random_bad_car",
      name: "Random Bad Car",
      description: "Spawn a random bad car without the car skin ID",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "15",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "3",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnRandomBadCar",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "random_basic_car",
      name: "Random Basic Car",
      description: "Spawn a random basic car without car skin ID",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "25",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnRandomBasicCars",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "random_mid_car",
      name: "Random Mid Car",
      description: "Spawn a random mid ranged car without skin ID",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "30",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "7",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnRandomMidCars",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "random_prop",
      name: "Random Prop",
      description: "This will spawn random prop",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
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
      code: "random_truck",
      name: "Random Truck",
      description: "Spawns a random truck without skin ID",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "35",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "9",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnRandomTruck",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_jail_time",
      name: "Remove Jail Time",
      description: "Remove Jail time from player",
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
      description: "Remove win on the win count",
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
      code: "set_jetpack_all_time",
      name: "Set Jetpack All Time",
      description: "Change the jetpack all time value",
      category: "General",
      fields: [
        {
          name: "height",
          type: "number",
          defaultValue: "0",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/setJetpackRecord",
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
          defaultValue: "30",
        },
        {
          name: "truckSpeed",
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
      code: "spawn_bad_car",
      name: "Spawn Bad Car",
      description: "Choose the car skin by name",
      category: "General",
      fields: [
        {
          name: "carId",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Blue Bug",
              value: "0",
            },
            {
              label: "Sunny Bug",
              value: "1",
            },
            {
              label: "Checker Cab",
              value: "2",
            },
            {
              label: "Ruby Hatch",
              value: "3",
            },
            {
              label: "Urban Mini",
              value: "4",
            },
            {
              label: "Skyline Compact",
              value: "5",
            },
            {
              label: "Yellow Cab",
              value: "6",
            },
            {
              label: "Roof Rack Sedan",
              value: "7",
            },
            {
              label: "Executive Limo",
              value: "8",
            },
            {
              label: "Silver Streak",
              value: "9",
            },
            {
              label: "Blue Racer",
              value: "10",
            },
            {
              label: "Red Flare",
              value: "11",
            },
            {
              label: "Aqua Drift",
              value: "12",
            },
            {
              label: "Pearl Sport",
              value: "13",
            },
            {
              label: "Gold Comet",
              value: "14",
            },
            {
              label: "Forest Fin",
              value: "15",
            },
            {
              label: "Red Hauler",
              value: "16",
            },
            {
              label: "Black Titan",
              value: "17",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "15",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "3",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnBadCar",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_basic_car",
      name: "Spawn Basic Car",
      description: "Spawn a basic car by skin ID",
      category: "General",
      fields: [
        {
          name: "carId",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Purple Haze",
              value: "0",
            },
            {
              label: "Toxic Rod",
              value: "1",
            },
            {
              label: "Blue Bullet",
              value: "2",
            },
            {
              label: "Crimson Racer",
              value: "3",
            },
            {
              label: "Interceptor",
              value: "4",
            },
            {
              label: "Enforcer",
              value: "5",
            },
            {
              label: "Scarlet Spear",
              value: "6",
            },
            {
              label: "White Lightning",
              value: "7",
            },
            {
              label: "Cobalt Apex",
              value: "8",
            },
            {
              label: "Solar Flare",
              value: "9",
            },
            {
              label: "Neon Viper",
              value: "10",
            },
            {
              label: "Nightshade",
              value: "11",
            },
            {
              label: "Yellow Jacket",
              value: "12",
            },
            {
              label: "Gold Dust",
              value: "13",
            },
            {
              label: "Red Renegade",
              value: "14",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "25",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnBasicCars",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_mid_car",
      name: "Spawn Mid Car",
      description: "Spawn a mid ranged car",
      category: "General",
      fields: [
        {
          name: "carId",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Service Truck",
              value: "0",
            },
            {
              label: "Box Truck",
              value: "1",
            },
            {
              label: "Police Truck",
              value: "2",
            },
            {
              label: "Ambulance",
              value: "3",
            },
            {
              label: "Flatbed Truck",
              value: "4",
            },
            {
              label: "Cargo Hauler",
              value: "5",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "30",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "7",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnMidCars",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_prop",
      name: "Spawn Prop",
      description: "Spawn a prop into the game!",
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
              label: "Half Green Apple",
              value: "1",
            },
            {
              label: "Yellow Apple",
              value: "2",
            },
            {
              label: "Half Yellow Apple",
              value: "3",
            },
            {
              label: "Red Apple",
              value: "4",
            },
            {
              label: "Half Red Apple",
              value: "5",
            },
            {
              label: "Whole Avocado",
              value: "6",
            },
            {
              label: "Half Avocado",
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
              label: "Carrot",
              value: "12",
            },
            {
              label: "Cheese",
              value: "13",
            },
            {
              label: "Cheese Slice",
              value: "14",
            },
            {
              label: "Red Cola",
              value: "15",
            },
            {
              label: "Orange Cola",
              value: "16",
            },
            {
              label: "Silver Cola",
              value: "17",
            },
            {
              label: "Croissant",
              value: "18",
            },
            {
              label: "Chocolate Cake",
              value: "19",
            },
            {
              label: "Donut",
              value: "20",
            },
            {
              label: "Orange Donut",
              value: "21",
            },
            {
              label: "Pink Donut",
              value: "22",
            },
            {
              label: "Sprinkle Donut",
              value: "23",
            },
            {
              label: "Pink Sprinkle Donut",
              value: "24",
            },
            {
              label: "Egg",
              value: "25",
            },
            {
              label: "Half Egg",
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
              label: "Tuna",
              value: "30",
            },
            {
              label: "Grapes",
              value: "31",
            },
            {
              label: "Green Grapes",
              value: "32",
            },
            {
              label: "Purple Grapes",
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
              label: "Lolly 1",
              value: "36",
            },
            {
              label: "Lolly 2",
              value: "37",
            },
            {
              label: "Lolly 3",
              value: "38",
            },
            {
              label: "Mushroom",
              value: "39",
            },
            {
              label: "Beef Rib",
              value: "40",
            },
            {
              label: "Ham Hock",
              value: "41",
            },
            {
              label: "Pear",
              value: "42",
            },
            {
              label: "Half Pear",
              value: "43",
            },
            {
              label: "Yellow Pear",
              value: "44",
            },
            {
              label: "Half Yellow Pear",
              value: "45",
            },
            {
              label: "Pizza",
              value: "46",
            },
            {
              label: "Whole Chicken",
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
              label: "Ketchup",
              value: "50",
            },
            {
              label: "Mayo",
              value: "51",
            },
            {
              label: "Mustard",
              value: "52",
            },
            {
              label: "Sausage",
              value: "53",
            },
            {
              label: "Meat",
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
              label: "Half Watermelon",
              value: "59",
            },
            {
              label: "Quarter Watermelon",
              value: "60",
            },
            {
              label: "Watermelon Slice",
              value: "61",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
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
      code: "spawn_truck",
      name: "Spawn Truck",
      description: "Spawn a truck by skin ID",
      category: "General",
      fields: [
        {
          name: "carId",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Cement Mixer",
              value: "0",
            },
            {
              label: "Fuel Truck",
              value: "1",
            },
            {
              label: "Heavy Lorry",
              value: "2",
            },
            {
              label: "Fire Engine",
              value: "3",
            },
            {
              label: "Dump Truck",
              value: "4",
            },
            {
              label: "Heavy Dump Truck",
              value: "5",
            },
            {
              label: "Steam Roller",
              value: "6",
            },
            {
              label: "Public Bus",
              value: "7",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "35",
        },
        {
          name: "duration",
          type: "number",
          defaultValue: "9",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnTruck",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
