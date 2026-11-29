import type { GameManifest } from "../src/schema";

// GameTik: Interactive Shooter: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "interactive-shooter",
  gameId: "0aaf7f3a-5f03-4110-9b2e-c19fc10ab1bc",
  name: "GameTik: Interactive Shooter",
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
      code: "add_hp",
      name: "Add HP",
      description: "Add HP to the player",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/addHp",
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
      code: "change_weapon",
      name: "Change Weapon",
      description: "Change the weapon with id",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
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
      code: "damage_monster_meteor",
      name: "Damage Monster Meteor",
      description: "Define the damage for every monster in the map",
      category: "General",
      fields: [
        {
          name: "damage",
          type: "number",
          defaultValue: "50",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/damageMonstersMeteor",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "dance",
      name: "Dance",
      description: "Causes the player to start dancing",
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
      description: "Define the time during the player is in jail",
      category: "General",
      fields: [
        {
          name: "time",
          type: "number",
          defaultValue: "30",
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
      code: "lucky_wheel",
      name: "Lucky Wheel",
      description: "Trigger the built in lucky wheel feature",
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
      description: "Change the weapon randomly",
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
      code: "remove_hp",
      name: "Remove HP",
      description: "Remove HP to the player",
      category: "General",
      fields: [
        {
          name: "quantity",
          type: "number",
          defaultValue: "10",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/removeHp",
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
      description: "A shield protects you from monster's damage",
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
    {
      code: "spawn_boss",
      name: "Spawn Boss",
      description: "This will spawn a boss in game",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Cyber Wolf",
              value: "0",
            },
            {
              label: "Hydra",
              value: "1",
            },
            {
              label: "Cyber Dragon",
              value: "2",
            },
          ],
        },
        {
          name: "hp",
          type: "number",
          defaultValue: "50",
        },
        {
          name: "damage",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnBoss",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_monster_melee",
      name: "Spawn Monster Melee",
      description: "This will spawn a melee monster in game",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Shadow Beholder",
              value: "0",
            },
            {
              label: "Cyclops Slime",
              value: "1",
            },
            {
              label: "Goblin Warlord",
              value: "2",
            },
            {
              label: "Dark Mage",
              value: "3",
            },
            {
              label: "Golem",
              value: "4",
            },
            {
              label: "Fire Demon",
              value: "5",
            },
            {
              label: "Magma Scorpion",
              value: "6",
            },
            {
              label: "Skeleton Warrior",
              value: "7",
            },
            {
              label: "Shadow Spider",
              value: "8",
            },
            {
              label: "Evil Treant",
              value: "9",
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
          name: "damage",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "size",
          type: "number",
          defaultValue: "3",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnMonsterMelee",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_monster_range",
      name: "Spawn Monster Range",
      description: "This will spawn a range monster in game",
      category: "General",
      fields: [
        {
          name: "id",
          type: "select",
          defaultValue: "0",
          options: [
            {
              label: "Alien Mecha",
              value: "0",
            },
            {
              label: "Ghost Angel",
              value: "1",
            },
            {
              label: "Piranha Plant",
              value: "2",
            },
            {
              label: "Ice Dragon",
              value: "3",
            },
            {
              label: "Dino",
              value: "4",
            },
            {
              label: "Demon",
              value: "5",
            },
            {
              label: "Cyber Mecha",
              value: "6",
            },
            {
              label: "Spiked Worm",
              value: "7",
            },
            {
              label: "Queen Bee",
              value: "8",
            },
            {
              label: "Alien Jellyfish",
              value: "9",
            },
          ],
        },
        {
          name: "hp",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "damage",
          type: "number",
          defaultValue: "1",
        },
        {
          name: "size",
          type: "number",
          defaultValue: "3",
        },
        {
          name: "speed",
          type: "number",
          defaultValue: "10",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "180",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnMonsterRange",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "spawn_random_boss",
      name: "Spawn Random Boss",
      description: "This will spawn a random boss in game",
      category: "General",
      fields: [
        {
          name: "hp",
          type: "number",
          defaultValue: "50",
        },
        {
          name: "damage",
          type: "number",
          defaultValue: "5",
        },
        {
          name: "maxTime",
          type: "number",
          defaultValue: "360",
        },
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/spawnRandomBoss",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
