import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Field, GameManifest } from "../src/schema";

const attribution: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  exampleValue: "TestViewer",
  options: [
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
    { label: "Hidden", value: "hidden" },
  ],
  ui: { control: "segmented" },
};

const manifest: GameManifest = {
  // Solo release: Standalone and native sorting modes 1/2/3. Hosted co-op and PvP are deferred.
  manifestVersion: 1,
  slug: "paver-tidy-up-together",
  gameId: "game-paver-tidy-up-together",
  name: "Paver: Tidy Up Together",
  engine: "unreal",
  steamAppId: "5120650",
  mod: {
    port: 6136,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      {
        path: "games/unreal/Paver-Tidy-Up-Together/lua/pv_handlers.lua",
        prefix: "effect/",
        pattern: 'credited\\("effect/([^"]+)"',
      },
      {
        path: "games/unreal/Paver-Tidy-Up-Together/lua/pv_handlers.lua",
        prefix: "player/",
        pattern: 'credited\\("player/([^"]+)"',
      },
      {
        path: "games/unreal/Paver-Tidy-Up-Together/lua/pv_handlers.lua",
        prefix: "game/",
        pattern: 'credited\\("game/([^"]+)"',
      },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  engineConfig: {
    engine: "unreal",
    port: 6136,
    binariesPath: "PaverTogether/Binaries/Win64",
    exeName: "PaverTogether-Win64-Shipping.exe",
    modFolder: "HMSPaverTidyUpTogether",
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  // Stateful QA prepares real stock, removes some, releases jail, rescues the timer, then resets last.
  commands: [
    {
      code: "effect/add-tiles",
      name: "Add Tiles to Plan",
      description: "Sets loose pavers into their matching plaza slots. Any amount, up to the whole plaza.",
      category: "Stock",
      fields: [
        {
          name: "amount",
          label: "Amount",
          type: "number",
          defaultValue: "25",
          exampleValue: "25",
          minimum: 1,
          step: 1,
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 9000,
        assert:
          "after.tiles.added - before.tiles.added >= Number(params.amount) && after.stock.placed - before.stock.placed >= Number(params.amount) && after.tiles.last.census.conserved === true",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Pavers glide into their matching castle plaza slots.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/remove-tiles",
      name: "Remove Tiles from Plan",
      description: "Pops placed pavers out of the plaza plan so they need sorting again. Any amount.",
      category: "Stock",
      fields: [
        {
          name: "amount",
          label: "Amount",
          type: "number",
          defaultValue: "25",
          exampleValue: "5",
          minimum: 1,
          step: 1,
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 9000,
        assert:
          "after.tiles.removed - before.tiles.removed >= Number(params.amount) && before.stock.placed - after.stock.placed >= Number(params.amount) && after.tiles.last.census.conserved === true && after.stock.held === 0",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Placed pavers pop out of the plaza and scatter across the stones.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/empty-all",
      name: "Empty Plaza Plan",
      description: "Returns every placed paver in the current plaza plan to loose tiles.",
      category: "Stock",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 9000,
        assert:
          "after.tiles.emptyRuns > before.tiles.emptyRuns && after.tiles.removed > before.tiles.removed && after.stock.placed === 0 && after.tiles.last.census.conserved === true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The plaza plan empties and the pavers need sorting again.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/jail",
      name: "Jail Player",
      description: "Locks the streamer in a royal castle gaol above the plaza. More Jail gifts add time.",
      category: "Player",
      fields: [
        {
          name: "duration",
          label: "Duration (seconds)",
          type: "number",
          defaultValue: "30",
          exampleValue: "10",
          minimum: 1,
          step: 1,
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.space.active === true && after.space.parts > 0 && (after.space.jailed > before.space.jailed || after.space.extended > before.space.extended)",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is locked in a barred castle gaol until the timer runs out.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/jailbreak",
      name: "Break Jail",
      description: "Opens the gaol early and returns the streamer to where they were.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.space.active === false && after.space.parts === 0 && after.space.released > before.space.released",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Chat opens the gaol and the streamer returns to sorting.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/teleport-random",
      name: "Random Teleport",
      description: "Teleports the streamer to a random spot in the plaza. Waits until any jail ends.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.space.teleported > before.space.teleported && (after.player.x !== before.player.x || after.player.y !== before.player.y || after.player.z !== before.player.z)",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer suddenly moves to another part of the castle plaza.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/timer",
      name: "Reset Game Timer",
      description: "Starts a reset countdown while the streamer keeps sorting. Reset Game Save stops it.",
      category: "Game",
      fields: [
        {
          name: "seconds",
          label: "Duration (seconds)",
          type: "number",
          defaultValue: "60",
          exampleValue: "60",
          minimum: 1,
          step: 1,
        },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert:
          "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.paused === false && (after.reset.countdowns > before.reset.countdowns || after.reset.extended > before.reset.extended)",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A royal countdown: when it hits zero the plaza resets unless chat saves it.",
        streamerSensitive: true,
      },
    },
    {
      code: "game/save",
      name: "Reset Game Save",
      description: "Saves the plaza and cancels any running reset countdown.",
      category: "Game",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert:
          "after.reset.saved > before.reset.saved && after.reset.phase === 'idle' && after.reset.last.phase === 'saved' && after.reset.last.savedBytes > 0",
      },
      design: {
        intent: "help",
        intensity: "high",
        viewerFacing: "The plaza is saved and any reset countdown is called off.",
        streamerSensitive: false,
      },
    },
    {
      code: "game/reset",
      name: "Reset Game",
      description: "Wipes the plaza and starts it fresh, with every paver back in the pile.",
      category: "Game",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 45000,
        assert:
          "after.reset.completed > before.reset.completed && after.reset.phase === 'idle' && after.reset.last.phase === 'fresh' && after.stock.placed === 0 && after.lifecycle.map === before.lifecycle.map && after.inWorld === true",
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The plaza starts over with every paver back in the pile.",
        streamerSensitive: true,
      },
    },
  ],
};

manifest.commands = manifest.commands.map((command) => ({ ...command, fields: [...command.fields, attribution] }));
export default manifest;
