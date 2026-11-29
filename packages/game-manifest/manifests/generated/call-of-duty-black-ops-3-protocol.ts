// This file is generated from games/call-of-duty-zombies/Black-Ops-3/protocol/events.json.
// Run `bun run generate:call-of-duty-zombies` from packages/game-manifest after editing that protocol.
// Do not hand-edit this file.
import type { Command } from "../../src/schema";

export type BlackOps3Protocol = {
  protocolVersion: number;
  targets: {
    default: "streamer" | "all";
    options: Array<{ value: "streamer" | "all"; label: string }>;
  };
  categories: Record<string, string>;
  events: Record<
    string,
    {
      category: string;
      label: string;
      description: string;
      fixedTarget?: "streamer" | "all";
      arguments?: Array<
        | {
            name: string;
            label: string;
            default: number;
            minimum: number;
            maximum: number;
            step: number;
          }
        | {
            name: string;
            label: string;
            default: number;
            options: Array<{ value: number; label: string }>;
          }
      >;
      argumentOrder?: "ascending";
      cooldownMs: number;
    }
  >;
};

export const BLACK_OPS_3_PROTOCOL = JSON.parse(
  String.raw`{
  "protocolVersion": 3,
  "targets": {
    "default": "streamer",
    "options": [
      {
        "value": "streamer",
        "label": "Streamer only"
      },
      {
        "value": "all",
        "label": "All players"
      }
    ]
  },
  "categories": {
    "powerups": "Native power-ups",
    "health": "Health and survival",
    "weapons": "Weapons and equipment",
    "perks": "Perks",
    "spawning": "Spawn events",
    "zombies": "Zombies",
    "points": "Points and rewards",
    "movement": "Movement and abilities",
    "round": "Round and map"
  },
  "events": {
    "give_max_ammo": {
      "category": "powerups",
      "label": "Give Max Ammo",
      "description": "Drop a real Max Ammo power-up on the players: the whole team gets refilled with the usual announcer and sounds.",
      "cooldownMs": 5000,
      "fixedTarget": "all"
    },
    "insta_kill": {
      "category": "powerups",
      "label": "Insta-Kill",
      "description": "Enable the native team-wide Insta-Kill power-up with its timer, sounds and HUD icon.",
      "fixedTarget": "all",
      "cooldownMs": 5000
    },
    "double_points": {
      "category": "powerups",
      "label": "Double Points",
      "description": "Enable the native team-wide Double Points power-up with its timer, sounds and HUD icon.",
      "fixedTarget": "all",
      "cooldownMs": 5000
    },
    "nuke": {
      "category": "powerups",
      "label": "Nuke",
      "description": "Trigger the native Nuke flash, sound, zombie clear and points award.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "carpenter": {
      "category": "powerups",
      "label": "Carpenter",
      "description": "Repair barriers for the whole team using the native sequence, sounds and points award.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "fire_sale": {
      "category": "powerups",
      "label": "Fire Sale",
      "description": "Start the native team-wide Fire Sale with Mystery Box effects, music and announcer.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "death_machine": {
      "category": "powerups",
      "label": "Death Machine",
      "description": "Give the selected players the native temporary minigun with its timer, sounds and HUD icon.",
      "cooldownMs": 5000
    },
    "damage_player": {
      "category": "health",
      "label": "Damage Player",
      "description": "Deal damage to the selected players. It never downs them on its own.",
      "arguments": [
        {
          "name": "amount",
          "label": "Damage",
          "default": 50,
          "minimum": 1,
          "maximum": 500,
          "step": 1
        }
      ],
      "cooldownMs": 1000
    },
    "critical_health": {
      "category": "health",
      "label": "Critical Health",
      "description": "Reduce each selected living player to exactly 1 HP without downing them.",
      "cooldownMs": 3000
    },
    "down_player": {
      "category": "health",
      "label": "Down Player",
      "description": "Down the streamer. In solo they are revived automatically after a few seconds, so the run keeps going.",
      "fixedTarget": "streamer",
      "cooldownMs": 10000
    },
    "temporary_invulnerability": {
      "category": "health",
      "label": "Temporary Invulnerability",
      "description": "Prevent damage to the selected players temporarily.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "regeneration_boost": {
      "category": "health",
      "label": "Regeneration Boost",
      "description": "Continuously restore health to the selected players for a limited time.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "health_per_second",
          "label": "Health per second",
          "default": 50,
          "minimum": 10,
          "maximum": 200,
          "step": 10
        }
      ],
      "cooldownMs": 3000
    },
    "heal_full": {
      "category": "health",
      "label": "Heal Full",
      "description": "Restore the selected living players to their current maximum health.",
      "cooldownMs": 2000
    },
    "heal_everyone": {
      "category": "health",
      "label": "Heal Everyone",
      "description": "Restore every living player to maximum health.",
      "fixedTarget": "all",
      "cooldownMs": 3000
    },
    "revive": {
      "category": "health",
      "label": "Revive",
      "description": "Immediately revive the selected downed players using native Zombies cleanup.",
      "cooldownMs": 5000
    },
    "take_current_weapon": {
      "category": "weapons",
      "label": "Take Current Weapon",
      "description": "Remove the selected players' currently held weapon.",
      "cooldownMs": 3000
    },
    "refill_current_weapon": {
      "category": "weapons",
      "label": "Refill Current Weapon Only",
      "description": "Refill only the currently held weapon's clip and reserve ammo.",
      "cooldownMs": 2000
    },
    "empty_current_weapon": {
      "category": "weapons",
      "label": "Empty Current Gun",
      "description": "Empty the magazine and reserve ammo of the gun the players are holding.",
      "cooldownMs": 3000
    },
    "force_reload": {
      "category": "weapons",
      "label": "Force Reload",
      "description": "Empty the current magazine, return its rounds to reserve and force the selected players to reload before firing.",
      "cooldownMs": 1500
    },
    "pack_current_weapon": {
      "category": "weapons",
      "label": "Pack-a-Punch Current Weapon",
      "description": "Upgrade the selected players' current weapon when that weapon supports Pack-a-Punch.",
      "cooldownMs": 5000
    },
    "repack_current_weapon": {
      "category": "weapons",
      "label": "Re-Pack Current Weapon",
      "description": "Add or reroll the alternate ammo type on an upgraded weapon where supported.",
      "cooldownMs": 5000
    },
    "give_random_pap_weapon": {
      "category": "weapons",
      "label": "Random Pack-a-Punched Weapon",
      "description": "Replace the current weapon with a random map-compatible upgraded weapon.",
      "cooldownMs": 5000
    },
    "replace_every_weapon": {
      "category": "weapons",
      "label": "Replace Every Weapon",
      "description": "Replace every primary weapon with a random map-compatible weapon.",
      "cooldownMs": 10000
    },
    "swap_weapons_between_players": {
      "category": "weapons",
      "label": "Swap Weapons Between Players",
      "description": "Swap the streamer's current weapon with another living player's current weapon.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "give_temporary_wonder_weapon": {
      "category": "weapons",
      "label": "Temporary Wonder Weapon",
      "description": "Temporarily replace the streamer's current weapon with a map-compatible wonder weapon, then restore it.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 10000
    },
    "give_grenades": {
      "category": "weapons",
      "label": "Give Grenades",
      "description": "Give the selected players a configurable number of their map's lethal grenades.",
      "arguments": [
        {
          "name": "count",
          "label": "Grenades",
          "default": 4,
          "minimum": 1,
          "maximum": 10,
          "step": 1
        }
      ],
      "cooldownMs": 2000
    },
    "give_monkey_bombs": {
      "category": "weapons",
      "label": "Give Monkey Bombs",
      "description": "Give the selected players Monkey Bombs where that equipment is available.",
      "arguments": [
        {
          "name": "count",
          "label": "Monkey Bombs",
          "default": 3,
          "minimum": 1,
          "maximum": 5,
          "step": 1
        }
      ],
      "cooldownMs": 5000
    },
    "repair_player_shield": {
      "category": "weapons",
      "label": "Repair Player Shield",
      "description": "Fully repair each selected player's shield where the map supports one.",
      "cooldownMs": 3000
    },
    "remove_equipment": {
      "category": "weapons",
      "label": "Remove Equipment",
      "description": "Remove lethal, tactical and special equipment from the selected players.",
      "cooldownMs": 5000
    },
    "give_random_item": {
      "category": "weapons",
      "label": "Give Random Item",
      "description": "Replace the streamer's current weapon with a map-compatible Mystery Box weapon.",
      "fixedTarget": "streamer",
      "cooldownMs": 5000
    },
    "remove_ammo": {
      "category": "weapons",
      "label": "Remove All Ammo",
      "description": "Empty the magazine and reserve ammo of every gun the players carry.",
      "cooldownMs": 5000
    },
    "give_random_perk": {
      "category": "perks",
      "label": "Give Random Perk",
      "description": "Give a random map-supported perk the selected player does not already own.",
      "cooldownMs": 3000
    },
    "remove_random_perk": {
      "category": "perks",
      "label": "Remove Random Perk",
      "description": "Remove one random perk currently owned by each selected player.",
      "cooldownMs": 3000
    },
    "remove_all_perks": {
      "category": "perks",
      "label": "Remove All Perks",
      "description": "Remove every perk currently owned by the selected players.",
      "cooldownMs": 5000
    },
    "give_all_perks": {
      "category": "perks",
      "label": "Give All Available Perks",
      "description": "Give every perk registered and supported by the current map.",
      "cooldownMs": 10000
    },
    "give_juggernog": {
      "category": "perks",
      "label": "Give Jugger-Nog",
      "description": "Give Jugger-Nog where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_speed_cola": {
      "category": "perks",
      "label": "Give Speed Cola",
      "description": "Give Speed Cola where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_double_tap": {
      "category": "perks",
      "label": "Give Double Tap",
      "description": "Give Double Tap II where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_quick_revive": {
      "category": "perks",
      "label": "Give Quick Revive",
      "description": "Give Quick Revive where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_stamin_up": {
      "category": "perks",
      "label": "Give Stamin-Up",
      "description": "Give Stamin-Up where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_mule_kick": {
      "category": "perks",
      "label": "Give Mule Kick",
      "description": "Give Mule Kick where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_widows_wine": {
      "category": "perks",
      "label": "Give Widow's Wine",
      "description": "Give Widow's Wine where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_deadshot": {
      "category": "perks",
      "label": "Give Deadshot Daiquiri",
      "description": "Give Deadshot Daiquiri where supported by the current map.",
      "cooldownMs": 3000
    },
    "give_electric_cherry": {
      "category": "perks",
      "label": "Give Electric Cherry",
      "description": "Give Electric Cherry only on maps where it is registered.",
      "cooldownMs": 3000
    },
    "spawn_horde": {
      "category": "spawning",
      "label": "Spawn Horde Near Streamer",
      "description": "Spawn a horde of zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 1,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_walkers": {
      "category": "spawning",
      "label": "Spawn Walkers Near Streamer",
      "description": "Spawn walking zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 1,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_runners": {
      "category": "spawning",
      "label": "Spawn Runners Near Streamer",
      "description": "Spawn running zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 1,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_sprinters": {
      "category": "spawning",
      "label": "Spawn Sprinters Near Streamer",
      "description": "Spawn sprinting zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 1,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_crawlers": {
      "category": "spawning",
      "label": "Spawn Crawlers Near Streamer",
      "description": "Spawn legless crawling zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 6,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 1,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_ambush": {
      "category": "spawning",
      "label": "Spawn Ambush Near Streamer",
      "description": "Sprinting zombies climb out of the ground in a ring all around the streamer. Each one carries the viewer's name and comes on top of the round's own zombies.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 6,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "minimum_distance",
          "label": "Distance from streamer",
          "default": 512,
          "minimum": 256,
          "maximum": 2048,
          "step": 64
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_horde_at_spawners": {
      "category": "spawning",
      "label": "Spawn Horde at Map Spawners",
      "description": "Spawn a horde through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 4,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_walkers_at_spawners": {
      "category": "spawning",
      "label": "Spawn Walkers at Map Spawners",
      "description": "Spawn walking zombies through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 4,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_runners_at_spawners": {
      "category": "spawning",
      "label": "Spawn Runners at Map Spawners",
      "description": "Spawn running zombies through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 4,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_sprinters_at_spawners": {
      "category": "spawning",
      "label": "Spawn Sprinters at Map Spawners",
      "description": "Spawn sprinting zombies through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to spawn",
          "default": 8,
          "minimum": 1,
          "maximum": 100,
          "step": 1
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 4,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_map_tier_1": {
      "category": "spawning",
      "label": "Spawn Tier 1 Threat",
      "description": "Sprinting elite zombies with double health and an orange name tag. Health scale multiplies that further.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Enemies to spawn",
          "default": 3,
          "minimum": 1,
          "maximum": 6,
          "step": 1
        },
        {
          "name": "health_percent",
          "label": "Health scale (%)",
          "default": 100,
          "minimum": 25,
          "maximum": 1000,
          "step": 25
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 1,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 10000
    },
    "spawn_map_tier_2": {
      "category": "spawning",
      "label": "Spawn Tier 2 Threat",
      "description": "The map's own mid-tier enemy at its normal strength, named after the viewer: a pack of three hellhounds for each one on maps with dogs, like Kino der Toten. Maps without one get brute zombies with five times the health instead. Health scale multiplies that further.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Enemies to spawn",
          "default": 1,
          "minimum": 1,
          "maximum": 3,
          "step": 1
        },
        {
          "name": "health_percent",
          "label": "Health scale (%)",
          "default": 100,
          "minimum": 25,
          "maximum": 1000,
          "step": 25
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 2,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 20000
    },
    "spawn_map_tier_3": {
      "category": "spawning",
      "label": "Spawn Tier 3 Boss",
      "description": "The map's own boss at its normal strength, named after the viewer: the Margwa on Shadows of Evil, the Panzersoldat on Origins. Maps without a boss get a boss zombie with twelve times the health instead. Health scale multiplies that further.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "count",
          "label": "Bosses to spawn",
          "default": 1,
          "minimum": 1,
          "maximum": 2,
          "step": 1
        },
        {
          "name": "health_percent",
          "label": "Health scale (%)",
          "default": 100,
          "minimum": 25,
          "maximum": 1000,
          "step": 25
        },
        {
          "name": "placement",
          "label": "Where they appear",
          "default": 2,
          "options": [
            {
              "value": 1,
              "label": "Rising around the streamer"
            },
            {
              "value": 2,
              "label": "In a pack next to the streamer"
            },
            {
              "value": 3,
              "label": "Behind the streamer"
            },
            {
              "value": 4,
              "label": "Through the windows (normal spawns)"
            },
            {
              "value": 5,
              "label": "At the spawns nearest the streamer"
            },
            {
              "value": 6,
              "label": "Surrounding the streamer"
            }
          ]
        }
      ],
      "cooldownMs": 30000
    },
    "cancel_pending_spawns": {
      "category": "spawning",
      "label": "Cancel Pending Spawns",
      "description": "Cancel zombies still waiting in the delivery queue without affecting zombies already alive.",
      "fixedTarget": "all",
      "cooldownMs": 1000
    },
    "kill_nearest_zombie": {
      "category": "zombies",
      "label": "Kill Nearest Zombie",
      "description": "Kill the living zombie nearest to the streamer.",
      "fixedTarget": "all",
      "cooldownMs": 1000
    },
    "kill_random_zombie": {
      "category": "zombies",
      "label": "Kill Random Zombie",
      "description": "Kill one random living zombie currently on the map.",
      "fixedTarget": "all",
      "cooldownMs": 1000
    },
    "kill_all_zombies": {
      "category": "zombies",
      "label": "Kill All Current Zombies",
      "description": "Kill every currently living standard zombie.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "damage_all_zombies": {
      "category": "zombies",
      "label": "Damage All Zombies",
      "description": "Deal configurable damage to every currently living zombie.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "amount",
          "label": "Damage",
          "default": 500,
          "minimum": 1,
          "maximum": 100000,
          "step": 1
        }
      ],
      "cooldownMs": 2000
    },
    "zombies_walk": {
      "category": "zombies",
      "label": "Set Zombies to Walk",
      "description": "Force current and newly spawned zombies to use walking speed temporarily.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "zombies_run": {
      "category": "zombies",
      "label": "Set Zombies to Run",
      "description": "Force current and newly spawned zombies to use running speed temporarily.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "zombies_sprint": {
      "category": "zombies",
      "label": "Set Zombies to Sprint",
      "description": "Force current and newly spawned zombies to use sprinting speed temporarily.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "zombies_ignore_streamer": {
      "category": "zombies",
      "label": "Zombies Ignore Streamer",
      "description": "Make zombies ignore the streamer temporarily.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "zombies_target_streamer": {
      "category": "zombies",
      "label": "Zombies Target Streamer",
      "description": "Every zombie hunts the streamer for a while, and walkers speed up to a run.",
      "fixedTarget": "streamer",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "distract_zombies": {
      "category": "zombies",
      "label": "Distract Zombies",
      "description": "Draw current zombies toward a distraction near the streamer temporarily.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "friendly_zombie": {
      "category": "zombies",
      "label": "Turn One Zombie Friendly",
      "description": "Turn the nearest zombies to your side with the Turned ammo mod effect: they sprint, glow and fight for you for a short while.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to turn",
          "default": 1,
          "minimum": 1,
          "maximum": 5,
          "step": 1
        }
      ],
      "cooldownMs": 10000
    },
    "leave_one_zombie": {
      "category": "zombies",
      "label": "Leave One Zombie Alive",
      "description": "Kill current standard zombies until only one remains.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "freeze_zombies": {
      "category": "zombies",
      "label": "Freeze Zombies",
      "description": "Stop all current and newly spawned zombies for a limited time.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "slow_zombies": {
      "category": "zombies",
      "label": "Slow Zombies",
      "description": "Slow all current and newly spawned zombies for a limited time.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "give_points": {
      "category": "points",
      "label": "Give Points",
      "description": "Add points to the streamer or every active player.",
      "arguments": [
        {
          "name": "amount",
          "label": "Amount",
          "default": 500,
          "minimum": 10,
          "maximum": 5000,
          "step": 10
        }
      ],
      "cooldownMs": 500
    },
    "take_points": {
      "category": "points",
      "label": "Take Points",
      "description": "Remove points without allowing a score below zero.",
      "arguments": [
        {
          "name": "amount",
          "label": "Amount",
          "default": 500,
          "minimum": 10,
          "maximum": 5000,
          "step": 10
        }
      ],
      "cooldownMs": 500
    },
    "bonus_points": {
      "category": "points",
      "label": "Bonus Points",
      "description": "Give a native-style bonus points reward with sound and HUD feedback.",
      "arguments": [
        {
          "name": "amount",
          "label": "Amount",
          "default": 500,
          "minimum": 100,
          "maximum": 5000,
          "step": 100
        }
      ],
      "cooldownMs": 3000
    },
    "set_points_zero": {
      "category": "points",
      "label": "Set Points to Zero",
      "description": "Set the selected players' points to zero.",
      "cooldownMs": 3000
    },
    "double_current_points": {
      "category": "points",
      "label": "Double Current Points",
      "description": "Double each selected player's current points, capped safely.",
      "cooldownMs": 3000
    },
    "halve_current_points": {
      "category": "points",
      "label": "Halve Current Points",
      "description": "Reduce each selected player's current points by half.",
      "cooldownMs": 3000
    },
    "give_points_poorest": {
      "category": "points",
      "label": "Give Points to Poorest Player",
      "description": "Give a configurable amount to the living player with the fewest points.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "amount",
          "label": "Amount",
          "default": 500,
          "minimum": 10,
          "maximum": 5000,
          "step": 10
        }
      ],
      "cooldownMs": 1000
    },
    "balance_points": {
      "category": "points",
      "label": "Balance Points Between Players",
      "description": "Redistribute the team's existing points evenly.",
      "fixedTarget": "all",
      "cooldownMs": 5000
    },
    "transfer_streamer_points": {
      "category": "points",
      "label": "Transfer Streamer's Points",
      "description": "Transfer a configurable amount from the streamer and divide it between teammates.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "amount",
          "label": "Maximum to transfer",
          "default": 500,
          "minimum": 10,
          "maximum": 5000,
          "step": 10
        }
      ],
      "cooldownMs": 3000
    },
    "random_points": {
      "category": "points",
      "label": "Random Points",
      "description": "Add a random number of points between your chosen minimum and maximum.",
      "arguments": [
        {
          "name": "minimum",
          "label": "Lowest amount",
          "default": 100,
          "minimum": 0,
          "maximum": 5000,
          "step": 10
        },
        {
          "name": "maximum",
          "label": "Highest amount",
          "default": 1000,
          "minimum": 0,
          "maximum": 5000,
          "step": 10
        }
      ],
      "argumentOrder": "ascending",
      "cooldownMs": 1000
    },
    "player_speed_fast": {
      "category": "movement",
      "label": "Fast Player",
      "description": "Increase the selected players' movement speed for a limited time.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "percent",
          "label": "Movement speed (%)",
          "default": 150,
          "minimum": 110,
          "maximum": 300,
          "step": 10
        }
      ],
      "cooldownMs": 1000
    },
    "player_speed_slow": {
      "category": "movement",
      "label": "Slow Player",
      "description": "Reduce the selected players' movement speed for a limited time.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "percent",
          "label": "Movement speed (%)",
          "default": 50,
          "minimum": 10,
          "maximum": 90,
          "step": 10
        }
      ],
      "cooldownMs": 1000
    },
    "high_jump": {
      "category": "movement",
      "label": "High Jump",
      "description": "Increase global jump height temporarily.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "percent",
          "label": "Jump height (%)",
          "default": 200,
          "minimum": 110,
          "maximum": 400,
          "step": 10
        }
      ],
      "cooldownMs": 5000
    },
    "low_jump": {
      "category": "movement",
      "label": "Low Jump",
      "description": "Reduce global jump height temporarily.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "percent",
          "label": "Jump height (%)",
          "default": 50,
          "minimum": 10,
          "maximum": 90,
          "step": 10
        }
      ],
      "cooldownMs": 5000
    },
    "low_gravity": {
      "category": "movement",
      "label": "Low Gravity",
      "description": "Reduce gravity for the selected players temporarily.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "percent",
          "label": "Gravity (%)",
          "default": 50,
          "minimum": 10,
          "maximum": 90,
          "step": 10
        }
      ],
      "cooldownMs": 5000
    },
    "disable_sprint": {
      "category": "movement",
      "label": "Disable Sprint",
      "description": "Prevent the selected players from sprinting temporarily.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "unlimited_sprint": {
      "category": "movement",
      "label": "Unlimited Sprint",
      "description": "Continuously replenish the selected players' sprint for a limited time.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "disable_jumping": {
      "category": "movement",
      "label": "Disable Jumping",
      "description": "Prevent the selected players from jumping temporarily.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "faster_reload": {
      "category": "movement",
      "label": "Faster Reload",
      "description": "Temporarily grant Speed Cola-style faster reloading and restore the previous perk state afterward.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "slower_reload": {
      "category": "movement",
      "label": "Slower Reload",
      "description": "Temporarily remove Speed Cola from affected players and restore it afterward.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "faster_weapon_switching": {
      "category": "movement",
      "label": "Faster Weapon Switching",
      "description": "Temporarily grant fast-hands weapon switching where supported by the game runtime.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 3000
    },
    "melee_damage_boost": {
      "category": "movement",
      "label": "Melee Damage Boost",
      "description": "Temporarily multiply melee damage dealt by the selected players.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        },
        {
          "name": "percent",
          "label": "Melee damage (%)",
          "default": 300,
          "minimum": 150,
          "maximum": 1000,
          "step": 50
        }
      ],
      "cooldownMs": 3000
    },
    "infinite_ammo": {
      "category": "movement",
      "label": "Temporary Infinite Ammo",
      "description": "Continuously refill gun ammunition for the selected players temporarily.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "unlimited_grenades": {
      "category": "movement",
      "label": "Temporary Unlimited Grenades",
      "description": "Continuously refill lethal and tactical equipment temporarily.",
      "arguments": [
        {
          "name": "duration",
          "label": "Duration (seconds)",
          "default": 15,
          "minimum": 5,
          "maximum": 60,
          "step": 5
        }
      ],
      "cooldownMs": 5000
    },
    "end_current_round": {
      "category": "round",
      "label": "End Current Round",
      "description": "Cancel undelivered viewer spawns, kill living zombies, and begin the next round without previous-round delivery jobs.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "add_round_zombies": {
      "category": "round",
      "label": "Add Zombies to Current Round",
      "description": "Increase the number of zombies still due in the current round.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to add",
          "default": 5,
          "minimum": 1,
          "maximum": 24,
          "step": 1
        }
      ],
      "cooldownMs": 5000
    },
    "remove_round_zombies": {
      "category": "round",
      "label": "Remove Zombies From Current Round",
      "description": "Remove a configurable number from the current round, killing active zombies first when needed.",
      "fixedTarget": "all",
      "arguments": [
        {
          "name": "count",
          "label": "Zombies to remove",
          "default": 5,
          "minimum": 1,
          "maximum": 24,
          "step": 1
        }
      ],
      "cooldownMs": 5000
    },
    "open_nearest_door": {
      "category": "round",
      "label": "Open Nearest Door / Gate",
      "description": "Open the unopened door, debris gate or airlock nearest to the streamer through its native forced-purchase trigger.",
      "fixedTarget": "streamer",
      "cooldownMs": 5000
    },
    "open_random_door": {
      "category": "round",
      "label": "Open Random Door / Gate",
      "description": "Open one random unopened door, debris gate or airlock through its native forced-purchase trigger.",
      "fixedTarget": "all",
      "cooldownMs": 5000
    },
    "open_all_doors": {
      "category": "round",
      "label": "Open All Doors / Gates",
      "description": "Open compatible doors, debris gates and airlocks through their native forced-purchase triggers.",
      "fixedTarget": "all",
      "cooldownMs": 15000
    },
    "turn_power_on": {
      "category": "round",
      "label": "Turn Power On",
      "description": "Activate the map's standard global power system where supported.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "activate_pack_a_punch": {
      "category": "round",
      "label": "Activate Pack-a-Punch",
      "description": "Enable registered Pack-a-Punch machines where supported by the map.",
      "fixedTarget": "all",
      "cooldownMs": 10000
    },
    "move_mystery_box": {
      "category": "round",
      "label": "Move Mystery Box",
      "description": "Force the active Mystery Box to move to another valid location.",
      "fixedTarget": "all",
      "cooldownMs": 15000
    },
    "free_mystery_box_spin": {
      "category": "round",
      "label": "Free Mystery Box Spin",
      "description": "Give the streamer a free map-compatible Mystery Box weapon with box-style feedback.",
      "fixedTarget": "streamer",
      "cooldownMs": 5000
    },
    "repair_all_shields": {
      "category": "round",
      "label": "Repair All Player Shields",
      "description": "Fully repair every player's shield where supported.",
      "fixedTarget": "all",
      "cooldownMs": 5000
    },
    "activate_all_traps": {
      "category": "round",
      "label": "Activate All Traps Temporarily",
      "description": "Set off every trap that is ready, paid for by the mod. Traps still need the power on.",
      "fixedTarget": "all",
      "cooldownMs": 15000
    }
  }
}`,
) as BlackOps3Protocol;

export const BLACK_OPS_3_COMMANDS = JSON.parse(
  String.raw`[
  {
    "code": "give_max_ammo",
    "name": "Give Max Ammo",
    "description": "Drop a real Max Ammo power-up on the players: the whole team gets refilled with the usual announcer and sounds.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "insta_kill",
    "name": "Insta-Kill",
    "description": "Enable the native team-wide Insta-Kill power-up with its timer, sounds and HUD icon.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "double_points",
    "name": "Double Points",
    "description": "Enable the native team-wide Double Points power-up with its timer, sounds and HUD icon.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "nuke",
    "name": "Nuke",
    "description": "Trigger the native Nuke flash, sound, zombie clear and points award.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "carpenter",
    "name": "Carpenter",
    "description": "Repair barriers for the whole team using the native sequence, sounds and points award.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "fire_sale",
    "name": "Fire Sale",
    "description": "Start the native team-wide Fire Sale with Mystery Box effects, music and announcer.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "death_machine",
    "name": "Death Machine",
    "description": "Give the selected players the native temporary minigun with its timer, sounds and HUD icon.",
    "category": "Power-Ups",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "damage_player",
    "name": "Damage Player",
    "description": "Deal damage to the selected players. It never downs them on its own.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "amount",
        "label": "Damage",
        "type": "number",
        "defaultValue": "50",
        "exampleValue": "50",
        "minimum": 1,
        "maximum": 500,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "critical_health",
    "name": "Critical Health",
    "description": "Reduce each selected living player to exactly 1 HP without downing them.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "down_player",
    "name": "Down Player",
    "description": "Down the streamer. In solo they are revived automatically after a few seconds, so the run keeps going.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "temporary_invulnerability",
    "name": "Temporary Invulnerability",
    "description": "Prevent damage to the selected players temporarily.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "regeneration_boost",
    "name": "Regeneration Boost",
    "description": "Continuously restore health to the selected players for a limited time.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "health_per_second",
        "label": "Health per second",
        "type": "number",
        "defaultValue": "50",
        "exampleValue": "50",
        "minimum": 10,
        "maximum": 200,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "heal_full",
    "name": "Heal Full",
    "description": "Restore the selected living players to their current maximum health.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "heal_everyone",
    "name": "Heal Everyone",
    "description": "Restore every living player to maximum health.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "revive",
    "name": "Revive",
    "description": "Immediately revive the selected downed players using native Zombies cleanup.",
    "category": "Health & Survival",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "take_current_weapon",
    "name": "Take Current Weapon",
    "description": "Remove the selected players' currently held weapon.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "refill_current_weapon",
    "name": "Refill Current Weapon Only",
    "description": "Refill only the currently held weapon's clip and reserve ammo.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "empty_current_weapon",
    "name": "Empty Current Gun",
    "description": "Empty the magazine and reserve ammo of the gun the players are holding.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "force_reload",
    "name": "Force Reload",
    "description": "Empty the current magazine, return its rounds to reserve and force the selected players to reload before firing.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "pack_current_weapon",
    "name": "Pack-a-Punch Current Weapon",
    "description": "Upgrade the selected players' current weapon when that weapon supports Pack-a-Punch.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "repack_current_weapon",
    "name": "Re-Pack Current Weapon",
    "description": "Add or reroll the alternate ammo type on an upgraded weapon where supported.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_random_pap_weapon",
    "name": "Random Pack-a-Punched Weapon",
    "description": "Replace the current weapon with a random map-compatible upgraded weapon.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "replace_every_weapon",
    "name": "Replace Every Weapon",
    "description": "Replace every primary weapon with a random map-compatible weapon.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "swap_weapons_between_players",
    "name": "Swap Weapons Between Players",
    "description": "Swap the streamer's current weapon with another living player's current weapon.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_temporary_wonder_weapon",
    "name": "Temporary Wonder Weapon",
    "description": "Temporarily replace the streamer's current weapon with a map-compatible wonder weapon, then restore it.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_grenades",
    "name": "Give Grenades",
    "description": "Give the selected players a configurable number of their map's lethal grenades.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "count",
        "label": "Grenades",
        "type": "number",
        "defaultValue": "4",
        "exampleValue": "4",
        "minimum": 1,
        "maximum": 10,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_monkey_bombs",
    "name": "Give Monkey Bombs",
    "description": "Give the selected players Monkey Bombs where that equipment is available.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "count",
        "label": "Monkey Bombs",
        "type": "number",
        "defaultValue": "3",
        "exampleValue": "3",
        "minimum": 1,
        "maximum": 5,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "repair_player_shield",
    "name": "Repair Player Shield",
    "description": "Fully repair each selected player's shield where the map supports one.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "remove_equipment",
    "name": "Remove Equipment",
    "description": "Remove lethal, tactical and special equipment from the selected players.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_random_item",
    "name": "Give Random Item",
    "description": "Replace the streamer's current weapon with a map-compatible Mystery Box weapon.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "remove_ammo",
    "name": "Remove All Ammo",
    "description": "Empty the magazine and reserve ammo of every gun the players carry.",
    "category": "Weapons & Equipment",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_random_perk",
    "name": "Give Random Perk",
    "description": "Give a random map-supported perk the selected player does not already own.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "remove_random_perk",
    "name": "Remove Random Perk",
    "description": "Remove one random perk currently owned by each selected player.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "remove_all_perks",
    "name": "Remove All Perks",
    "description": "Remove every perk currently owned by the selected players.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_all_perks",
    "name": "Give All Available Perks",
    "description": "Give every perk registered and supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_juggernog",
    "name": "Give Jugger-Nog",
    "description": "Give Jugger-Nog where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_speed_cola",
    "name": "Give Speed Cola",
    "description": "Give Speed Cola where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_double_tap",
    "name": "Give Double Tap",
    "description": "Give Double Tap II where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_quick_revive",
    "name": "Give Quick Revive",
    "description": "Give Quick Revive where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_stamin_up",
    "name": "Give Stamin-Up",
    "description": "Give Stamin-Up where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_mule_kick",
    "name": "Give Mule Kick",
    "description": "Give Mule Kick where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_widows_wine",
    "name": "Give Widow's Wine",
    "description": "Give Widow's Wine where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_deadshot",
    "name": "Give Deadshot Daiquiri",
    "description": "Give Deadshot Daiquiri where supported by the current map.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_electric_cherry",
    "name": "Give Electric Cherry",
    "description": "Give Electric Cherry only on maps where it is registered.",
    "category": "Perks",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_horde",
    "name": "Spawn Horde Near Streamer",
    "description": "Spawn a horde of zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "1",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_walkers",
    "name": "Spawn Walkers Near Streamer",
    "description": "Spawn walking zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "1",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_runners",
    "name": "Spawn Runners Near Streamer",
    "description": "Spawn running zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "1",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_sprinters",
    "name": "Spawn Sprinters Near Streamer",
    "description": "Spawn sprinting zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "1",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_crawlers",
    "name": "Spawn Crawlers Near Streamer",
    "description": "Spawn legless crawling zombies. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "6",
        "exampleValue": "6",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "1",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_ambush",
    "name": "Spawn Ambush Near Streamer",
    "description": "Sprinting zombies climb out of the ground in a ring all around the streamer. Each one carries the viewer's name and comes on top of the round's own zombies.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "6",
        "exampleValue": "6",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "minimum_distance",
        "label": "Distance from streamer",
        "type": "number",
        "defaultValue": "512",
        "exampleValue": "512",
        "minimum": 256,
        "maximum": 2048,
        "step": 64,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_horde_at_spawners",
    "name": "Spawn Horde at Map Spawners",
    "description": "Spawn a horde through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "4",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_walkers_at_spawners",
    "name": "Spawn Walkers at Map Spawners",
    "description": "Spawn walking zombies through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "4",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_runners_at_spawners",
    "name": "Spawn Runners at Map Spawners",
    "description": "Spawn running zombies through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "4",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_sprinters_at_spawners",
    "name": "Spawn Sprinters at Map Spawners",
    "description": "Spawn sprinting zombies through the map's normal windows and barriers. Each one carries the viewer's name, they come on top of the round's own zombies, and the round can't end until they're all dead. Any that don't fit yet arrive as soon as there's room.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to spawn",
        "type": "number",
        "defaultValue": "8",
        "exampleValue": "8",
        "minimum": 1,
        "maximum": 100,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "4",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_map_tier_1",
    "name": "Spawn Tier 1 Threat",
    "description": "Sprinting elite zombies with double health and an orange name tag. Health scale multiplies that further.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Enemies to spawn",
        "type": "number",
        "defaultValue": "3",
        "exampleValue": "3",
        "minimum": 1,
        "maximum": 6,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "health_percent",
        "label": "Health scale (%)",
        "type": "number",
        "defaultValue": "100",
        "exampleValue": "100",
        "minimum": 25,
        "maximum": 1000,
        "step": 25,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "1",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_map_tier_2",
    "name": "Spawn Tier 2 Threat",
    "description": "The map's own mid-tier enemy at its normal strength, named after the viewer: a pack of three hellhounds for each one on maps with dogs, like Kino der Toten. Maps without one get brute zombies with five times the health instead. Health scale multiplies that further.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Enemies to spawn",
        "type": "number",
        "defaultValue": "1",
        "exampleValue": "1",
        "minimum": 1,
        "maximum": 3,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "health_percent",
        "label": "Health scale (%)",
        "type": "number",
        "defaultValue": "100",
        "exampleValue": "100",
        "minimum": 25,
        "maximum": 1000,
        "step": 25,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "2",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "spawn_map_tier_3",
    "name": "Spawn Tier 3 Boss",
    "description": "The map's own boss at its normal strength, named after the viewer: the Margwa on Shadows of Evil, the Panzersoldat on Origins. Maps without a boss get a boss zombie with twelve times the health instead. Health scale multiplies that further.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "count",
        "label": "Bosses to spawn",
        "type": "number",
        "defaultValue": "1",
        "exampleValue": "1",
        "minimum": 1,
        "maximum": 2,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "health_percent",
        "label": "Health scale (%)",
        "type": "number",
        "defaultValue": "100",
        "exampleValue": "100",
        "minimum": 25,
        "maximum": 1000,
        "step": 25,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "placement",
        "label": "Where they appear",
        "type": "select",
        "defaultValue": "2",
        "options": [
          {
            "label": "Rising around the streamer",
            "value": "1"
          },
          {
            "label": "In a pack next to the streamer",
            "value": "2"
          },
          {
            "label": "Behind the streamer",
            "value": "3"
          },
          {
            "label": "Through the windows (normal spawns)",
            "value": "4"
          },
          {
            "label": "At the spawns nearest the streamer",
            "value": "5"
          },
          {
            "label": "Surrounding the streamer",
            "value": "6"
          }
        ],
        "ui": {
          "control": "select"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "cancel_pending_spawns",
    "name": "Cancel Pending Spawns",
    "description": "Cancel zombies still waiting in the delivery queue without affecting zombies already alive.",
    "category": "Zombie Spawns & Bosses",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "kill_nearest_zombie",
    "name": "Kill Nearest Zombie",
    "description": "Kill the living zombie nearest to the streamer.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "kill_random_zombie",
    "name": "Kill Random Zombie",
    "description": "Kill one random living zombie currently on the map.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "kill_all_zombies",
    "name": "Kill All Current Zombies",
    "description": "Kill every currently living standard zombie.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "damage_all_zombies",
    "name": "Damage All Zombies",
    "description": "Deal configurable damage to every currently living zombie.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "amount",
        "label": "Damage",
        "type": "number",
        "defaultValue": "500",
        "exampleValue": "500",
        "minimum": 1,
        "maximum": 100000,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "zombies_walk",
    "name": "Set Zombies to Walk",
    "description": "Force current and newly spawned zombies to use walking speed temporarily.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "zombies_run",
    "name": "Set Zombies to Run",
    "description": "Force current and newly spawned zombies to use running speed temporarily.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "zombies_sprint",
    "name": "Set Zombies to Sprint",
    "description": "Force current and newly spawned zombies to use sprinting speed temporarily.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "zombies_ignore_streamer",
    "name": "Zombies Ignore Streamer",
    "description": "Make zombies ignore the streamer temporarily.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "zombies_target_streamer",
    "name": "Zombies Target Streamer",
    "description": "Every zombie hunts the streamer for a while, and walkers speed up to a run.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "distract_zombies",
    "name": "Distract Zombies",
    "description": "Draw current zombies toward a distraction near the streamer temporarily.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "friendly_zombie",
    "name": "Turn One Zombie Friendly",
    "description": "Turn the nearest zombies to your side with the Turned ammo mod effect: they sprint, glow and fight for you for a short while.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to turn",
        "type": "number",
        "defaultValue": "1",
        "exampleValue": "1",
        "minimum": 1,
        "maximum": 5,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "leave_one_zombie",
    "name": "Leave One Zombie Alive",
    "description": "Kill current standard zombies until only one remains.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "freeze_zombies",
    "name": "Freeze Zombies",
    "description": "Stop all current and newly spawned zombies for a limited time.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "slow_zombies",
    "name": "Slow Zombies",
    "description": "Slow all current and newly spawned zombies for a limited time.",
    "category": "Zombie Control",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_points",
    "name": "Give Points",
    "description": "Add points to the streamer or every active player.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "amount",
        "label": "Amount",
        "type": "number",
        "defaultValue": "500",
        "exampleValue": "500",
        "minimum": 10,
        "maximum": 5000,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "take_points",
    "name": "Take Points",
    "description": "Remove points without allowing a score below zero.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "amount",
        "label": "Amount",
        "type": "number",
        "defaultValue": "500",
        "exampleValue": "500",
        "minimum": 10,
        "maximum": 5000,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "bonus_points",
    "name": "Bonus Points",
    "description": "Give a native-style bonus points reward with sound and HUD feedback.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "amount",
        "label": "Amount",
        "type": "number",
        "defaultValue": "500",
        "exampleValue": "500",
        "minimum": 100,
        "maximum": 5000,
        "step": 100,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "set_points_zero",
    "name": "Set Points to Zero",
    "description": "Set the selected players' points to zero.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "double_current_points",
    "name": "Double Current Points",
    "description": "Double each selected player's current points, capped safely.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "halve_current_points",
    "name": "Halve Current Points",
    "description": "Reduce each selected player's current points by half.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "give_points_poorest",
    "name": "Give Points to Poorest Player",
    "description": "Give a configurable amount to the living player with the fewest points.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "amount",
        "label": "Amount",
        "type": "number",
        "defaultValue": "500",
        "exampleValue": "500",
        "minimum": 10,
        "maximum": 5000,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "balance_points",
    "name": "Balance Points Between Players",
    "description": "Redistribute the team's existing points evenly.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "transfer_streamer_points",
    "name": "Transfer Streamer's Points",
    "description": "Transfer a configurable amount from the streamer and divide it between teammates.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "amount",
        "label": "Maximum to transfer",
        "type": "number",
        "defaultValue": "500",
        "exampleValue": "500",
        "minimum": 10,
        "maximum": 5000,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "random_points",
    "name": "Random Points",
    "description": "Add a random number of points between your chosen minimum and maximum.",
    "category": "Points & Rewards",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "minimum",
        "label": "Lowest amount",
        "type": "number",
        "defaultValue": "100",
        "exampleValue": "100",
        "minimum": 0,
        "maximum": 5000,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "maximum",
        "label": "Highest amount",
        "type": "number",
        "defaultValue": "1000",
        "exampleValue": "1000",
        "minimum": 0,
        "maximum": 5000,
        "step": 10,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "player_speed_fast",
    "name": "Fast Player",
    "description": "Increase the selected players' movement speed for a limited time.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "percent",
        "label": "Movement speed (%)",
        "type": "number",
        "defaultValue": "150",
        "exampleValue": "150",
        "minimum": 110,
        "maximum": 300,
        "step": 10,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "player_speed_slow",
    "name": "Slow Player",
    "description": "Reduce the selected players' movement speed for a limited time.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "percent",
        "label": "Movement speed (%)",
        "type": "number",
        "defaultValue": "50",
        "exampleValue": "50",
        "minimum": 10,
        "maximum": 90,
        "step": 10,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "high_jump",
    "name": "High Jump",
    "description": "Increase global jump height temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "percent",
        "label": "Jump height (%)",
        "type": "number",
        "defaultValue": "200",
        "exampleValue": "200",
        "minimum": 110,
        "maximum": 400,
        "step": 10,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "low_jump",
    "name": "Low Jump",
    "description": "Reduce global jump height temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "percent",
        "label": "Jump height (%)",
        "type": "number",
        "defaultValue": "50",
        "exampleValue": "50",
        "minimum": 10,
        "maximum": 90,
        "step": 10,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "low_gravity",
    "name": "Low Gravity",
    "description": "Reduce gravity for the selected players temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "percent",
        "label": "Gravity (%)",
        "type": "number",
        "defaultValue": "50",
        "exampleValue": "50",
        "minimum": 10,
        "maximum": 90,
        "step": 10,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "disable_sprint",
    "name": "Disable Sprint",
    "description": "Prevent the selected players from sprinting temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "unlimited_sprint",
    "name": "Unlimited Sprint",
    "description": "Continuously replenish the selected players' sprint for a limited time.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "disable_jumping",
    "name": "Disable Jumping",
    "description": "Prevent the selected players from jumping temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "faster_reload",
    "name": "Faster Reload",
    "description": "Temporarily grant Speed Cola-style faster reloading and restore the previous perk state afterward.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "slower_reload",
    "name": "Slower Reload",
    "description": "Temporarily remove Speed Cola from affected players and restore it afterward.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "faster_weapon_switching",
    "name": "Faster Weapon Switching",
    "description": "Temporarily grant fast-hands weapon switching where supported by the game runtime.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "melee_damage_boost",
    "name": "Melee Damage Boost",
    "description": "Temporarily multiply melee damage dealt by the selected players.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "percent",
        "label": "Melee damage (%)",
        "type": "number",
        "defaultValue": "300",
        "exampleValue": "300",
        "minimum": 150,
        "maximum": 1000,
        "step": 50,
        "ui": {
          "control": "slider",
          "suffix": "%"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "infinite_ammo",
    "name": "Temporary Infinite Ammo",
    "description": "Continuously refill gun ammunition for the selected players temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "unlimited_grenades",
    "name": "Temporary Unlimited Grenades",
    "description": "Continuously refill lethal and tactical equipment temporarily.",
    "category": "Movement & Abilities",
    "fields": [
      {
        "name": "target",
        "label": "Players",
        "type": "select",
        "defaultValue": "streamer",
        "options": [
          {
            "value": "streamer",
            "label": "Streamer only"
          },
          {
            "value": "all",
            "label": "All players"
          }
        ]
      },
      {
        "name": "duration",
        "label": "Duration (seconds)",
        "type": "number",
        "defaultValue": "15",
        "exampleValue": "15",
        "minimum": 5,
        "maximum": 60,
        "step": 5,
        "ui": {
          "control": "slider",
          "suffix": "seconds"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "end_current_round",
    "name": "End Current Round",
    "description": "Cancel undelivered viewer spawns, kill living zombies, and begin the next round without previous-round delivery jobs.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "add_round_zombies",
    "name": "Add Zombies to Current Round",
    "description": "Increase the number of zombies still due in the current round.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to add",
        "type": "number",
        "defaultValue": "5",
        "exampleValue": "5",
        "minimum": 1,
        "maximum": 24,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "remove_round_zombies",
    "name": "Remove Zombies From Current Round",
    "description": "Remove a configurable number from the current round, killing active zombies first when needed.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "count",
        "label": "Zombies to remove",
        "type": "number",
        "defaultValue": "5",
        "exampleValue": "5",
        "minimum": 1,
        "maximum": 24,
        "step": 1,
        "ui": {
          "control": "slider"
        }
      },
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "open_nearest_door",
    "name": "Open Nearest Door / Gate",
    "description": "Open the unopened door, debris gate or airlock nearest to the streamer through its native forced-purchase trigger.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "open_random_door",
    "name": "Open Random Door / Gate",
    "description": "Open one random unopened door, debris gate or airlock through its native forced-purchase trigger.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "open_all_doors",
    "name": "Open All Doors / Gates",
    "description": "Open compatible doors, debris gates and airlocks through their native forced-purchase triggers.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "turn_power_on",
    "name": "Turn Power On",
    "description": "Activate the map's standard global power system where supported.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "activate_pack_a_punch",
    "name": "Activate Pack-a-Punch",
    "description": "Enable registered Pack-a-Punch machines where supported by the map.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "move_mystery_box",
    "name": "Move Mystery Box",
    "description": "Force the active Mystery Box to move to another valid location.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "free_mystery_box_spin",
    "name": "Free Mystery Box Spin",
    "description": "Give the streamer a free map-compatible Mystery Box weapon with box-style feedback.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "repair_all_shields",
    "name": "Repair All Player Shields",
    "description": "Fully repair every player's shield where supported.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  },
  {
    "code": "activate_all_traps",
    "name": "Activate All Traps Temporarily",
    "description": "Set off every trap that is ready, paid for by the mod. Traps still need the power on.",
    "category": "Rounds & Map",
    "fields": [
      {
        "name": "viewer",
        "label": "Viewer attribution",
        "type": "select",
        "defaultValue": "{nickname}",
        "exampleValue": "TestViewer",
        "options": [
          {
            "label": "Display name",
            "value": "{nickname}"
          },
          {
            "label": "@username",
            "value": "@{username}"
          },
          {
            "label": "Hidden",
            "value": "hidden"
          }
        ],
        "ui": {
          "control": "segmented"
        }
      }
    ],
    "enabled": true,
    "verify": {
      "kind": "handler-ok"
    }
  }
]`,
) as Command[];
