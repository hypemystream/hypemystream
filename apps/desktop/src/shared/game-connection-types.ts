import { parseGtaEngineConfig, parseUnityEngineConfig } from "@hms/game-manifest";

export const GAME_META = {
  "log-riders": { label: "Log Riders", engine: "unity" },
  valheim: { label: "Valheim", engine: "unity" },
  "supermarket-simulator": { label: "Supermarket Simulator", engine: "unity" },
  "tcg-card-shop-simulator": { label: "TCG Card Shop Simulator", engine: "unity" },
  "megastore-simulator": { label: "MegaStore Simulator", engine: "unity" },
  "megastore-tidy-up-together": { label: "Megastore: Tidy Up Together", engine: "unity" },
  "bunker-tidy-up": { label: "Bunker Tidy Up", engine: "unity" },
  "post-office-tidy-up": { label: "Post Office Tidy Up!", engine: "unity" },
  "powerwash-simulator": { label: "PowerWash Simulator", engine: "unity" },
  "sandwich-simulator": { label: "Sandwich Simulator", engine: "unreal" },
  "shelve-the-potions": { label: "Shelve the Potions!", engine: "unity" },
  "waterpark-simulator": { label: "Waterpark Simulator", engine: "unity" },
  "baby-steps": { label: "Baby Steps", engine: "unity" },
  "egging-on": { label: "Egging On", engine: "unity" },
  "potato-simulato": { label: "Potato Simulato: Together Co-op", engine: "unity" },
  "only-climb-better-together": { label: "Only Climb: Better Together", engine: "unreal" },
  "getting-over-it": { label: "Getting Over It", engine: "unity" },
  "minecraft-survival": { label: "Survival", engine: "minecraft" },
  "gta-san-andreas-definitive": { label: "GTA San Andreas: Chaos Mode", engine: "gta" },
  "gta-san-andreas-mt-chiliad": { label: "GTA San Andreas: Mt Chiliad", engine: "gta" },
  "gta-chiliad": { label: "GTA V Legacy: Mt Chiliad", engine: "gta" },
  "gta-chiliad-v2": { label: "GTA V Legacy: Mt Chiliad V2", engine: "gta" },
  "gta-chaos": { label: "GTA V Legacy: Chaos Mode", engine: "gta" },
  "palworld-survival": { label: "Palworld", engine: "unreal" },
  "wrap-house-simulator": { label: "Wrap House Simulator", engine: "unreal" },
  "blind-box-shop-simulator": { label: "Blind Box Shop Simulator", engine: "unity" },
  "scarlet-skips": { label: "Scarlet Skips", engine: "unreal" },
  "driving-is-hard": { label: "Driving Is Hard", engine: "unity" },
  "dont-drop-the-cake": { label: "Don't Drop The Cake", engine: "unreal" },
  "flipping-is-hard": { label: "Flipping is Hard Demo (Archived)", engine: "unity" },
  "flipping-is-hard-full": { label: "Flipping is Hard", engine: "unity" },
  "can-em-all": { label: "Can 'Em All", engine: "unity" },
  "fruit-mountain": { label: "Fruit Mountain", engine: "unity" },
  "wheel-make-it": { label: "Wheel Make It Demo", engine: "unity" },
  "get-to-work": { label: "Get To Work", engine: "unity" },
  "how-to-fish": { label: "How to Fish", engine: "unity" },
  "leaf-it-alone": { label: "Leaf it Alone", engine: "unity" },
  raft: { label: "Raft", engine: "unity" },
  repo: { label: "R.E.P.O.", engine: "unity" },
  "wheel-world": { label: "Wheel World", engine: "unity" },
  "hogwarts-legacy": { label: "Hogwarts Legacy", engine: "unreal" },
  "meccha-chameleon": { label: "Meccha Chameleon", engine: "unreal" },
  "supermarket-chaos": { label: "Supermarket Chaos", engine: "unity" },
  "call-of-duty-black-ops-3-zombies": {
    label: "Call of Duty: Black Ops III Zombies",
    engine: "call_of_duty_zombies",
  },
  "chained-together": { label: "Chained Together", engine: "unreal" },
  "marble-trap": { label: "Marble Trap", engine: "unity" },
  "seven-days-to-die": { label: "7 Days to Die", engine: "unity" },
  "climb-with-wheelbarrow": { label: "Climb With Wheelbarrow", engine: "unreal" },
  "slackers-carts-of-glory": { label: "Slackers — Carts of Glory", engine: "unreal" },
  "tuk-tuk-race": { label: "Tuk Tuk Race", engine: "unity" },
  "roblox-marble-run": { label: "HMS - Marble Run", engine: "roblox" },
  "roblox-parkour": { label: "Roblox: Parkour", engine: "roblox" },
  "roblox-tidy-up": { label: "HMS - Tidy Up", engine: "roblox" },
  "roblox-backrooms": { label: "HMS - Backrooms Parkour", engine: "roblox" },
  "escape-the-backrooms": { label: "Escape the Backrooms", engine: "unreal" },
  "return-to-moria": { label: "Return to Moria", engine: "unreal" },
  "spider-man-remastered": { label: "Marvel's Spider-Man Remastered", engine: "insomniac" },
  "retro-rewind": { label: "Retro Rewind", engine: "unreal" },
  "handstand-hank": { label: "Handstand Hank", engine: "unreal" },
  "shelves-and-sorcery": { label: "Shelves and Sorcery", engine: "unreal" },
  "better-mart": { label: "Better Mart Simulator", engine: "unreal" },
  "paver-tidy-up-together": { label: "Paver: Tidy Up Together", engine: "unreal" },
  "sort-the-capybaras": { label: "Sort The Capybaras", engine: "unreal" },
  "dumb-ways-to-build": { label: "Dumb Ways to Build", engine: "unity" },
  "too-many-toys": { label: "Too Many Toys!", engine: "unity" },
  "hamster-ballers": { label: "Hamster Ballers", engine: "unity" },
  "needle-in-a-haystack": { label: "Needle In A Haystack", engine: "unity" },
  "too-many-balls": { label: "Too Many Balls", engine: "unity" },
  "one-million-coins": { label: "One Million Coins", engine: "unity" },
  "shred-a-billion": { label: "SHRED A BILLION", engine: "unity" },
  "paddle-paddle-paddle": { label: "Paddle Paddle Paddle", engine: "unity" },
  "find-the-needle": { label: "Find The Needle", engine: "godot" },
  "quarantine-zone": { label: "Quarantine Zone: The Last Check", engine: "unreal" },
};

Object.fromEntries(Object.entries(GAME_META).map(([id, meta]) => [id, meta.label]));
const ALL_GAME_IDS = Object.keys(GAME_META);

export function getGameEngine(gameId) {
  return GAME_META[gameId].engine;
}

function gameNameToId(name2) {
  const lower = name2.toLowerCase();
  for (const [id, meta] of Object.entries(GAME_META)) {
    if (meta.label.toLowerCase() === lower) return id;
  }
  return null;
}

export function resolveModEngine(apiGameId, apiEngine, gameName) {
  if (ALL_GAME_IDS.includes(apiGameId)) {
    return getGameEngine(apiGameId);
  }
  const desktopId = gameName ? gameNameToId(gameName) : null;
  if (desktopId) return getGameEngine(desktopId);
  if (apiEngine) return apiEngine;
  return null;
}

const ENGINE_CAPABILITIES = {
  unreal: {
    transportKind: "localhost-http",
    detect: true,
    installRuntime: true,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: true,
  },
  unity: {
    transportKind: "localhost-http",
    detect: true,
    installRuntime: false,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: false,
  },
  gta: {
    transportKind: "localhost-http",
    detect: true,
    installRuntime: true,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: false,
  },
  minecraft: {
    transportKind: "localhost-http",
    detect: false,
    installRuntime: false,
    installMod: false,
    launch: false,
    probeLiveness: false,
    deepClean: false,
  },
  // Insomniac titles: detect (Steam) + installMod (winmm proxy + HMS DLL in the game root) + launch
  // (Steam URI). The proxy ships inside the mod archive, so there is no separate runtime step.
  insomniac: {
    transportKind: "localhost-http",
    detect: true,
    installRuntime: false,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: false,
  },
  godot: {
    transportKind: "localhost-http",
    detect: true,
    installRuntime: false,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: false,
  },
  call_of_duty_zombies: {
    transportKind: "game-inbox",
    detect: true,
    installRuntime: false,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: false,
    steamOnly: true,
  },
  roblox: {
    transportKind: "http-relay",
    detect: false,
    installRuntime: false,
    installMod: false,
    launch: false,
    probeLiveness: true,
    deepClean: false,
  },
  http_webhook: {
    transportKind: "http-relay",
    detect: false,
    installRuntime: false,
    installMod: false,
    launch: false,
    probeLiveness: true,
    deepClean: false,
  },
  keyboard: {
    transportKind: null,
    detect: false,
    installRuntime: false,
    installMod: false,
    launch: false,
    probeLiveness: false,
    deepClean: false,
  },
  // hms-internal: HMS-owned game hosted in-app. No Steam detect, no shared runtime; we download +
  // install the web bundle and launch a hosted window. Transport mirrors http_webhook (outbound-url);
  // connection is the hosted window's open/ready state (pushed, not probed) — so no probeLiveness here.
  "hms-internal": {
    transportKind: "http-relay",
    detect: false,
    installRuntime: false,
    installMod: true,
    launch: true,
    probeLiveness: false,
    deepClean: false,
  },
  // hms-remote: HMS-owned game hosted REMOTELY (served from a URL, never downloaded). No detect, no
  // install — only launch (opens a window pointed at the remote bundle). Transport mirrors hms-internal
  // (outbound-url → loopback bridge); connection is the hosted window's open/ready state (pushed).
  "hms-remote": {
    transportKind: "http-relay",
    detect: false,
    installRuntime: false,
    installMod: false,
    launch: true,
    probeLiveness: false,
    deepClean: false,
  },
};

export function capabilitiesForEngine(engine) {
  if (!engine) return null;
  return ENGINE_CAPABILITIES[engine] ?? null;
}

export function gtaProfileForGame(game2) {
  if (game2.engine !== "gta") return null;
  const config = parseGtaEngineConfig(game2.engineConfig);
  if (config?.profile === "san-andreas-de" || config?.profile === "san-andreas-de-native") return config.profile;
  return "gta-v";
}

export function runtimeCopyForEngine(engine) {
  switch (engine) {
    case "unreal":
      return { name: "UE4SS", addons: "UE4SS mods" };
    case "unity":
      return { name: "BepInEx", addons: "BepInEx plugins" };
    case "gta":
      return {
        name: "GTA Runtime",
        addons: "GTA script mods",
        details:
          "Installs ScriptHookV, the ASI Loader, and this mode's required dependencies (including ChaosMod V when needed).",
      };
    default:
      return null;
  }
}

export function runtimeCopyForGame(game2) {
  if (game2.engine === "unity" && parseUnityEngineConfig(game2.engineConfig)) return null;
  if (gtaProfileForGame(game2) === "san-andreas-de-native") return null;
  if (gtaProfileForGame(game2) === "san-andreas-de") {
    return {
      name: "CLEO Redux + Ultimate ASI Loader",
      addons: "CLEO scripts and ASI plugins",
      details:
        "Installs CLEO Redux and Ultimate ASI Loader, the modding runtimes required by Grand Theft Auto: San Andreas – The Definitive Edition.",
    };
  }
  return runtimeCopyForEngine(game2.engine);
}

export function probeAttributionForEngine(engine) {
  if (engine === "call_of_duty_zombies") return "game-id";
  if (ENGINE_CAPABILITIES[engine]?.transportKind !== "localhost-http") return null;
  return engine === "unity" ? "slug-match" : "port";
}
