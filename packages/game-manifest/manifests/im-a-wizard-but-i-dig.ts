import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { GameManifest, HandlerSource } from "../src/schema";
import { itemsCommands } from "./im-a-wizard-but-i-dig.parts/items";
import { jailCommands } from "./im-a-wizard-but-i-dig.parts/jail";
import { movementCommands } from "./im-a-wizard-but-i-dig.parts/movement";
import { attribution } from "./im-a-wizard-but-i-dig.parts/shared";
import { terrainCommands } from "./im-a-wizard-but-i-dig.parts/terrain";
import { toolsCommands } from "./im-a-wizard-but-i-dig.parts/tools";
import { vitalsCommands } from "./im-a-wizard-but-i-dig.parts/vitals";
import { worldCommands } from "./im-a-wizard-but-i-dig.parts/world";

/**
 * I'm a Wizard, But I Dig (Steam 3471290, UE 5.3, Blueprint gameplay, Voxel Plugin 1.x terrain):
 * UE4SS Lua mod with HMAC-signed HTTP on 127.0.0.1:6158.
 *
 * Commands live in one file per category under ./im-a-wizard-but-i-dig/ (terrain, movement, vitals,
 * items, tools, world, jail) so several agents can extend the set in parallel without touching this file.
 * Each category maps to one Lua feature module (lua/wd_<category>.lua).
 *
 * See games/unreal/Im-a-Wizard-But-I-Dig/README.md and docs/event-design.md.
 */
const DIR = "games/unreal/Im-a-Wizard-But-I-Dig/lua";
const source = (prefix: string): HandlerSource => ({
  path: `${DIR}/wd_${prefix}.lua`,
  prefix: `${prefix}/`,
  pattern: `"${prefix}/([a-z_]+)"`,
});

// Category order is part of the verify-game T4 spec (it fires in manifest order). Tools go last: Instant
// Level Up opens the game's LEVEL UP picker, which pauses the game, and the core holds every gift while it
// is open (phase "levelup"), so nothing may be verified after it.
const commands = [
  ...terrainCommands,
  ...movementCommands,
  ...vitalsCommands,
  ...itemsCommands,
  ...worldCommands,
  ...jailCommands,
  ...toolsCommands,
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "im-a-wizard-but-i-dig",
  gameId: "game-im-a-wizard-but-i-dig",
  name: "I'm a Wizard, But I Dig",
  engine: "unreal",
  steamAppId: "3471290",
  mod: {
    stagingAutopublish: true,
    port: 6158,
    pathPrefix: "/api",
    hmacRequired: true,
    sourceDir: "games/unreal/Im-a-Wizard-But-I-Dig",
    handlerSources: ["terrain", "movement", "vitals", "items", "tools", "world", "jail"].map(source),
  },
  // UE4SS Lua mod: we own Mods/<modFolder> and depend on the shared UE4SS runtime.
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    detector: "steam:3471290",
    ipcChannels: ["im-a-wizard-but-i-dig:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6158,
    binariesPath: "IAWBID/Binaries/Win64",
    exeName: "IAWBID-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // Built and proven on the experimental line (UE4SS_v3.0.1 Beta, git 83330635). The stock v3.0.1
    // release (d935b5b) breaks spawning, voxel calls and the HUD widget, so never pin it.
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: commands.map((command) => ({ ...command, fields: [...command.fields, attribution] })),
};

export default manifest;
