import type { GameManifest } from "../src/schema";

// GameTik: Farm Fields: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "farm-field",
  gameId: "8c612874-6f4e-4edf-a2f2-a2443ccff28a",
  name: "GameTik: Farm Fields",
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
      description: "This lets viewers add wins to your game",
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
      code: "choose_weapon",
      name: "Choose Weapon",
      description: "Player can choose the weapon",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "3",
          options: [
            {
              label: "Gun",
              value: "0",
            },
            {
              label: "Riffle",
              value: "1",
            },
            {
              label: "Shotgun",
              value: "2",
            },
            {
              label: "Minigun",
              value: "3",
            },
          ],
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/changeWeapon",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "dance",
      name: "Dance",
      description: "Makes your character dance!",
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
      code: "flying_animals",
      name: "Flying Animals",
      description: "This will make all animals fly!",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/flyAnimals",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "jail_player",
      name: "Jail Player",
      description: "Sent the player to jail for set time",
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
      code: "kill_animals",
      name: "Kill Animals",
      description: "This will kill all animals in game",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/killAnimals",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "lucky_wheel",
      name: "Lucky Wheel",
      description: "Configure your wheel and let viewers spin the wheel of fortune",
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
          defaultValue: "{nickname} ",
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
      description: "When activate the multiplier spawns everything by set number",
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
      code: "random_weapon",
      name: "Random Weapon",
      description: "Gives player a random weapon!",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/randomWeapon",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "remove_jail_time",
      name: "Remove Jail Time",
      description: "This allows user to remove set time from jail",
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
      code: "remove_win",
      name: "Remove Win",
      description: "This lets viewers remove wins from your game",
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
      code: "reset_game",
      name: "Reset Game",
      description: "This will reset current game without losing a win",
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
      code: "spawn_animals",
      name: "Spawn Animals",
      description: "Call animals into the world",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Monkey",
              value: "0",
            },
            {
              label: "Bull",
              value: "1",
            },
            {
              label: "Cat",
              value: "2",
            },
            {
              label: "Chick",
              value: "3",
            },
            {
              label: "Cow",
              value: "4",
            },
            {
              label: "Crow",
              value: "5",
            },
            {
              label: "Donkey",
              value: "6",
            },
            {
              label: "Eagle",
              value: "7",
            },
            {
              label: "Elephant",
              value: "8",
            },
            {
              label: "Flamingo",
              value: "9",
            },
            {
              label: "Antelope",
              value: "10",
            },
            {
              label: "Giraffe",
              value: "11",
            },
            {
              label: "Goldfish",
              value: "12",
            },
            {
              label: "Hippo",
              value: "13",
            },
            {
              label: "Boar",
              value: "14",
            },
            {
              label: "Toucan",
              value: "15",
            },
            {
              label: "Jellyfish",
              value: "16",
            },
            {
              label: "Lion",
              value: "17",
            },
            {
              label: "Mouse",
              value: "18",
            },
            {
              label: "Octopus",
              value: "19",
            },
            {
              label: "Ostrich",
              value: "20",
            },
            {
              label: "Owl",
              value: "21",
            },
            {
              label: "Parrot",
              value: "22",
            },
            {
              label: "Penguine",
              value: "23",
            },
            {
              label: "Pig",
              value: "24",
            },
            {
              label: "Pigeon",
              value: "25",
            },
            {
              label: "Polar Bear",
              value: "26",
            },
            {
              label: "Shrimp",
              value: "27",
            },
            {
              label: "Rabbit",
              value: "28",
            },
            {
              label: "Raccoon",
              value: "29",
            },
            {
              label: "Rhino",
              value: "30",
            },
            {
              label: "Rooster",
              value: "31",
            },
            {
              label: "Fish",
              value: "32",
            },
            {
              label: "Sheep",
              value: "33",
            },
            {
              label: "Snake",
              value: "34",
            },
            {
              label: "Turtle",
              value: "35",
            },
            {
              label: "Tuna",
              value: "36",
            },
            {
              label: "Walrus",
              value: "37",
            },
            {
              label: "Whale",
              value: "38",
            },
            {
              label: "Wildebeest",
              value: "39",
            },
            {
              label: "Wolf",
              value: "40",
            },
            {
              label: "Zebra",
              value: "41",
            },
          ],
        },
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "hp",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
        {
          name: "userName",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/animals",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_random_animals",
      name: "Spawn Random Animals",
      description: "This will choose a random animal to spawn",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "hp",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "size",
          type: "number",
          defaultValue: "3",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
        {
          name: "userName",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/animalsRandom",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "wheat_completed",
      name: "Wheat Completed",
      description: "This will grow all the wheat in the field",
      category: "General",
      fields: [],
      enabled: true,
      webhookUrl: "http://localhost:5729/wheatCompleted",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
