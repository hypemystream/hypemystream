import type { GameManifest, HandlerSource } from "../src/schema";

// Every dispatchable code lives as a string literal in the kCommands table
// of the dispatcher; one handlerSource per namespace lets verify T2 diff
// manifest codes against that table.
const DISPATCHER = "games/gta/Sky-KOTH/gamemodes/Commands/CommandDispatcher.cpp";
const dispatcherSource = (prefix: string): HandlerSource => ({
  path: DISPATCHER,
  prefix: `${prefix}/`,
  pattern: `\\{"${prefix}/([a-z0-9_]+)"`,
});

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "gta-v-sky-koth",
  gameId: "game-gta-v-sky-koth",
  name: "GTA V: Sky King of the Hill",
  engine: "gta",
  mod: {
    // false until the mod:ship lockfile flow is adopted (the lockfile-managed
    // declaration test requires a checked-in lock for autopublish games);
    // dashboard upload path applies until then.
    stagingAutopublish: false,
    port: 9882,
    pathPrefix: "",
    hmacRequired: true,
    handlerSources: [dispatcherSource("arena"), dispatcherSource("player")],
    sourceDir: "games/gta/Sky-KOTH",
    buildInputs: ["games/gta/shared"],
  },
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
    sharedRuntime: "scripthookv",
  },
  engineConfig: {
    engine: "gta",
    steamAppIds: { legacy: "271590", enhanced: "3240220" },
    port: 9882,
    modPlugin: "HypeMyStreamGTA-KotH.asi",
    antiCheat: {
      type: "launch-flag",
      flag: "-nobattleye",
      steamAppId: "271590",
      label: "BattlEye",
    },
    // Same Epic SKU declaration as gta-v-mt-chiliad — one physical GTA V Legacy install serves
    // every GTA V manifest, so the Epic statement must match across all of them.
    stores: {
      epic: { antiCheat: null, launch: "epic-launcher-uri" },
    },
    ipcDirs: [],
  },
  commands: [
    {
      code: "arena/build_probe",
      name: "Build Probe Ramp",
      description:
        "Build the Sky King of the Hill geometry probe: an eight-lane suspended container ramp with banked sides, ready to climb.",
      category: "Arena",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff" as const,
        settleMs: 750,
        assert: 'after.commandsExecuted > before.commandsExecuted && after.lastCommand === "arena/build_probe"',
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "A giant eight-lane container ramp appears in the sky, ready to climb.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/reset_to_start",
      name: "Teleport to Ramp Start",
      description: "Teleport the runner back to the bottom of the ramp with a short reset.",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff" as const,
        settleMs: 750,
        assert: 'after.commandsExecuted > before.commandsExecuted && after.lastCommand === "player/reset_to_start"',
      },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The runner flashes back to the bottom of the ramp and has to climb again.",
        streamerSensitive: true,
      },
    },
  ],
};

export default manifest;
