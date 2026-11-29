import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { GameManifest, HandlerSource } from "../src/schema";

const LUA_MAIN = "games/unreal/Meccha-Chameleon/lua/main.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_MAIN,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

/**
 * Meccha Chameleon (UE 5.6) — UE4SS Lua mod with HMAC-signed HTTP on
 * 127.0.0.1:6096.
 *
 * UE 5.6 quirks this game bakes into its engine config (first 5.6 title in the
 * registry — Sandwich/Only Climb are 5.5/5.x and need neither):
 *   - `ue4ss.sourceTag: "experimental-latest"` — the stock v3.0.1 release
 *     predates 5.6 and its scan fatally times out; only the experimental
 *     channel injects.
 *   - The install must also carry `ue4ss/UE4SS_Signatures/StaticConstructObject.lua`
 *     (UE 5.6 refactored that function's signature; the AOB override lives in
 *     games/unreal/Meccha-Chameleon/ue4ss/UE4SS_Signatures/) and must disable
 *     the bundled CheatManagerEnabler/ConsoleEnabler/ConsoleCommands example
 *     mods — their native ClientRestart hooks break pawn possession (dead
 *     input) on this game.
 *
 * Steam folder is "MECCHA CHAMELEON"; the UE module dir is "Chameleon" and the
 * shipping exe is PenguinHotel-Win64-Shipping.exe (internal project name).
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "meccha-chameleon",
  gameId: "game-meccha-chameleon",
  name: "Meccha Chameleon",
  engine: "unreal",
  steamAppId: "4704690",
  mod: {
    stagingAutopublish: true,
    // 6096 — next free port: Palworld 6091, Sandwich 6092, Only Climb 6093, Wrap House 6094, Hogwarts 6095.
    port: 6096,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("movement"),
      luaHandlerSource("pose"),
      luaHandlerSource("taunt"),
      luaHandlerSource("screen"),
      luaHandlerSource("clone"),
      luaHandlerSource("paint"),
      luaHandlerSource("camera"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    ipcChannels: ["meccha-chameleon:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6096,
    binariesPath: "Chameleon/Binaries/Win64",
    exeName: "PenguinHotel-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: {
      variant: "stock",
      sourceTag: "experimental-latest",
      settingsPatch: {
        ...UE4SS_SETTINGS_PATCH,
        EnableHotReloadSystem: "0",
        EnableAutoReloadingLuaMods: "0",
      },
    },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: [
    // ---- Movement ----
    // Single fixed (light) strength: heavier launches can wedge the pawn into
    // geometry even with the trace clamp, so the tiers were removed by design.
    {
      code: "movement/left",
      name: "Move Left",
      description: "Give the chameleon a light shove to the left",
      category: "Movement",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "movement/right",
      name: "Move Right",
      description: "Give the chameleon a light shove to the right",
      category: "Movement",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Poses ----
    // The game's emotes are unnamed internally (numbered assets, icon-only radial
    // menu). The original 18 labels came from a screenshot pass; newer assets keep
    // stable numbered labels until they receive the same visual labeling pass.
    {
      code: "pose/set",
      name: "Pose",
      description: "Make the chameleon strike a pose — pick from all 35",
      category: "Poses",
      fields: [
        {
          name: "number",
          type: "select",
          defaultValue: "1",
          exampleValue: "7",
          options: [
            { label: "Hands Up", value: "1" },
            { label: "Bow Down", value: "2" },
            { label: "Play Dead", value: "3" },
            { label: "Sitting", value: "4" },
            { label: "Lying Down", value: "5" },
            { label: "Leaning Forward", value: "6" },
            { label: "Flex", value: "7" },
            { label: "Hand on Hip", value: "8" },
            { label: "Bridge", value: "9" },
            { label: "T-Pose", value: "10" },
            { label: "Splits", value: "11" },
            { label: "Lean Back", value: "12" },
            { label: "Touch Toes", value: "13" },
            { label: "Raise Hand", value: "14" },
            { label: "Squat", value: "15" },
            { label: "Meditate", value: "16" },
            { label: "Balance", value: "17" },
            { label: "Curl Up", value: "18" },
            { label: "Pose 19", value: "19" },
            { label: "Pose 20", value: "20" },
            { label: "Pose 21", value: "21" },
            { label: "Pose 22", value: "22" },
            { label: "Pose 23", value: "23" },
            { label: "Pose 24", value: "24" },
            { label: "Pose 25", value: "25" },
            { label: "Pose 26", value: "26" },
            { label: "Pose 27", value: "27" },
            { label: "Pose 28", value: "28" },
            { label: "Pose 29", value: "29" },
            { label: "Pose 30", value: "30" },
            { label: "Pose 31", value: "31" },
            { label: "Pose 32", value: "32" },
            { label: "Pose 33", value: "33" },
            { label: "Pose 34", value: "34" },
            { label: "Pose 35", value: "35" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "pose/random",
      name: "Random Pose",
      description: "Make the chameleon strike a random pose — could be any of the 35",
      category: "Poses",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Taunt ----
    // Same replicated Provocation(Local) → Server RPC chain the in-game "1" key
    // fires, so every player in the lobby hears the cry.
    {
      code: "taunt/trigger",
      name: "Taunt",
      description: "Force the chameleon to taunt out loud — every player in the lobby hears it",
      category: "Taunt",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Screen ----
    {
      code: "screen/flip",
      name: "Flip Screen",
      description: "Turn the streamer's screen upside down for a while",
      category: "Screen",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Clone ----
    // Drives the game's own decoy system (CopyCreate/CopyDelete buttons): the decoy
    // copies the current disguise incl. pose + paint. The MOD enforces the spawn
    // cooldown (2s) and max-decoy cap (2) — the raw native spawn path it calls
    // bypasses the game's own checks, which live upstream in its input handling
    // (rapid unguarded fires crashed the game in the field; fixed in mod v0.2).
    {
      code: "clone/create",
      name: "Place Clone",
      description: "Drop a decoy clone of the chameleon's current disguise where it stands",
      category: "Clone",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "clone/remove",
      name: "Remove Clones",
      description: "Delete the chameleon's decoy clones — right when they were counting on them",
      category: "Clone",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "movement/freeze",
      name: "Freeze",
      description: "Freeze the chameleon in place — no moving until the timer runs out",
      category: "Movement",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "15" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "movement/jump",
      name: "Jump",
      description: "Pop the chameleon into the air — whether it wanted to or not",
      category: "Movement",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "screen/grayscale",
      name: "Black & White",
      description: "Drain all colour from the streamer's screen — brutal in a game about matching colours",
      category: "Screen",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Camera ----
    {
      code: "camera/tunnel",
      name: "Tunnel Vision",
      description: "Crush the streamer's view to a keyhole — good luck spotting anything",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "camera/fisheye",
      name: "Fisheye",
      description: "Blow the streamer's view out to a warped fisheye lens",
      category: "Camera",
      fields: [{ name: "seconds", type: "number", defaultValue: "12", exampleValue: "20" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Paint ----
    {
      code: "paint/clean",
      name: "Clean Paint",
      description: "Strip all paint off the chameleon — back to the default colour, cover blown",
      category: "Paint",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "paint/color",
      name: "Color Body",
      description: "Paint the chameleon's whole body a chosen colour",
      category: "Paint",
      fields: [
        {
          name: "color",
          type: "select",
          defaultValue: "red",
          exampleValue: "pink",
          options: [
            { label: "Red", value: "red" },
            { label: "Orange", value: "orange" },
            { label: "Yellow", value: "yellow" },
            { label: "Green", value: "green" },
            { label: "Blue", value: "blue" },
            { label: "Cyan", value: "cyan" },
            { label: "Purple", value: "purple" },
            { label: "Pink", value: "pink" },
            { label: "White", value: "white" },
            { label: "Black", value: "black" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "paint/random",
      name: "Random Color",
      description: "Paint the chameleon's whole body a random colour — camouflage roulette",
      category: "Paint",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
  ],
};

export default manifest;
