import type { GameManifest } from "../src/schema";
import { BLACK_OPS_3_COMMANDS } from "./generated/call-of-duty-black-ops-3-protocol";

/**
 * Call of Duty: Black Ops III Zombies uses Treyarch's built-in mod loader; customers do not need
 * Mod Tools. The desktop installs the compiled fastfiles as one owned `mods/hypemystream` folder,
 * launches the Steam game with that fs_game selected, and dispatches validated events through the
 * mod's F8 config inbox while tailing the game-root console log for acknowledgements.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "call-of-duty-black-ops-3-zombies",
  gameId: "game-call-of-duty-black-ops-3-zombies",
  name: "Call of Duty: Black Ops III Zombies",
  engine: "call_of_duty_zombies",
  steamAppId: "311210",
  mod: {
    // The accepted ModShip lockfile is the sole staging binary authority for this game.
    stagingAutopublish: true,
    // Required legacy manifest metadata only; the game-inbox transport has no localhost listener.
    port: 1024,
    pathPrefix: "",
    hmacRequired: false,
    handlerSources: [],
    sourceDir: "games/call-of-duty-zombies/Black-Ops-3",
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "mods/{modFolder}",
  },
  desktop: {
    detector: "steam:311210",
    ipcChannels: [],
  },
  engineConfig: {
    engine: "call_of_duty_zombies",
    profile: "black-ops-3",
    exeName: "BlackOps3.exe",
    processName: "BlackOps3",
    modFolder: "hypemystream",
    install: {
      root: "game",
      path: "mods/hypemystream",
    },
    transport: {
      kind: "bo3-config-inbox",
      eventFile: "mods/hypemystream/hms_event.cfg",
      logFile: "console_mp.log",
      triggerKey: "F8",
    },
    launchArgs: [
      "+set",
      "fs_game",
      "hypemystream",
      "+set",
      "developer",
      "1",
      "+set",
      "developer_script",
      "1",
      "+set",
      "logfile",
      "2",
      "+set",
      "com_introplayed",
      "1",
    ],
  },
  commands: BLACK_OPS_3_COMMANDS,
};

export default manifest;
