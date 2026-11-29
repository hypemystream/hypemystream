import type { GameManifest } from "../src/schema";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "tcg-card-shop",
  gameId: "game-tcg",
  name: "TCG Card Shop Simulator",
  engine: "unity",
  steamAppId: "3070070",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      // EffectModule registers full codes via RegisterCommand("<prefix>/<sub>", ...) — one source per prefix, capture the sub.
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "camera/",
        pattern: 'RegisterCommand\\("camera\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "customers/",
        pattern: 'RegisterCommand\\("customers\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "furniture/",
        pattern: 'RegisterCommand\\("furniture\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "game/",
        pattern: 'RegisterCommand\\("game\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "language/",
        pattern: 'RegisterCommand\\("language\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "lights/",
        pattern: 'RegisterCommand\\("lights\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "money/",
        pattern: 'RegisterCommand\\("money\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "packs/",
        pattern: 'RegisterCommand\\("packs\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "player/",
        pattern: 'RegisterCommand\\("player\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "prices/",
        pattern: 'RegisterCommand\\("prices\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "product/",
        pattern: 'RegisterCommand\\("product\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "shop/",
        pattern: 'RegisterCommand\\("shop\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "warehouse/",
        pattern: 'RegisterCommand\\("warehouse\\/([a-z0-9/_-]+)"',
      },
      {
        path: "games/unity/TCG Card Shop Simulator/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "workers/",
        pattern: 'RegisterCommand\\("workers\\/([a-z0-9/_-]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  commands: [
    // ---- Camera Effects ----
    {
      code: "camera/drunk",
      name: "Drunk Mode",
      description: "Sway the camera left and right for 15 seconds",
      category: "Camera Effects",
      fields: [{ name: "duration", type: "number", defaultValue: "10", exampleValue: "3" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 6000,
        assert: "Number(after.drunkAppliedCount) > Number(before.drunkAppliedCount) && after.cameraEffectError === ''",
      },
    },
    {
      code: "camera/highfov",
      name: "High FOV",
      description: "Set FOV to 120 for 15 seconds, then restore",
      category: "Camera Effects",
      fields: [{ name: "duration", type: "number", defaultValue: "10" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "camera/lowfov",
      name: "Low FOV",
      description: "Set FOV to 20 for 15 seconds, then restore",
      category: "Camera Effects",
      fields: [{ name: "duration", type: "number", defaultValue: "10" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "camera/upsidedown",
      name: "Flip Game",
      description: "Flip the camera upside down for 15 seconds",
      category: "Camera Effects",
      fields: [{ name: "duration", type: "number", defaultValue: "10", exampleValue: "3" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 4000,
        assert:
          "Number(after.upsideDownAppliedCount) > Number(before.upsideDownAppliedCount) && after.cameraEffectError === ''",
      },
    },

    // ---- Card Packs ----
    {
      code: "packs/open",
      name: "Open Card Pack",
      description:
        "Open a card pack of the chosen type — the full rip plays on screen and the cards join the collection",
      category: "Card Packs",
      fields: [
        {
          name: "pack_type",
          type: "select",
          defaultValue: "BasicCardPack",
          options: [
            { label: "Basic Pack", value: "BasicCardPack" },
            { label: "Rare Pack", value: "RareCardPack" },
            { label: "Epic Pack", value: "EpicCardPack" },
            { label: "Legendary Pack", value: "LegendaryCardPack" },
            { label: "Destiny Basic Pack", value: "DestinyBasicCardPack" },
            { label: "Destiny Rare Pack", value: "DestinyRareCardPack" },
            { label: "Destiny Epic Pack", value: "DestinyEpicCardPack" },
            { label: "Destiny Legendary Pack", value: "DestinyLegendaryCardPack" },
            { label: "Ghost Pack", value: "GhostPack" },
            { label: "Megabot Pack", value: "MegabotPack" },
            { label: "Fantasy RPG Pack", value: "FantasyRPGPack" },
            { label: "Cat Job Pack", value: "CatJobPack" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "packs/open_random",
      name: "Open Random Card Pack",
      description: "Open a random card pack — the full rip plays on screen and the cards join the collection",
      category: "Card Packs",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Customers ----
    {
      code: "customers/clean",
      name: "Clean Customers",
      description: "Remove smelly status from all customers",
      category: "Customers",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "customers/smelly",
      name: "Smelly Customers",
      description: "Make all current customers smelly",
      category: "Customers",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "customers/spawn_customer",
      name: "Spawn Customer",
      description: "Spawn customer with TikTok username",
      category: "Customers",
      fields: [{ name: "username", type: "both", defaultValue: "{nickname}" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Furniture ----
    {
      code: "furniture/spawn",
      name: "Spawn Furniture Box",
      description: "Spawn a random furniture item",
      category: "Furniture",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Language ----
    {
      code: "language/random",
      name: "Random Language",
      description: "Switch the game language to a random one — always different from the current language",
      category: "Language",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "language/set",
      name: "Set Language",
      description: "Switch the game language to the chosen one",
      category: "Language",
      fields: [
        {
          name: "language",
          type: "select",
          defaultValue: "English",
          options: [
            { label: "English", value: "English" },
            { label: "French", value: "France" },
            { label: "German", value: "Germany" },
            { label: "Spanish", value: "Spanish" },
            { label: "Chinese (Traditional)", value: "ChineseT" },
            { label: "Chinese (Simplified)", value: "ChineseS" },
            { label: "Korean", value: "Korean" },
            { label: "Japanese", value: "Japanese" },
            { label: "Portuguese (Brazil)", value: "Portuguese" },
            { label: "Italian", value: "Italian" },
            { label: "Russian", value: "Russian" },
            { label: "Hindi", value: "Hindi" },
            { label: "Thai", value: "Thai" },
            { label: "Arabic", value: "Arabic" },
            { label: "Dutch", value: "Dutch" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Game Speed ----
    {
      code: "game/fast",
      name: "Fast Speed",
      description: "Speed up the game (3x) for 15 seconds",
      category: "Game Speed",
      fields: [{ name: "duration", type: "number", defaultValue: "10" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "game/slow",
      name: "Slow Speed",
      description: "Slow down the game (0.3x) for 15 seconds",
      category: "Game Speed",
      fields: [{ name: "duration", type: "number", defaultValue: "10" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Lights ----
    {
      code: "lights/off",
      name: "Lights Off",
      description: "Turn all shop lights off",
      category: "Lights",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "lights/on",
      name: "Lights On",
      description: "Turn all shop lights on",
      category: "Lights",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Money ----
    {
      code: "money/add",
      name: "Add Money",
      description: "Add money to the player",
      category: "Money",
      fields: [{ name: "amount", type: "number", defaultValue: "100" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "money/remove",
      name: "Remove Money",
      description: "Remove money from the player",
      category: "Money",
      fields: [{ name: "amount", type: "number", defaultValue: "100" }],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Player ----
    {
      code: "player/teleport_across_road",
      name: "Teleport",
      description: "Teleport the player across the road",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Pricing ----
    {
      code: "prices/decrease",
      name: "Decrease Prices",
      description: "Decrease all product prices by 25%",
      category: "Pricing",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "prices/increase",
      name: "Raise Prices",
      description: "Increase all product prices by 25%",
      category: "Pricing",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Products ----
    {
      code: "product/add",
      name: "Add Product",
      description: "Add a single random product to the first available shelf slot",
      category: "Products",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "product/remove",
      name: "Remove Product",
      description: "Remove a product from shelves",
      category: "Products",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "product/remove_all",
      name: "Remove All Products",
      description: "Remove all products from all shelves",
      category: "Products",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "product/restock_all",
      name: "Restock All Products",
      description: "Restock all shelves to full capacity",
      category: "Products",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "product/spawn",
      name: "Spawn Random Product",
      description: "Spawn a random product on the floor",
      category: "Products",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Shop ----
    {
      code: "shop/close",
      name: "Close Store",
      description: "Close the shop",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "shop/expand",
      name: "Expand Store",
      description: "Unlock the next store room expansion",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "shop/leveldown",
      name: "-1 Store Level",
      description: "Decrease shop level by 1",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "shop/levelup",
      name: "+1 Store Level",
      description: "Increase shop level by 1",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "shop/open",
      name: "Open Store",
      description: "Open the shop for customers",
      category: "Shop",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Warehouse ----
    {
      code: "warehouse/expand",
      name: "Upgrade Storage",
      description: "Unlock the next warehouse room expansion",
      category: "Warehouse",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },

    // ---- Workers ----
    {
      code: "workers/fire_random",
      name: "Fire Random Worker",
      description: "Fire a random hired worker — they drop what they're doing and walk out",
      category: "Workers",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
    {
      code: "workers/hire_random",
      name: "Hire Random Worker",
      description: "Hire a random available worker for free — they walk in and start working",
      category: "Workers",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
  ],
};

export default manifest;
