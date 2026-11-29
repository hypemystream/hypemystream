import type { GameManifest } from "../../src/schema";

type ManifestCommand = GameManifest["commands"][number];

/**
 * The full stock ChaosMod V effect catalog as passthrough commands - one per
 * effect, code = the raw ChaosMod effect id, forwarded verbatim to the
 * ChaosMod bridge (never present in any SKU's C++ source). Pinned to the
 * ChaosMod build both GTA SKUs target (engineConfig.runtimes.chaosModV tag
 * 2.2.1 + games/gta/Chaos-Mode/signatures/active.json) - bump those together
 * with any catalog change via tools/update-signatures.
 *
 * Chaos Mode spreads these verbatim (they ARE its command surface, with
 * their own per-effect categories). Other GTA SKUs that expose the catalog
 * as a secondary tier should use chaosModCatalogCommands() instead.
 *
 * Presentation (what streamers scan when mapping gifts) - codes NEVER change,
 * mappings reference them:
 * - Categories are streamer-facing groups, not ChaosMod's folders. Array order
 *   is the group order: the reflector ranks categories by first appearance
 *   (game_command_categories.sort_order). Inside a group the API lists by
 *   code; the array order (most streamer-fun first) only shows in the dev
 *   manifest-first loop.
 * - Descriptions say what the viewer sees happen. Trailing tags: "Ends the
 *   round." for effects that kill the player (outright or on failure), and
 *   "Shares a slot with other <x> effects — waits its turn." for effects with
 *   a non-None upstream EffectCategory (Shader, Timecycle, Camera, Gravity,
 *   TrafficColor, Pitch, Movement): the plugin queues a conflicting effect
 *   until the running one ends.
 * - enabled: false hides effects that cannot work through our bridge: the
 *   meta_timerspeed_* and meta_spawn_multiple_effects effects modify
 *   ChaosMod's own effect timer, which our plugin disables; meta_nochaos and
 *   meta_hide_chaos_ui would wipe/hide every other viewer's effects. They stay
 *   in the catalog (rows kept, the reflector syncs `enabled`).
 */
export const chaosModEffectCommands: ManifestCommand[] = [
  {
    code: "spawn_grieferjesus",
    name: "Spawn Griefer Jesus",
    description: "Jesus shows up with a railgun and hunts you down.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_grieferjesus2",
    name: "Spawn Extreme Griefer Jesus",
    description: "An invincible Jesus with a jetpack and railgun hunts you across the map.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_killerclowns",
    name: "Killer Clowns",
    description: "Armed clowns keep spawning around you and attack.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "zombies",
    name: "Explosive Zombies",
    description: "Zombies chase you and blow up when they reach you.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawn_juggernaut",
    name: "Spawn Juggernaut",
    description: "A heavily armored juggernaut with a minigun spawns and attacks.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_jamesbond",
    name: "Spawn Deadly Agent",
    description: "A deadly secret agent in a sports car comes after you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_angryalien",
    name: "Spawn Angry Alien",
    description: "An alien with a ray gun spawns and attacks you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_angry_chimp",
    name: "Spawn Angry Chimp",
    description: "An angry armed chimp spawns and attacks you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_angryjimmy",
    name: "Spawn Jealous Jimmy",
    description: "A jealous Jimmy spawns and attacks you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawnballasquad",
    name: "Spawn Balla Squad",
    description: "A squad of armed Ballas gang members spawns and attacks.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawn_biker",
    name: "Spawn Biker",
    description: "An armed biker spawns and attacks you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawn_space_ranger",
    name: "Spawn Space Ranger",
    description: "A Space Ranger with a ray gun spawns and attacks you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawnimrage",
    name: "Spawn Impotent Rage",
    description: "Impotent Rage, the superhero, spawns and fights you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawn_quarreling_couple",
    name: "Spawn Quarreling Couple",
    description: "An arguing couple spawns nearby and turns on you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawnrandomhostile",
    name: "Spawn Random Enemy",
    description: "A random armed enemy spawns and attacks you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_mercenaries",
    name: "Mercenaries",
    description: "A helicopter of mercenaries hunts you down.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_hotcougars",
    name: "Hot Cougars In Your Area",
    description: "Women in their forties spawn nearby and attack you.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_news_team",
    name: "News Team",
    description:
      "A news team in a helicopter shows up to film you. Shares a slot with other camera effects — waits its turn.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_roasting",
    name: "Get Roasted",
    description: "Lamar spawns next to you and roasts you.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_compbrad",
    name: "Spawn Companion Brad",
    description: "Brad joins you as an armed companion.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_chimp",
    name: "Spawn Companion Chimp",
    description: "An armed chimp joins you as a companion.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_chop",
    name: "Spawn Companion Doggo",
    description: "A dog joins you as a companion.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_comprnd",
    name: "Spawn Random Companion",
    description: "A random armed companion joins you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawndancingapes",
    name: "Spawn Dance Troupe",
    description: "A troupe of dancing apes spawns around you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_spawnfancats",
    name: "Spawn Fan Cats",
    description: "A group of adoring cat fans spawns around you.",
    category: "Enemies & Allies",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_witness_protection",
    name: "Witness Protection",
    description: "Floating bodyguards surround and protect you.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_clone_on_death",
    name: "Resurrection Day",
    description: "Every ped or vehicle that dies comes back as a clone.",
    category: "Enemies & Allies",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_attackplayer",
    name: "All Peds Attack Player",
    description: "Every ped nearby turns hostile and attacks you.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_riot",
    name: "Peds Riot",
    description: "Peds start fighting each other in the streets.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_cops",
    name: "All Peds Are Cops",
    description: "Every ped nearby becomes a cop.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_explosive",
    name: "Explosive Peds",
    description: "Peds explode when they die.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_driveby",
    name: "Peds Drive-By Player",
    description: "Drivers nearby pull out guns and shoot at you as they pass.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_ragdoll",
    name: "Ragdoll Everyone",
    description: "Every ped nearby, you included, falls over.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_launchnearby",
    name: "Launch All Nearby Peds Up",
    description: "Every ped nearby is launched into the sky.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_obliterate",
    name: "Obliterate All Nearby Peds",
    description: "Every ped nearby explodes.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_ignite",
    name: "Ignite All Nearby Peds",
    description: "Every ped nearby catches fire.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_revive",
    name: "Revive Dead Peds",
    description: "Dead peds nearby come back to life.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_famous",
    name: "You Are Famous",
    description: "Peds swarm around you like you're a celebrity.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_dance",
    name: "In The Hood",
    description: "Everyone nearby starts dancing.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_hands_up",
    name: "Hands Up!",
    description: "Everyone nearby puts their hands up.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_stop_stare",
    name: "Stop and Stare",
    description: "Everyone stops what they're doing and stares at you.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_flee",
    name: "All Nearby Peds Are Fleeing",
    description: "Every ped nearby runs away in panic.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_frozen",
    name: "Peds Are Brainless",
    description: "Peds stand still and stop reacting to anything.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_blind",
    name: "Blind Peds",
    description: "Peds can't see you.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_invincible",
    name: "Everyone Is Invincible",
    description: "Every ped can't be killed, you included.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_ghost",
    name: "Everyone Is A Ghost",
    description: "Every ped turns invisible, you included.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_headless",
    name: "Mannequins",
    description: "Every ped loses their head.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_toast",
    name: "You're Toast",
    description: "Every ped's head becomes a slice of toast.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_prop_hunt",
    name: "Prop Hunt",
    description: "Peds are disguised as random props.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_give_props",
    name: "Give Everyone A Random Prop",
    description: "Every ped is stuck holding a random prop.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_flip",
    name: "Spinning Peds",
    description: "Every ped nearby spins in circles.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_slidy",
    name: "Slidy Peds",
    description: "Peds keep jumping around.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_slippery_peds",
    name: "Can't Tie My Shoes",
    description: "Peds trip and fall over when they run.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_sensitivetouch",
    name: "Sensitive Touch",
    description: "Peds fall over at the slightest touch.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_2x_animation_speed",
    name: "2x Animation Speed",
    description: "Everyone moves in fast-forward.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "peds_bloody",
    name: "Everyone Is Bloody",
    description: "Every ped nearby is covered in blood.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_exit",
    name: "Everyone Exits Their Vehicles",
    description: "Everyone, you included, gets out of their vehicle.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_intorandomvehs",
    name: "Set Everyone Into Random Vehicles",
    description: "Every ped nearby, you included, is put in a random vehicle.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_tprandompeds",
    name: "Teleport Random Peds Into Current Vehicle",
    description: "Random peds teleport into your vehicle.",
    category: "Peds",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_drive_backwards",
    name: "Peds Drive Backwards",
    description: "All drivers drive in reverse.",
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_not_menendez",
    name: "Not Menendez!",
    description: 'Every ped that dies yells "Not Menendez!"',
    category: "Peds",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_suicide",
    name: "Suicide",
    description: "Your character instantly drops dead. Ends the round.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_pacifist",
    name: "Pacifist",
    description: "Kill anyone and you die. Ends the round.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_simeonsays",
    name: "Simeon Says",
    description: "Follow Simeon's commands or die. Ends the round.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_hacking",
    name: "Realistic Hacking",
    description: "A hacking minigame pops up; fail it and you die. Ends the round.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_ohko",
    name: "One Hit KO",
    description: "Everyone dies in one hit, you included.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_ignite",
    name: "Ignite Player",
    description: "You catch fire, or your vehicle is wrecked if you're driving.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_ragdoll",
    name: "Ragdoll",
    description: "You fall over like a ragdoll.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_fling_player",
    name: "Fling Player",
    description: "You get flung in a random direction.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_upupaway",
    name: "Launch Player Up",
    description: "You get launched into the sky.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_rocket",
    name: "Rocket Man",
    description: "You blast off into the sky like a rocket.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_kickflip",
    name: "Kickflip",
    description: "You, or your vehicle, do a kickflip.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_drunk",
    name: "Drunk",
    description: "You stumble around drunk with blurry vision.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tired",
    name: "I'm So Tired",
    description: "You keep blacking out like you're falling asleep.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_keeprunning",
    name: "Help My W Key Is Stuck",
    description: "You can't stop running forward.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_break",
    name: "Autopilot",
    description: "Your character runs or drives on autopilot.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_jump_jump",
    name: "Jump! Jump!",
    description: "You keep jumping on your own.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_nosprint",
    name: "No Sprint & No Jump",
    description: "You can't sprint or jump. Shares a slot with other movement speed effects — waits its turn.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_movementx05",
    name: "0.5x Movement Speed",
    description: "You move at half speed. Shares a slot with other movement speed effects — waits its turn.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_movementx5",
    name: "5x Movement Speed",
    description: "You move five times faster. Shares a slot with other movement speed effects — waits its turn.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_movementx10",
    name: "10x Movement Speed",
    description: "You move ten times faster. Shares a slot with other movement speed effects — waits its turn.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_superrun",
    name: "Super Run & Super Jump",
    description:
      "You run super fast and jump super high. Shares a slot with other movement speed effects — waits its turn.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_walkonwater",
    name: "Walk On Water",
    description: "You can walk on water.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_invincible",
    name: "Invincibility",
    description: "You can't take damage.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_heal",
    name: "HESOYAM",
    description: "Your health, armor and vehicle are fully restored.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_ragdollondmg",
    name: "Player Ragdolls When Shot",
    description: "You fall over whenever you're shot.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_noragdoll",
    name: "No Ragdoll",
    description: "You never fall over, no matter what hits you.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_clone",
    name: "Clone Player",
    description: "A clone of you spawns as your companion.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_fakedeath",
    name: "Fake Death",
    description: "You seem to die, then wake up like nothing happened.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_randclothes",
    name: "Randomize Player Clothes",
    description: "You get a random outfit.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "poorboi",
    name: "Poor Boy",
    description: "You lose all your weapons.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_nospecial",
    name: "No Special Ability",
    description: "Your special ability stops working.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_no_random_movement",
    name: "Disable Random Direction",
    description: "Your movement keys can't fight each other; the last pressed direction wins.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_nophone",
    name: "No Phone",
    description: "Your phone won't open.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_lag",
    name: "Lag",
    description: "You rubber-band around like on a laggy connection.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_pay_respects",
    name: "Pay Respects",
    description: "Keep pressing F to pay respects, or you blow up.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_skyfall",
    name: "Teleport To Heaven",
    description: "You teleport high into the sky and fall.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_random",
    name: "Teleport To Random Location",
    description: "You teleport to a random spot on the map.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_mountchilliad",
    name: "Teleport To Mount Chiliad",
    description: "You teleport to the top of Mount Chiliad.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_mazebanktower",
    name: "Teleport To Top Of Maze Bank Tower",
    description: "You teleport to the top of the Maze Bank Tower.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_fortzancudo",
    name: "Teleport To Fort Zancudo",
    description: "You teleport into the military base at Fort Zancudo.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_lsairport",
    name: "Teleport To LS Airport",
    description: "You teleport to Los Santos airport.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tp_store",
    name: "Teleport to Random Store",
    description: "You teleport to a random store.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_mission",
    name: "Teleport To Random Mission",
    description: "You teleport to a random mission start.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tp_stunt",
    name: "Make Random Stunt Jump",
    description: "You're put in a car right in front of a random stunt jump.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_blimp_strats",
    name: "Blimp Strats",
    description: "You're put on top of a blimp high above the city.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tptowaypoint",
    name: "Teleport To Waypoint",
    description: "You teleport to your map waypoint.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tptowaypointopposite",
    name: "Teleport To The Opposite Side Of Waypoint",
    description: "You teleport to the opposite side of the map from your waypoint.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tpfront",
    name: "Teleport Player A Few Meters",
    description: "You teleport a few meters forward.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tpeverything",
    name: "Teleport Everything To Player",
    description: "Every nearby ped and vehicle teleports to you.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tp_to_everything",
    name: "Teleporter Malfunction",
    description: "You keep teleporting to random peds and vehicles nearby.",
    category: "Player",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "tp_fake",
    name: "Fake Teleport",
    description: "You seem to teleport somewhere far away, then snap back.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "tp_fakex2",
    name: "Fake Fake Teleport",
    description: "A fake teleport, or is it? You might really end up somewhere else.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_random_waypoint",
    name: "Set Random Waypoint",
    description: "Your map waypoint is set to a random spot.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_nowaypoint",
    name: "Remove Waypoint",
    description: "Your map waypoint is removed.",
    category: "Player",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_giverpg",
    name: "Give Everyone An RPG",
    description: "Everyone nearby, you included, gets an RPG.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_minigun",
    name: "Give Everyone A Minigun",
    description: "Everyone nearby, you included, gets a minigun.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_railgun",
    name: "Give Everyone A Railgun",
    description: "Everyone nearby, you included, gets a railgun.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_upnatomizer",
    name: "Give Everyone An Up-N-Atomizer",
    description: "Everyone nearby, you included, gets an Up-n-Atomizer.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_battleaxe",
    name: "Give Everyone A Battle Axe",
    description: "Everyone nearby, you included, gets a battle axe.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_stungun",
    name: "Give Everyone A Stun Gun",
    description: "Everyone nearby, you included, gets a stun gun.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_randomwep",
    name: "Give Everyone A Random Weapon",
    description: "Everyone nearby, you included, gets a random weapon.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_allweps",
    name: "Give All Weapons",
    description: "You get every weapon in the game.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_remweps",
    name: "Remove Weapons From Everyone",
    description: "Everyone, you included, loses their weapons.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_catguns",
    name: "Catto Guns",
    description: "Every gun shoots cats.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_stuffguns",
    name: "Improvised Weaponry",
    description: "Guns fire random objects instead of bullets.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_portal_gun",
    name: "Portal Guns",
    description: "Anyone who shoots teleports to where their shot lands.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_grapple_guns",
    name: "Gravity Guns",
    description: "Shots pull peds and vehicles toward the shooter.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_nailguns",
    name: "Nailguns",
    description: "Guns turn into nailguns and anyone hit is pinned in place.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_flamethrower",
    name: "Flamethrowers",
    description: "Every gun shoots flames.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_explosivecombat",
    name: "Explosive Combat",
    description: "Every bullet and punch causes an explosion.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_poof",
    name: "Deadly Aim",
    description: "Anything you aim at instantly explodes.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_aimbot",
    name: "Aimbot",
    description: "Your aim locks onto enemies' heads.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_aimbot",
    name: "Aimbot Peds",
    description: "Enemies never miss their shots.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_dead_eye",
    name: "Dead Eye",
    description: "Time slows down while you aim, like Red Dead's Dead Eye.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_rapid_fire",
    name: "Rapid Fire",
    description: "Your guns fire much faster.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_heavyrecoil",
    name: "Heavy Recoil",
    description: "Your guns kick up hard with every shot.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_onebullet",
    name: "One Bullet Mags",
    description: "Every magazine holds just one bullet.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_loosetrigger",
    name: "Loose Triggers",
    description: "Peds keep firing their guns at random.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_reflectivedamage",
    name: "Friendly Fire",
    description: "Any damage you deal to peds is dealt back to you.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_mindmg",
    name: "Minimal Damage",
    description: "Everyone deals almost no damage.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_rainbowweps",
    name: "Rainbow Weapons",
    description: "Every weapon cycles through rainbow colors.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_gunsmoke",
    name: "Gunsmoke",
    description: "Every gunshot releases a puff of smoke.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_5stars",
    name: "5 Wanted Stars",
    description: "You instantly get five wanted stars.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_3stars",
    name: "3 Wanted Stars",
    description: "You instantly get three wanted stars.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_plus2stars",
    name: "+2 Wanted Stars",
    description: "Your wanted level goes up by two stars.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_1star",
    name: "1 Wanted Star",
    description: "You get one wanted star.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "player_illegalinnocence",
    name: "Innocence Is Illegal",
    description: "Your wanted level only drops when you kill someone.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_fakestars",
    name: "Fake Wanted Level",
    description: "Fake wanted stars appear, but no cops come.",
    category: "Weapons & Combat",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_neverwanted",
    name: "Never Wanted",
    description: "The cops ignore you completely.",
    category: "Weapons & Combat",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_replacevehicle",
    name: "Replace Current Vehicle",
    description: "Your current vehicle is swapped for a random one with the sender's name above it.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_explode",
    name: "Detonate Current Vehicle",
    description: "Your current vehicle explodes.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_disassemble",
    name: "Disassemble Current Vehicle",
    description: "Your current vehicle falls apart into pieces.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_despawn",
    name: "Remove Current Vehicle",
    description: "Your current vehicle vanishes from under you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_jesustakethewheel",
    name: "Jesus Take The Wheel",
    description: "Jesus takes the wheel and drives your car for you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_repossession",
    name: "Repossession",
    description: "Your vehicle gets repossessed and you're kicked out.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_get_towed",
    name: "Get Towed",
    description: "A tow truck hooks your vehicle and drives off with it.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_go_to_jail",
    name: "Bad Boys",
    description: "A police car picks you up and drives you to jail.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_superstunt",
    name: "Super Stunt",
    description: "A ramp spawns ahead and your vehicle is launched into a huge stunt.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_rampjam",
    name: "Ramp Jam",
    description: "Press jump in a vehicle to drop a ramp ahead of you.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_speed_goal",
    name: "Need For Speed",
    description: "Stay above a minimum speed or your vehicle explodes.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_30mphlimit",
    name: "30MPH Speed Limit",
    description: "Your vehicle can't go faster than 30 mph.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "vehs_x10engine",
    name: "10x Vehicle Engine Speed",
    description: "Every vehicle's engine is ten times as powerful.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_x2engine",
    name: "2x Vehicle Engine Speed",
    description: "Every vehicle's engine is twice as powerful.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_x05engine",
    name: "0.5x Vehicle Engine Speed",
    description: "Every vehicle's engine is half as powerful.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_lock",
    name: "Lock Player Inside Vehicle",
    description: "You can't get out of your vehicle.",
    category: "Vehicles",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_randomseat",
    name: "Set Player Into Random Vehicle Seat",
    description: "You're moved to a random seat in your vehicle.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_tpclosestveh",
    name: "Set Player Into Closest Vehicle",
    description: "You're put in the closest vehicle.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_setintorandveh",
    name: "Set Player Into Random Vehicle",
    description: "You're put in a random nearby vehicle.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_detach_wheel",
    name: "Detach Random Wheel",
    description: "A random wheel falls off your vehicle.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_random",
    name: "Spawn Random Vehicle",
    description: "A random vehicle spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_rhino",
    name: "Spawn Rhino",
    description: "A Rhino tank spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_buzzard",
    name: "Spawn Buzzard",
    description: "A Buzzard attack helicopter spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_monster",
    name: "Spawn Monster",
    description: "A monster truck spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_cargo",
    name: "Spawn Cargo Plane",
    description: "A cargo plane spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_blimp",
    name: "Spawn Blimp",
    description: "A blimp spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_adder",
    name: "Spawn Adder",
    description: "An Adder supercar spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "spawn_bluesultan",
    name: "Spawn Blue Sultan",
    description: "A blue Sultan spawns, driven by someone who wants you dead.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_spawn_wizard_broom",
    name: "You're A Wizard, Franklin",
    description: "A flying broomstick spawns for you to ride.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_bus",
    name: "Spawn Bus",
    description: "A bus spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_dump",
    name: "Spawn Dump",
    description: "A giant dump truck spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_tug",
    name: "Spawn Tug",
    description: "A tugboat spawns next to you, even on land.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_romero",
    name: "Where's The Funeral?",
    description: "A hearse spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_ruiner3",
    name: "Spawn Ruined Ruiner",
    description: "A wrecked Ruiner spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_bmx",
    name: "Spawn BMX",
    description: "A BMX spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_faggio",
    name: "Spawn Faggio",
    description: "A Faggio scooter spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "spawn_baletrailer",
    name: "Spawn Bale Trailer",
    description: "A trailer full of hay bales spawns next to you.",
    category: "Vehicles",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_explode",
    name: "Explode All Nearby Vehicles",
    description: "Every vehicle nearby explodes.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_upupaway",
    name: "Launch All Vehicles Up",
    description: "Every vehicle nearby is launched into the sky.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_rotall",
    name: "Flip All Vehicles",
    description: "Every vehicle nearby flips upside down.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_ohko",
    name: "Vehicles Explode On Impact",
    description: "Vehicles explode on any impact.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "traffic_gtao",
    name: "Traffic Magnet",
    description: "Traffic aims straight for you, like in GTA Online.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_flyingcars",
    name: "Flying Cars",
    description: "Cars can fly.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_weapons",
    name: "Vehicles Shoot Rockets",
    description: "Every vehicle can fire rockets.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_beyblade",
    name: "Beyblades",
    description: "Vehicles spin like Beyblades.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_jumpy",
    name: "Jumpy Vehicles",
    description: "Vehicles keep hopping into the air.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_bouncy",
    name: "Bouncy Vehicles",
    description: "Vehicles bounce off each other.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_slippery",
    name: "Slippery Vehicles",
    description: "Every vehicle slides around like it's on ice.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "traffic_fullaccel",
    name: "Full Acceleration",
    description: "Every vehicle on the road floors it at full speed.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_cruise_control",
    name: "Cruise Control",
    description: "Every vehicle keeps its current speed and can't slow down.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_boostbrake",
    name: "Boost Braking",
    description: "Braking launches vehicles backwards.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_brakeboost",
    name: "Brake Boosting",
    description: "Braking makes vehicles speed up.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_honkboost",
    name: "Honk Boosting",
    description: "Honking the horn gives vehicles a speed boost.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_crumble",
    name: "Crumbling Vehicles",
    description: "Vehicles take random damage and slowly fall apart.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_poptire",
    name: "Random Tire Popping",
    description: "Vehicles' tires pop at random.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_poptiresconstant",
    name: "Now This Is Some Tire Poppin'",
    description: "Every vehicle's tires keep popping.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_poptires",
    name: "Pop Tires Of Every Vehicle",
    description: "Every vehicle nearby gets its tires popped.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_killengine",
    name: "Kill Engine Of Every Vehicle",
    description: "Every vehicle nearby has its engine killed.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_breakdoors",
    name: "Break Doors Of Every Vehicle",
    description: "Every vehicle nearby loses its doors.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "vehs_lockdoors",
    name: "Lock All Vehicles",
    description: "Every vehicle nearby is locked.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_repair",
    name: "Repair All Vehicles",
    description: "Every vehicle nearby is fully repaired.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_invincible",
    name: "All Vehicles Are Invulnerable",
    description: "Vehicles can't be damaged.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_maxupgrades",
    name: "Add Max Upgrades To Every Vehicle",
    description: "Every vehicle nearby gets fully upgraded.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "playerveh_randupgrades",
    name: "Add Random Upgrades To Every Vehicle",
    description: "Every vehicle nearby gets random upgrades.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_tiny",
    name: "Tiny Vehicles",
    description: "Every vehicle shrinks down to toy size.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_prop_models",
    name: "Prop Cars",
    description: "Vehicles look like random props.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "veh_randtraffic",
    name: "Random Traffic",
    description: "Traffic is replaced with random vehicles.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "notraffic",
    name: "No Traffic",
    description: "All traffic disappears.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_ghost",
    name: "Invisible Vehicles",
    description: "Every vehicle turns invisible. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_rainbow",
    name: "Rainbow Traffic",
    description:
      "Every vehicle cycles through rainbow colors. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_chrome",
    name: "Chrome Traffic",
    description: "Every vehicle turns chrome. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_pink",
    name: "Hot Traffic",
    description: "Every vehicle turns hot pink. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_red",
    name: "Red Traffic",
    description: "Every vehicle turns red. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_blue",
    name: "Blue Traffic",
    description: "Every vehicle turns blue. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_green",
    name: "Green Traffic",
    description: "Every vehicle turns green. Shares a slot with other traffic color effects — waits its turn.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_spamdoors",
    name: "Spammy Vehicle Doors",
    description: "Vehicle doors keep opening and closing.",
    category: "Traffic",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_tank_bois",
    name: "Tanks A Lot",
    description: "Every ped nearby is put in a Rhino tank.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_busbois",
    name: "Bus Bois",
    description: "Every ped nearby is put in a bus.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_scooterbrothers",
    name: "Scooter Brothers",
    description: "Every ped is put on a Faggio scooter.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_mowermates",
    name: "Mower Mates",
    description: "Every ped nearby is put on a lawn mower.",
    category: "Traffic",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "world_blackhole",
    name: "Black Hole",
    description: "A black hole appears and sucks everything in, you included.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_gravity",
    name: "Gravity Field",
    description: "Everything nearby is pulled toward you.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_grav_sphere",
    name: "Gravity Sphere",
    description: "Objects orbit around you in a sphere.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_forcefield",
    name: "Forcefield",
    description: "Anything that gets close to you is knocked away.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_copyforce",
    name: "Use The Force",
    description: "Everything around you moves the way you move.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_vehicle_rain",
    name: "Vehicle Rain",
    description: "Vehicles rain down from the sky.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "world_whalerain",
    name: "Whale Rain",
    description: "Whales rain down from the sky.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meteorrain",
    name: "Meteor Shower",
    description: "Meteors rain down from the sky.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "insanegravity",
    name: "Insane Gravity",
    description:
      "Gravity becomes so strong everything is pinned to the ground. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "lowgravity",
    name: "Low Gravity",
    description:
      "Gravity is lowered, so everything floats a little. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "verylowgravity",
    name: "Very Low Gravity",
    description:
      "Gravity is almost gone, so everything floats. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "invertgravity",
    name: "Invert Gravity",
    description:
      "Gravity flips and everything falls into the sky. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_sideways_gravity",
    name: "Sideways Gravity",
    description: "Gravity pulls everything sideways. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_randomgravity",
    name: "Random Gravity",
    description: "Gravity keeps changing direction. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "cocktail_shaker",
    name: "Cocktail Shaker",
    description:
      "Everything gets shaken around like in a cocktail shaker. Shares a slot with other gravity effects — waits its turn.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_nogravity",
    name: "Vehicles Have No Gravity",
    description: "Vehicles lose their gravity and float away.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_boost_velocity",
    name: "Speed Boost",
    description: "You get a big speed boost in your current direction.",
    category: "Physics & Gravity",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "invertvelocity",
    name: "Invert Current Velocity",
    description: "Your momentum instantly reverses.",
    category: "Physics & Gravity",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_uturn",
    name: "U-Turn",
    description: "Everything, you included, flips around and heads the other way.",
    category: "Physics & Gravity",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_fakeuturn",
    name: "Fake U-Turn",
    description: "Everything flips around and heads the other way, then flips back seconds later.",
    category: "Physics & Gravity",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_jumpy_props",
    name: "Jumpy Props",
    description: "Props keep jumping up and down.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_spinning_props",
    name: "Spinning Props",
    description: "Props spin in place.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_solid_props",
    name: "Solid Props",
    description: "Props become unbreakable and solid.",
    category: "Physics & Gravity",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "chaosmode",
    name: "Doomsday",
    description: "A thunderstorm hits and your controls go haywire.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_airstrike",
    name: "Airstrike Inbound",
    description: "Airstrikes rain down around you.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "misc_earthquake",
    name: "Earthquake",
    description: "An earthquake shakes everything around you.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_fireworks",
    name: "Fireworks!",
    description: "Fireworks go off all around you.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_bees",
    name: "Bees",
    description: "A swarm of bees attacks you.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_moneydrops",
    name: "Money Rain",
    description: "Cash rains down from the sky.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_midas",
    name: "Midas Touch",
    description: "Everything you touch turns gold.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_spawnufo",
    name: "Spawn UFO",
    description: "A UFO appears above you.",
    category: "World",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_spawnferriswheel",
    name: "Spawn Ferris Wheel",
    description: "A Ferris wheel spawns and rolls through the area.",
    category: "World",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_spawn_orange_ball",
    name: "Spawn Orange Ball",
    description: "A giant orange ball spawns and rolls through the area.",
    category: "World",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_quick_sprunk_stop",
    name: "Quick Sprunk Stop",
    description: "A Sprunk vending machine appears right in front of you.",
    category: "World",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_oilleaks",
    name: "Oil Trails",
    description: "Every vehicle leaves an oil trail behind it.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_smoketrails",
    name: "Smoke Trails",
    description: "Every ped leaves a smoke trail behind them.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_ghost_world",
    name: "Ghost Town",
    description: "Everything fades in and out like ghosts.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "world_blackout",
    name: "Blackout",
    description: "The power goes out across the city.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_remove_water",
    name: "Drought",
    description: "All the water disappears.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_nosky",
    name: "No Sky",
    description: "The sky disappears.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "world_lowpoly",
    name: "Low Render Distance",
    description: "The world renders in low detail.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_esp",
    name: "ESP",
    description: "You can see peds through walls.",
    category: "World",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "weather_stormy",
    name: "Stormy Weather",
    description: "A thunderstorm rolls in.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "weather_snowy",
    name: "Snowy Weather",
    description: "It starts snowing.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "world_snow",
    name: "Snow",
    description: "Snow covers the whole map.",
    category: "Weather & Time",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "weather_foggy",
    name: "Foggy Weather",
    description: "Thick fog rolls in.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "weather_extrasunny",
    name: "Extra Sunny Weather",
    description: "The weather turns clear and sunny.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "weather_neutral",
    name: "Neutral Weather",
    description: "The weather turns overcast and neutral.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "weather_randomizer",
    name: "Disco Weather",
    description: "The weather keeps changing at random.",
    category: "Weather & Time",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_superhot",
    name: "Superhot",
    description: "Time only moves when you move.",
    category: "Weather & Time",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_x02",
    name: "x0.2 Gamespeed",
    description:
      "The whole game runs at a fifth of its speed. Shares a slot with other pitch and speed effects — waits its turn.",
    category: "Weather & Time",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_x05",
    name: "x0.5 Gamespeed",
    description:
      "The whole game runs at half speed. Shares a slot with other pitch and speed effects — waits its turn.",
    category: "Weather & Time",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_quickday",
    name: "Timelapse",
    description: "Time races forward like a timelapse.",
    category: "Weather & Time",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_night",
    name: "Set Time To Night",
    description: "The time jumps to night.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_morning",
    name: "Set Time To Morning",
    description: "The time jumps to morning.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_day",
    name: "Set Time To Daytime",
    description: "The time jumps to midday.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "time_evening",
    name: "Set Time To Evening",
    description: "The time jumps to evening.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "time_local_time",
    name: "Set Time To System Time",
    description: "The in-game clock is set to your real-world time.",
    category: "Weather & Time",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_lsd",
    name: "LSD",
    description: "The screen goes psychedelic. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_screenfreakout",
    name: "Screen Freakout",
    description: "The screen glitches out. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_dimwarp",
    name: "Dimension Warp",
    description:
      "The screen warps between dimensions. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_fourthdimension",
    name: "Fourth Dimension",
    description:
      "The screen splits into ghostly copies. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_mirrored",
    name: "Mirrored Screen",
    description:
      "The screen is mirrored left to right. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_fckautorotate",
    name: "Goddamn Auto-Rotate",
    description:
      "The screen keeps rotating like a phone with auto-rotate. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_localcoop",
    name: "Split Screen Co-op",
    description:
      "The screen splits like local co-op, but both halves are you. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_foldedscreen",
    name: "Folded Screen",
    description: "The screen folds over itself. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_shatteredscreen",
    name: "Shattered Screen",
    description: "The screen looks shattered. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_arc",
    name: "Arced Screen",
    description: "The screen bends into an arc. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "screen_warpedcam",
    name: "Warped Camera",
    description:
      "The view is warped like a fisheye lens. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_bubblevision",
    name: "Bubble Vision",
    description:
      "Everything looks like it's inside a bubble. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_screenpotato",
    name: "Potato",
    description:
      "The game looks like it's running on a potato. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_bright",
    name: "Deep Fried",
    description:
      "Colors are cranked up until the image looks deep fried. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_invertedcolors",
    name: "Inverted Colors",
    description: "All colors are inverted. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_swappedcolors",
    name: "Swapped Colors",
    description: "Colors are swapped around. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_hueshift",
    name: "Hue Shift",
    description:
      "Colors keep shifting through the rainbow. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_rgbland",
    name: "RGB Land",
    description:
      "The screen splits into red, green and blue. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_colorfulworld",
    name: "Colorful World",
    description:
      "The world is painted in bright colors. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_textureless",
    name: "Textureless",
    description: "Textures disappear from the world. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_tnpanel",
    name: "TN Panel",
    description:
      "Colors wash out like on a cheap TN monitor. Shares a slot with other screen shader effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_mexico",
    name: "Is This What Mexico Looks Like?",
    description: "Everything gets a yellow filter. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_lsnoire",
    name: "LS Noire",
    description:
      "The game turns black and white, like a noir film. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "timecycle_darkworld",
    name: "A Dark World",
    description: "The world turns dark. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "timecycle_fuzzy",
    name: "Static",
    description: "The screen fills with TV static. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_fog",
    name: "Extreme Fog",
    description:
      "Thick fog cuts visibility to a few meters. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_needglasses",
    name: "I Need Glasses",
    description: "Everything turns blurry. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_lowrenderdist",
    name: "Where Did Everything Go?",
    description: "Distant things vanish from view. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_fullbright",
    name: "Fullbright",
    description:
      "Everything is lit up as if there were no shadows. Shares a slot with other lighting filter effects — waits its turn.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_heatvision",
    name: "Heat Vision",
    description: "You see in thermal vision.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_nightvision",
    name: "Night Vision",
    description: "You see in night vision.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_dvdscreensaver",
    name: "DVD Screensaver",
    description: "The view shrinks to a box bouncing around like a DVD screensaver.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_portrait",
    name: "Portrait Mode",
    description: "The screen squeezes into portrait mode.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_fps_limit",
    name: "Console Experience",
    description: "The game drops to a choppy console-like frame rate.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_on_demand_cartoon",
    name: "On-Demand TV",
    description: "A cartoon plays on a TV screen over your view.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_credits",
    name: "Roll Credits",
    description: "The end credits roll over the game.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_fakecrash",
    name: "Fake Crash",
    description: "The game seems to crash, but it's just a prank.",
    category: "Screen FX",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_pause",
    name: "Pause",
    description: "The game appears to pause for a moment.",
    category: "Screen FX",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "no_hud",
    name: "No HUD",
    description: "The HUD disappears.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "no_radar",
    name: "No Radar",
    description: "The minimap disappears.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_maximap",
    name: "Maximap",
    description: "The minimap grows to fill most of the screen.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_bouncyradar",
    name: "Bouncy Radar",
    description: "The minimap bounces around the screen.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_flip_ui",
    name: "Flipped HUD",
    description: "The HUD is flipped upside down.",
    category: "Screen FX",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_flip_camera",
    name: "Turn Turtle",
    description: "The camera turns upside down. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_spin_camera",
    name: "Spinning Camera",
    description: "The camera keeps spinning around. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_sick_cam",
    name: "I Feel Sick",
    description: "The camera sways back and forth. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_gta_2",
    name: "GTA 2",
    description:
      "The camera switches to a top-down view, like GTA 2. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "screen_realfp",
    name: "Real First Person",
    description:
      "The camera switches to a realistic first-person view from your head. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_vr",
    name: "Virtual Reality",
    description: "You enter first-person virtual reality, then snap back to where you were.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_quake_fov",
    name: "Quake FOV",
    description:
      "The camera's field of view goes ultra wide. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_zoomzoom_cam",
    name: "Zoom Zoom Cam",
    description: "The camera keeps zooming in and out. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_binoculars",
    name: "Binoculars",
    description: "You can only see through binoculars. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_laggy_camera",
    name: "Delayed Camera",
    description: "The camera lags behind your movements. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_lockcamera",
    name: "Lock Camera",
    description: "The camera is locked in place.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_forcedcinematiccam",
    name: "Cinematic Vehicle Cam",
    description: "Vehicles are stuck in the cinematic camera.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_afk",
    name: "AFK",
    description:
      "The camera drifts in circles like you walked away from the controller. Shares a slot with other camera effects — waits its turn.",
    category: "Camera",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_highpitch",
    name: "High Pitch",
    description: "All sounds play at a high pitch. Shares a slot with other pitch and speed effects — waits its turn.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_lowpitch",
    name: "Low Pitch",
    description: "All sounds play at a low pitch. Shares a slot with other pitch and speed effects — waits its turn.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_weirdpitch",
    name: "Weird Pitch",
    description: "All sounds keep shifting pitch. Shares a slot with other pitch and speed effects — waits its turn.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_minions",
    name: "Minions",
    description: "Everyone sounds like a minion. Shares a slot with other pitch and speed effects — waits its turn.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "misc_muffled_audio",
    name: "Muffled Audio",
    description: "All sound is muffled, like you're underwater.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "player_arenawarstheme",
    name: "Play Arena Wars Theme",
    description: "The intense Arena Wars theme starts playing.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_eternal_screams",
    name: "Eternal Screams",
    description: "Every ped screams nonstop.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_phones",
    name: "Whose Phone Is Ringing?",
    description: "Everyone's phones keep ringing.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_insult",
    name: "Unfriendly Neighborhood",
    description: "Peds insult you as you pass.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_sayhi",
    name: "Friendly Neighborhood",
    description: "Peds greet you as you pass.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "peds_kifflom",
    name: "Kifflom!",
    description: 'Peds greet you with the Epsilon "Kifflom!"',
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_honkconstant",
    name: "All Vehicles Honk",
    description: "Every vehicle honks nonstop.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "vehs_alarmloop",
    name: "Alarmy Vehicles",
    description: "Every vehicle's alarm keeps going off.",
    category: "Audio",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "meta_re_invoke",
    name: "Re-Invoke Previous Effects",
    description: "Replays recent effects all over again.",
    category: "Chaos Meta",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_effect_duration_2x",
    name: "2x Effect Duration",
    description: "Active effects last twice as long.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_effect_duration_0_5x",
    name: "0.5x Effect Duration",
    description: "Active effects last half as long.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: true,
    verify: {
      kind: "handler-ok",
    },
  },
  {
    code: "nothing",
    name: "Nothing",
    description: "Absolutely nothing happens.",
    category: "Chaos Meta",
    fields: [],
    enabled: true,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_timerspeed_0_5x",
    name: "0.5x Timer Speed",
    description: "Slows ChaosMod's effect timer. Not available: our bridge runs the timer.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: false,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_timerspeed_2x",
    name: "2x Timer Speed",
    description: "Speeds up ChaosMod's effect timer. Not available: our bridge runs the timer.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: false,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_timerspeed_5x",
    name: "5x Timer Speed",
    description: "Speeds up ChaosMod's effect timer a lot. Not available: our bridge runs the timer.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "15000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: false,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_spawn_multiple_effects",
    name: "Combo Time",
    description: "Triggers extra effects on each timer tick. Not available: our bridge runs the timer.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: false,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_nochaos",
    name: "No Chaos",
    description: "Clears every active effect. Not available: it would wipe other viewers' effects.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: false,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
  {
    code: "meta_hide_chaos_ui",
    name: "What's Happening??",
    description: "Hides the effect list. Not available: it would hide other viewers' effects.",
    category: "Chaos Meta",
    fields: [
      {
        name: "duration_ms",
        type: "select",
        defaultValue: "30000",
        options: [
          {
            label: "10 Seconds",
            value: "10000",
          },
          {
            label: "15 Seconds",
            value: "15000",
          },
          {
            label: "20 Seconds",
            value: "20000",
          },
          {
            label: "30 Seconds",
            value: "30000",
          },
          {
            label: "40 Seconds",
            value: "40000",
          },
          {
            label: "50 Seconds",
            value: "50000",
          },
          {
            label: "60 Seconds",
            value: "60000",
          },
        ],
      },
    ],
    enabled: false,
    verify: {
      kind: "none",
      reason: "stub — verify pending (mod source / live rig)",
    },
  },
];

// Effects verified against the pinned ChaosMod V 2.2.1 source as creating a
// vehicle, ped/animal, prop or pickup that the GTA plugin can attribute to the
// triggering viewer. Keep this set aligned with VehicleNicknameOverlay.cpp.
export const chaosModEntityNicknameCodes: ReadonlySet<string> = new Set([
  "misc_replacevehicle",
  "spawn_adder",
  "spawn_baletrailer",
  "spawn_blimp",
  "spawn_bluesultan",
  "spawn_bmx",
  "spawn_bus",
  "spawn_buzzard",
  "spawn_cargo",
  "spawn_dump",
  "spawn_faggio",
  "spawn_monster",
  "spawn_random",
  "spawn_rhino",
  "spawn_romero",
  "spawn_ruiner3",
  "spawn_tug",
  "misc_vehicle_rain",
  "peds_mowermates",
  "spawn_angry_chimp",
  "spawn_chimp",
  "spawn_chop",
  "spawn_compbrad",
  "spawn_comprnd",
  "spawn_grieferjesus",
  "spawn_grieferjesus2",
  "peds_angryalien",
  "peds_angryjimmy",
  "peds_hotcougars",
  "peds_jamesbond",
  "peds_killerclowns",
  "peds_spawn_biker",
  "peds_spawn_juggernaut",
  "peds_spawn_quarreling_couple",
  "peds_spawn_space_ranger",
  "peds_spawnballasquad",
  "peds_spawndancingapes",
  "peds_spawnfancats",
  "peds_spawnimrage",
  "peds_spawnrandomhostile",
  "peds_roasting",
  "peds_revive",
  "zombies",
  "player_clone",
  "misc_clone_on_death",
  "misc_witness_protection",
  "peds_catguns",
  "misc_spawn_orange_ball",
  "misc_spawnferriswheel",
  "misc_spawnufo",
  "meteorrain",
  "misc_rampjam",
  "peds_give_props",
  "peds_nailguns",
  "peds_prop_hunt",
  "peds_toast",
  "player_walkonwater",
  "vehs_prop_models",
  "vehs_spawn_wizard_broom",
  "peds_busbois",
  "peds_scooterbrothers",
  "peds_tank_bois",
  "peds_mercenaries",
  "misc_get_towed",
  "misc_go_to_jail",
  "misc_quick_sprunk_stop",
  "misc_superstunt",
  "misc_news_team",
  "player_blimp_strats",
  "player_vr",
  "player_tp_stunt",
  "veh_repossession",
  "veh_jesustakethewheel",
  "misc_midas",
  "world_whalerain",
  "player_moneydrops",
]);

for (const command of chaosModEffectCommands) {
  if (!chaosModEntityNicknameCodes.has(command.code)) continue;
  if (command.fields.some((field) => field.name === "name")) continue;
  command.fields.push({
    name: "name",
    type: "text",
    defaultValue: "{nickname}",
    exampleValue: "Viewer123",
  });
}

/**
 * The catalog re-categorized for SKUs that append it BELOW their own
 * commands (e.g. Mt Chiliad's "Chaos Catalog" tier): one flat category so
 * the effects don't interleave with the SKU's own groups, and verify "none"
 * because passthrough codes never appear in the SKU's handler sources.
 * `excludeCodes` drops effects the SKU already surfaces in a curated tier,
 * so no code appears twice in one game.
 */
export function chaosModCatalogCommands(category: string, excludeCodes: readonly string[] = []): ManifestCommand[] {
  const excluded = new Set(excludeCodes);
  return chaosModEffectCommands
    .filter((c) => !excluded.has(c.code))
    .map((c) => ({
      ...c,
      // Clone fields (and nested options) so no manifest shares array
      // references with the source catalog - an in-place mutation in one
      // game would otherwise silently corrupt its siblings.
      fields: c.fields.map((f) => ({ ...f, ...(f.options ? { options: f.options.map((o) => ({ ...o })) } : {}) })),
      category,
      verify: { kind: "none" as const, reason: "passthrough to stock ChaosMod V - not in this SKU's mod source" },
    }));
}
