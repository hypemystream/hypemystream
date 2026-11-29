import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Field, GameManifest, HandlerSource } from "../src/schema";

const LUA_HANDLERS = "games/unreal/Slackers-Carts-of-Glory/lua/slackers_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

const num = (
  name: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
  step?: number,
): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step,
});

const duration = (defaultValue = 15, maximum = 60): Field =>
  num("duration", "Duration (seconds)", defaultValue, 1, maximum, 1);

const strength = (): Field => ({
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  exampleValue: "hard",
  options: [
    { label: "Light", value: "light" },
    { label: "Soft", value: "soft" },
    { label: "Medium", value: "medium" },
    { label: "Hard", value: "hard" },
    { label: "Extreme", value: "extreme" },
  ],
});

const spinDirection = (): Field => ({
  name: "direction",
  label: "Spin direction",
  type: "select",
  defaultValue: "right",
  exampleValue: "left",
  options: [
    { label: "Left", value: "left" },
    { label: "Right", value: "right" },
  ],
});

const sensitive = new Set([
  "cart/flip",
  "cart/freeze",
  "cart/moon_hop",
  "cart/hyper_spin",
  "camera/upside_down",
  "camera/screen_spin",
  "camera/black_and_white",
  "camera/drunk",
  "level/restart",
  "stamina/empty",
  "stamina/rapid_drain",
  "time/hyper_speed",
]);

const helpful = new Set([
  "cart/boost",
  "cart/jump",
  "stamina/refill",
  "stamina/full",
  "stamina/infinite",
  "beer/attach",
  "beer/collect",
  "time/slow_motion",
]);

const cosmeticCategories = new Set(["Camera", "Presentation", "Cosmetics"]);

function command(code: string, name: string, description: string, category: string, fields: Field[] = []): Command {
  const isSensitive = sensitive.has(code);
  const cosmetic = cosmeticCategories.has(category);
  return {
    code,
    name,
    description,
    category,
    fields,
    enabled: true,
    verify: { kind: "log-match", pattern: code, settleMs: 750 },
    design: {
      intent: helpful.has(code) ? "help" : cosmetic ? "cosmetic" : isSensitive ? "challenge" : "chaos",
      intensity: isSensitive ? "high" : category === "Cart Physics" || category === "Stamina" ? "medium" : "low",
      viewerFacing: description,
      streamerSensitive: isSensitive,
    },
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "slackers-carts-of-glory",
  gameId: "game-slackers-carts-of-glory",
  name: "Slackers — Carts of Glory",
  engine: "unreal",
  steamAppId: "2354000",
  mod: {
    port: 6100,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    sourceDir: "games/unreal/Slackers-Carts-of-Glory",
    handlerSources: [
      luaHandlerSource("cart"),
      luaHandlerSource("stamina"),
      luaHandlerSource("beer"),
      luaHandlerSource("camera"),
      luaHandlerSource("level"),
      luaHandlerSource("time"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    detector: "steam:2354000",
    ipcChannels: ["slackers-carts-of-glory:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6100,
    binariesPath: "CartOfGlory/Binaries/Win64",
    exeName: "CartOfGlory-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: {
      variant: "stock",
      sourceTag: "experimental-latest",
      settingsPatch: UE4SS_SETTINGS_PATCH,
    },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: [
    command("cart/boost", "Cart Boost", "The cart surges forward.", "Cart Physics", [strength()]),
    command("cart/side_shove_left", "Side Shove — Left", "The cart is kicked to the left.", "Cart Physics", [
      strength(),
    ]),
    command("cart/side_shove_right", "Side Shove — Right", "The cart is kicked to the right.", "Cart Physics", [
      strength(),
    ]),
    command("cart/reverse_shove", "Reverse Shove", "The cart is shoved backward.", "Cart Physics", [strength()]),
    command("cart/jump", "Cart Jump", "The cart performs its native jump.", "Cart Physics"),
    command("cart/spin", "Cart Spin", "The cart spins horizontally.", "Cart Physics", [spinDirection(), strength()]),
    command("cart/flip", "Cart Flip", "The cart rolls into a violent flip.", "Cart Physics"),
    command("cart/freeze", "Freeze Cart", "The cart's movement is frozen briefly.", "Cart Physics", [duration()]),
    command("cart/slippery", "Slippery Cart", "The cart becomes difficult to control.", "Cart Physics", [duration()]),
    command("cart/mud", "Mud Mode", "Heavy damping makes the cart sluggish.", "Cart Physics", [duration()]),
    command("cart/moon_hop", "Moon Hop", "Gravity switches off briefly as the cart hops upward.", "Cart Physics", [
      duration(6, 15),
    ]),
    command("cart/hyper_spin", "Hyper Spin", "The cart receives an extreme rotational impulse.", "Cart Physics", [
      spinDirection(),
      num("torque", "Torque", 480000, 100000, 1200000, 25000),
    ]),
    command("cart/standing", "Switch Stance", "The rider switches between standing and riding stance.", "Cosmetics", [
      duration(),
      {
        name: "enabled",
        label: "Standing",
        type: "select",
        defaultValue: "true",
        exampleValue: "true",
        options: [
          { label: "Standing", value: "true" },
          { label: "Riding", value: "false" },
        ],
      },
    ]),
    command("stamina/refill", "Refill Stamina", "The stamina meter refills.", "Stamina", [
      num("amount", "Amount", 25, 1, 150, 1),
    ]),
    command("stamina/drain", "Drain Stamina", "The stamina meter drops.", "Stamina", [
      num("amount", "Amount", 25, 1, 150, 1),
    ]),
    command("stamina/full", "Full Stamina", "Stamina is filled to maximum.", "Stamina"),
    command("stamina/empty", "Empty Stamina", "Stamina is emptied immediately.", "Stamina"),
    command("stamina/infinite", "Infinite Stamina", "Stamina stays full temporarily.", "Stamina", [duration()]),
    command("stamina/rapid_drain", "Rapid Stamina Drain", "Stamina drains continuously for a short time.", "Stamina", [
      duration(),
      num("amount", "Drain per pulse", 3, 1, 10, 1),
    ]),
    command("beer/attach", "Attach Drink", "A drink appears in the rider's hand.", "Drinks"),
    command("beer/collect", "Collect Drink", "The rider triggers the native drink pickup action.", "Drinks"),
    command("camera/upside_down", "Upside Down Screen", "The entire game view flips upside down.", "Camera", [
      duration(),
    ]),
    command("camera/screen_spin", "Spin Screen", "The game view continuously spins around.", "Camera", [duration()]),
    command("camera/black_and_white", "Black & White Screen", "The game view loses all colour.", "Camera", [
      duration(),
    ]),
    command("camera/drunk", "Drunk Screen", "The game view sways and rolls unpredictably.", "Camera", [duration()]),
    command("level/restart", "Restart Level", "The current level restarts from the beginning.", "Race Control"),
    command("time/slow_motion", "Slow Motion", "The whole race drops into dramatic slow motion.", "Presentation", [
      duration(10, 30),
      num("scale", "Time scale", 0.35, 0.1, 0.9, 0.05),
    ]),
    command("time/hyper_speed", "Hyper Speed", "The entire game simulation accelerates temporarily.", "Presentation", [
      duration(8, 20),
      num("scale", "Time scale", 1.75, 1.1, 2.5, 0.05),
    ]),
  ],
};

export default manifest;
