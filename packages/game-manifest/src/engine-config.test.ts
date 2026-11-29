import { describe, expect, it } from "vitest";
import {
  GTA_V_EDITIONS,
  engineConfigSchema,
  gtaVEditionOf,
  parseCallOfDutyZombiesEngineConfig,
  parseGtaEngineConfig,
  parseHmsInternalEngineConfig,
  parseHmsRemoteEngineConfig,
  parseMinecraftEngineConfig,
  parseUnityEngineConfig,
} from "./engine-config";

const VALID_UNITY = {
  engine: "unity",
  port: 6098,
  loader: {
    kind: "tfp-native",
    modFolder: "Mods/Rarvibe",
    marker: "EmbeddedServerPlugin.dll",
  },
  exeName: "7DaysToDie.exe",
  antiCheat: { type: "direct-exe", steamAppId: "251570", label: "Easy Anti-Cheat" },
};

describe("parseUnityEngineConfig", () => {
  it("accepts a strict TFP-native loader contract", () => {
    expect(parseUnityEngineConfig(VALID_UNITY)).toEqual(VALID_UNITY);
    expect(engineConfigSchema.safeParse(VALID_UNITY).success).toBe(true);
    expect(parseUnityEngineConfig({ ...VALID_UNITY, exeName: undefined })).toBeNull();
  });

  it("keeps legacy Unity rows permissive when they omit the engine discriminator", () => {
    expect(engineConfigSchema.safeParse({ port: 6090 }).success).toBe(true);
    expect(parseUnityEngineConfig({ port: 6090 })).toBeNull();
  });

  it("rejects traversal, absolute paths, unsafe executable names, and incomplete Unity configs", () => {
    expect(
      parseUnityEngineConfig({
        ...VALID_UNITY,
        loader: { ...VALID_UNITY.loader, modFolder: "../Mods/Rarvibe" },
      }),
    ).toBeNull();
    expect(
      parseUnityEngineConfig({
        ...VALID_UNITY,
        loader: { ...VALID_UNITY.loader, marker: "C:/outside.dll" },
      }),
    ).toBeNull();
    expect(parseUnityEngineConfig({ ...VALID_UNITY, exeName: "../7DaysToDie.exe" })).toBeNull();
    expect(engineConfigSchema.safeParse({ engine: "unity", port: 6098 }).success).toBe(false);
  });

  it("accepts a none loader and rejects an unknown loader kind", () => {
    const none = {
      engine: "unity",
      port: 6139,
      loader: { kind: "none", modFolder: "HypeMyStream/LeafItAlone", marker: "Leaf.NativeBootstrap.dll" },
      antiCheat: null,
    };
    expect(parseUnityEngineConfig(none)).toEqual(none);
    expect(engineConfigSchema.safeParse(none).success).toBe(true);
    // the retired injector's fields and unknown kinds are rejected (strict discriminated union)
    expect(parseUnityEngineConfig({ ...none, loader: { ...none.loader, exe: "Leaf it Alone.exe" } })).toBeNull();
    expect(parseUnityEngineConfig({ ...none, loader: { ...none.loader, kind: "post-launch-inject" } })).toBeNull();
  });
});

const VALID_GTA = {
  engine: "gta",
  steamAppIds: { legacy: "271590", enhanced: "3240220" },
  port: 7901,
  modPlugin: "HypeMyStreamGTA-KotH.asi",
  antiCheat: { type: "launch-flag", flag: "-nobattleye", steamAppId: "271590", label: "BattlEye" },
  ipcDirs: [],
};

const VALID_GTA_SAN_ANDREAS = {
  engine: "gta",
  profile: "san-andreas-de",
  steamAppId: "1547000",
  baseGameName: "Grand Theft Auto: San Andreas – The Definitive Edition",
  binariesPath: "Gameface/Binaries/Win64",
  launcherExe: "PlayGTASanAndreas.exe",
  epicAppName: "0828ecd4297c4f89bfcc45420e695b67",
  port: 9880,
  modPlugin: "Gameface/Binaries/Win64/CLEO/CLEO_PLUGINS/HypeMyStreamSanAndreas64.cleo",
  modFiles: [
    "Gameface/Binaries/Win64/CLEO/CLEO_PLUGINS/HypeMyStreamSanAndreas64.cleo",
    "Gameface/Binaries/Win64/CLEO/HypeMyStreamSanAndreas/mod.json",
    "Gameface/Binaries/Win64/CLEO/HypeMyStreamSanAndreas/index.js",
    "Gameface/Binaries/Win64/CLEO/HypeMyStreamSanAndreas/menu-coordinator.mjs",
    "Gameface/Binaries/Win64/CLEO/HypeMyStreamSanAndreas/survival.fxt",
  ],
  antiCheat: null,
  ipcDirs: ["Gameface/Binaries/Win64/CLEO/HypeMyStreamSanAndreas"],
  runtimes: {
    cleoRedux: {
      version: "1.5.0",
      url: "https://github.com/cleolibrary/CLEO-Redux/releases/download/1.5.0/cleo_redux_1.5.0.x64.zip",
      sha256: "22a43227d991f2b0795d8606986c2c04b11d56c7c612a1a3c2af845c4777dd77",
      runtimeSha256: "0f64d8577c50abf08289ae7f9234e6a5409719af1d2a6ed40119af2001c3b738",
      iniFilesSha256: "e4c7b510d834ba1ffea6d034d06ec887c04f337b769f6ee3e3f11df1bbb0f600",
      inputSha256: "d90278a3560070b8a84fe74af429212418540b134983523dc7a557421389943f",
    },
    ultimateAsiLoader: {
      version: "9.7.2",
      url: "https://github.com/ThirteenAG/Ultimate-ASI-Loader/releases/download/v9.7.2/Ultimate-ASI-Loader_x64.zip",
      sha256: "1c1f9ebf3996df4a4bcf9be0785b9de8f934ef6497f73145602488fc7d8c2909",
      loaderSha256: "22fda9c71eaae02460f311bf3441638340ab591586d78f1de213c4819dcb883c",
    },
  },
};

const VALID_GTA_SAN_ANDREAS_NATIVE = {
  engine: "gta",
  profile: "san-andreas-de-native",
  steamAppId: "1547000",
  baseGameName: "Grand Theft Auto: San Andreas – The Definitive Edition",
  binariesPath: "Gameface/Binaries/Win64",
  launcherExe: "PlayGTASanAndreas.exe",
  epicAppName: "0828ecd4297c4f89bfcc45420e695b67",
  port: 9887,
  modPlugin: "Gameface/Binaries/Win64/HypeMyStreamSAChiliad.dll",
  proxyDll: "Gameface/Binaries/Win64/winmm.dll",
  modFiles: ["Gameface/Binaries/Win64/winmm.dll", "Gameface/Binaries/Win64/HypeMyStreamSAChiliad.dll"],
  antiCheat: null,
  ipcDirs: [],
};

describe("parseGtaEngineConfig", () => {
  it("accepts a runtimes-free GTA config (Mt Chiliad shape — SHVDN retired)", () => {
    expect(parseGtaEngineConfig(VALID_GTA)).not.toBeNull();
    expect(engineConfigSchema.safeParse(VALID_GTA).success).toBe(true);
  });

  it("accepts an optional GTA V edition, defaulting to legacy, and rejects unknown editions", () => {
    expect(parseGtaEngineConfig(VALID_GTA)).not.toHaveProperty("edition");
    expect(gtaVEditionOf({})).toBe("legacy");
    const enhanced = parseGtaEngineConfig({ ...VALID_GTA, edition: "enhanced" });
    expect(enhanced && "steamAppIds" in enhanced ? gtaVEditionOf(enhanced) : null).toBe("enhanced");
    expect(parseGtaEngineConfig({ ...VALID_GTA, edition: "legacy" })).toMatchObject({ edition: "legacy" });
    expect(parseGtaEngineConfig({ ...VALID_GTA, edition: "definitive" })).toBeNull();
    expect(GTA_V_EDITIONS).toEqual(["legacy", "enhanced"]);
  });

  it("accepts the explicit gta-v profile without breaking legacy rows that omit it", () => {
    expect(parseGtaEngineConfig({ ...VALID_GTA, profile: "gta-v" })?.profile).toBe("gta-v");
    expect(parseGtaEngineConfig(VALID_GTA)?.profile).toBeUndefined();
  });

  it("still accepts old staging rows carrying the retired SHVDN block, and strips it", () => {
    const legacyRow = {
      ...VALID_GTA,
      runtimes: {
        scriptHookVDotNet: {
          sourceRepo: {
            legacy: "scripthookvdotnet/scripthookvdotnet-nightly",
            enhanced: "Chiheb-Bacha/ScriptHookVDotNetEnhanced",
          },
        },
      },
    };
    const parsed = parseGtaEngineConfig(legacyRow);
    expect(parsed).not.toBeNull();
    const runtimes = parsed && "runtimes" in parsed ? parsed.runtimes : undefined;
    expect(runtimes && "scriptHookVDotNet" in runtimes).toBe(false);
  });

  it("accepts a pinned chaosModV prerequisite (Chaos Mode shape) without the legacy SHVDN block", () => {
    const cfg = {
      ...VALID_GTA,
      runtimes: {
        chaosModV: {
          sourceRepo: "gta-chaos-mod/ChaosModV",
          tag: "2.2.1",
          asset: "chaosmod.zip",
          sha256: "b262b6b4b40845afc02a1b0ea2760d7985ea4645bd925965138e4afef6b3bb04",
        },
      },
    };
    const parsed = parseGtaEngineConfig(cfg);
    expect(parsed?.profile).not.toBe("san-andreas-de");
    if (!parsed || parsed.profile === "san-andreas-de" || parsed.profile === "san-andreas-de-native") {
      throw new Error("Expected the GTA V profile");
    }
    expect(parsed.runtimes?.chaosModV?.tag).toBe("2.2.1");
    expect(parsed.runtimes?.chaosModV?.sha256).toHaveLength(64);
    expect(engineConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("rejects a malformed chaosModV pin (sourceRepo must be owner/repo; tag and asset required)", () => {
    const pin = { sourceRepo: "gta-chaos-mod/ChaosModV", tag: "2.2.1", asset: "chaosmod.zip" };
    expect(
      parseGtaEngineConfig({ ...VALID_GTA, runtimes: { chaosModV: { ...pin, sourceRepo: "no-slash" } } }),
    ).toBeNull();
    expect(parseGtaEngineConfig({ ...VALID_GTA, runtimes: { chaosModV: { ...pin, tag: "" } } })).toBeNull();
    const { asset, ...noAsset } = pin;
    expect(parseGtaEngineConfig({ ...VALID_GTA, runtimes: { chaosModV: noAsset } })).toBeNull();
    expect(
      parseGtaEngineConfig({ ...VALID_GTA, runtimes: { chaosModV: { ...pin, sha256: "not-a-digest" } } }),
    ).toBeNull();
  });

  it("accepts a null antiCheat (launch normally)", () => {
    expect(parseGtaEngineConfig({ ...VALID_GTA, antiCheat: null })).not.toBeNull();
  });

  it("defaults ipcDirs to []", () => {
    const { ipcDirs, ...withoutIpcDirs } = VALID_GTA;
    expect(parseGtaEngineConfig(withoutIpcDirs)?.ipcDirs).toEqual([]);
  });

  it("rejects a partial GTA config", () => {
    expect(parseGtaEngineConfig({ engine: "gta" })).toBeNull();
    expect(parseGtaEngineConfig({ ...VALID_GTA, port: -1 })).toBeNull();
    expect(parseGtaEngineConfig({ ...VALID_GTA, modPlugin: "" })).toBeNull();
  });

  it("accepts the pinned San Andreas DE store, install, mod, and runtime contract", () => {
    const parsed = parseGtaEngineConfig(VALID_GTA_SAN_ANDREAS);
    expect(parsed?.profile).toBe("san-andreas-de");
    if (!parsed || parsed.profile !== "san-andreas-de") throw new Error("Expected the San Andreas DE profile");
    expect(parsed.steamAppId).toBe("1547000");
    expect(parsed.modFiles).toHaveLength(5);
    expect(parsed.runtimes.cleoRedux.version).toBe("1.5.0");
    expect(parsed.runtimes.cleoRedux.inputSha256).toBe(
      "d90278a3560070b8a84fe74af429212418540b134983523dc7a557421389943f",
    );
    expect(parsed.runtimes.ultimateAsiLoader.version).toBe("9.7.2");
    expect(engineConfigSchema.safeParse(VALID_GTA_SAN_ANDREAS).success).toBe(true);
  });

  it("rejects unsafe or incomplete San Andreas DE install and runtime declarations", () => {
    expect(parseGtaEngineConfig({ ...VALID_GTA_SAN_ANDREAS, binariesPath: "../Win64" })).toBeNull();
    expect(parseGtaEngineConfig({ ...VALID_GTA_SAN_ANDREAS, launcherExe: "../PlayGTASanAndreas.exe" })).toBeNull();
    expect(parseGtaEngineConfig({ ...VALID_GTA_SAN_ANDREAS, epicAppName: "not-an-app-id" })).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        modFiles: VALID_GTA_SAN_ANDREAS.modFiles.filter((path) => path !== VALID_GTA_SAN_ANDREAS.modPlugin),
      }),
    ).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        runtimes: {
          ...VALID_GTA_SAN_ANDREAS.runtimes,
          cleoRedux: { ...VALID_GTA_SAN_ANDREAS.runtimes.cleoRedux, sha256: "not-a-digest" },
        },
      }),
    ).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        runtimes: {
          ...VALID_GTA_SAN_ANDREAS.runtimes,
          cleoRedux: { ...VALID_GTA_SAN_ANDREAS.runtimes.cleoRedux, inputSha256: "not-a-digest" },
        },
      }),
    ).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        runtimes: {
          ...VALID_GTA_SAN_ANDREAS.runtimes,
          ultimateAsiLoader: {
            ...VALID_GTA_SAN_ANDREAS.runtimes.ultimateAsiLoader,
            url: "http://example.com/loader.zip",
          },
        },
      }),
    ).toBeNull();
  });

  it("rejects San Andreas mod and IPC paths outside the configured binaries directory", () => {
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        modFiles: [...VALID_GTA_SAN_ANDREAS.modFiles, "CLEO/HypeMyStreamSanAndreas/escape.js"],
      }),
    ).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        ipcDirs: ["CLEO/HypeMyStreamSanAndreas"],
      }),
    ).toBeNull();
  });

  it("rejects case-insensitive duplicate San Andreas mod paths", () => {
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS,
        modFiles: [...VALID_GTA_SAN_ANDREAS.modFiles, VALID_GTA_SAN_ANDREAS.modFiles[0].toUpperCase()],
      }),
    ).toBeNull();
  });

  it("accepts the San Andreas DE native profile: same store/layout facts, own proxy loader, no runtimes", () => {
    const parsed = parseGtaEngineConfig(VALID_GTA_SAN_ANDREAS_NATIVE);
    expect(parsed?.profile).toBe("san-andreas-de-native");
    if (!parsed || parsed.profile !== "san-andreas-de-native") throw new Error("Expected the native SA profile");
    expect(parsed.proxyDll).toBe("Gameface/Binaries/Win64/winmm.dll");
    expect(parsed.modFiles).toHaveLength(2);
    expect("runtimes" in parsed).toBe(false);
    expect(engineConfigSchema.safeParse(VALID_GTA_SAN_ANDREAS_NATIVE).success).toBe(true);
  });

  it("rejects a native San Andreas config that smuggles in a CLEO runtime block", () => {
    expect(
      parseGtaEngineConfig({ ...VALID_GTA_SAN_ANDREAS_NATIVE, runtimes: VALID_GTA_SAN_ANDREAS.runtimes }),
    ).toBeNull();
    // ...and the CLEO profile still requires its runtimes (no silent fallback to the native arm).
    const { runtimes: _runtimes, ...cleoWithoutRuntimes } = VALID_GTA_SAN_ANDREAS;
    expect(parseGtaEngineConfig(cleoWithoutRuntimes)).toBeNull();
  });

  it("rejects a native San Andreas config whose proxy is missing, unsafe, or the mod plugin itself", () => {
    const { proxyDll: _proxyDll, ...withoutProxy } = VALID_GTA_SAN_ANDREAS_NATIVE;
    expect(parseGtaEngineConfig(withoutProxy)).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS_NATIVE,
        modFiles: ["Gameface/Binaries/Win64/HypeMyStreamSAChiliad.dll"],
      }),
    ).toBeNull();
    expect(parseGtaEngineConfig({ ...VALID_GTA_SAN_ANDREAS_NATIVE, proxyDll: "../winmm.dll" })).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS_NATIVE,
        proxyDll: VALID_GTA_SAN_ANDREAS_NATIVE.modPlugin,
      }),
    ).toBeNull();
    expect(
      parseGtaEngineConfig({
        ...VALID_GTA_SAN_ANDREAS_NATIVE,
        modFiles: [...VALID_GTA_SAN_ANDREAS_NATIVE.modFiles, "winmm.dll"],
      }),
    ).toBeNull();
  });

  it("rejects a non-GTA engine", () => {
    expect(parseGtaEngineConfig({ ...VALID_GTA, engine: "unreal" })).toBeNull();
  });
});

describe("stores.xbox overlay (per-store SKU declaration, issue #1004)", () => {
  const XBOX_BLOCK = { antiCheat: null, launch: "gdk-registered-exe" };
  const VALID_UNREAL = {
    engine: "unreal",
    port: 6091,
    binariesPath: "Pal/Binaries/Win64",
    exeName: "Palworld-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: { variant: "okaetsu-palworld" },
    antiCheat: { type: "direct-exe", steamAppId: "1623730", label: "Easy Anti-Cheat" },
    ipcDirs: [],
  };

  it("accepts a full Unreal Xbox declaration with GDK layout overrides", () => {
    const cfg = {
      ...VALID_UNREAL,
      stores: {
        xbox: {
          ...XBOX_BLOCK,
          binariesPath: "Pal/Binaries/WinGDK",
          exeName: "Palworld-WinGDK-Shipping.exe",
          ue4ssSettingsPatch: { MajorVersion: "4", MinorVersion: "27" },
          launch: "launcher-only",
        },
      },
    };
    expect(engineConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("accepts a minimal Unity Xbox declaration (strict schema keeps validating)", () => {
    const cfg = { ...VALID_UNITY, stores: { xbox: XBOX_BLOCK } };
    expect(parseUnityEngineConfig(cfg)).toEqual(cfg);
  });

  it("requires the explicit antiCheat: null statement — the Steam base value is never inherited", () => {
    const inherited = { ...VALID_UNREAL, stores: { xbox: { launch: "gdk-registered-exe" } } };
    expect(engineConfigSchema.safeParse(inherited).success).toBe(false);
    const steamShaped = {
      ...VALID_UNREAL,
      stores: { xbox: { ...XBOX_BLOCK, antiCheat: VALID_UNREAL.antiCheat } },
    };
    expect(engineConfigSchema.safeParse(steamShaped).success).toBe(false);
  });

  it("carries the same overlay shape on the GTA arm (GTA V is on Game Pass and declares BattlEye)", () => {
    const cfg = { ...VALID_GTA, stores: { xbox: XBOX_BLOCK } };
    expect(parseGtaEngineConfig(cfg)).not.toBeNull();
    expect(engineConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("keeps the store map closed to undeclared stores until one is added deliberately", () => {
    // GOG is a possible future addition (one optional key). Until then an undeclared store must
    // FAIL rather than silently validate — a typo'd or aspirational key must never read as support.
    expect(engineConfigSchema.safeParse({ ...VALID_UNREAL, stores: { gog: XBOX_BLOCK } }).success).toBe(false);
  });

  it("accepts an epic exception block (anti-cheat statement / build deltas; the common Epic case needs none)", () => {
    const declared = {
      ...VALID_UNREAL,
      stores: { epic: { antiCheat: null, launch: "epic-launcher-uri" } },
    };
    expect(engineConfigSchema.safeParse(declared).success).toBe(true);
    // launcher-only is a valid Epic strategy too (user starts it from the Epic launcher).
    const launcherOnly = {
      ...VALID_UNREAL,
      stores: { epic: { antiCheat: null, launch: "launcher-only" } },
    };
    expect(engineConfigSchema.safeParse(launcherOnly).success).toBe(true);
  });

  it("accepts the GTA V Epic declaration (BattlEye is a user-set launcher opt-out ⇒ antiCheat: null)", () => {
    const cfg = { ...VALID_GTA, stores: { epic: { antiCheat: null, launch: "epic-launcher-uri" } } };
    expect(parseGtaEngineConfig(cfg)).not.toBeNull();
    expect(engineConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("WIRE-FORMAT FREEZE: rejects any anti-cheat shape but null inside a store block", () => {
    // Shipped desktop clients bundle this schema and fail the WHOLE engine_config when a stores
    // block doesn't parse — a catalog row using a richer antiCheat shape would brick every SKU of
    // the game on the un-upgraded fleet, Steam copies included. Do not add arms here until the
    // fleet's parsers tolerate them (see storeOverlaySchema's doc comment). Disclosure/confirmation
    // UI for user-bypassable anti-cheat is renderer policy (LaunchStatusPill), not catalog data.
    const flagArm = {
      ...VALID_GTA,
      stores: {
        epic: {
          antiCheat: { type: "launch-flag", flag: "-nobattleye", label: "BattlEye" },
          launch: "epic-launcher-uri",
        },
      },
    };
    expect(engineConfigSchema.safeParse(flagArm).success).toBe(false);
  });

  it("rejects unknown launch strategies and unknown overlay keys", () => {
    expect(
      engineConfigSchema.safeParse({ ...VALID_UNREAL, stores: { xbox: { ...XBOX_BLOCK, launch: "steam-uri" } } })
        .success,
    ).toBe(false);
    expect(
      engineConfigSchema.safeParse({ ...VALID_UNREAL, stores: { xbox: { ...XBOX_BLOCK, steamAppId: "123" } } }).success,
    ).toBe(false);
  });
});

const VALID_CALL_OF_DUTY_ZOMBIES = {
  engine: "call_of_duty_zombies",
  profile: "black-ops-3",
  exeName: "BlackOps3.exe",
  processName: "BlackOps3",
  modFolder: "hypemystream",
  install: { root: "game", path: "mods/hypemystream" },
  transport: {
    kind: "bo3-config-inbox",
    eventFile: "mods/hypemystream/hms_event.cfg",
    logFile: "console_mp.log",
    triggerKey: "F8",
  },
  launchArgs: ["+set", "fs_game", "hypemystream"],
};

describe("parseCallOfDutyZombiesEngineConfig", () => {
  it("accepts the complete Black Ops III profile", () => {
    expect(parseCallOfDutyZombiesEngineConfig(VALID_CALL_OF_DUTY_ZOMBIES)).toEqual(VALID_CALL_OF_DUTY_ZOMBIES);
    expect(engineConfigSchema.safeParse(VALID_CALL_OF_DUTY_ZOMBIES).success).toBe(true);
  });

  it("rejects a bare strict-engine config", () => {
    expect(engineConfigSchema.safeParse({ engine: "call_of_duty_zombies" }).success).toBe(false);
  });

  it("rejects paths that do not match the declared mod folder", () => {
    expect(
      parseCallOfDutyZombiesEngineConfig({
        ...VALID_CALL_OF_DUTY_ZOMBIES,
        install: { root: "game", path: "mods/different-mod" },
      }),
    ).toBeNull();
    expect(
      parseCallOfDutyZombiesEngineConfig({
        ...VALID_CALL_OF_DUTY_ZOMBIES,
        transport: {
          ...VALID_CALL_OF_DUTY_ZOMBIES.transport,
          eventFile: "mods/different-mod/hms_event.cfg",
        },
      }),
    ).toBeNull();
  });

  it("rejects absolute paths, traversal, and the wrong acknowledgement log", () => {
    expect(
      parseCallOfDutyZombiesEngineConfig({
        ...VALID_CALL_OF_DUTY_ZOMBIES,
        transport: { ...VALID_CALL_OF_DUTY_ZOMBIES.transport, eventFile: "../hms_event.cfg" },
      }),
    ).toBeNull();
    expect(
      parseCallOfDutyZombiesEngineConfig({
        ...VALID_CALL_OF_DUTY_ZOMBIES,
        install: { root: "game", path: "C:/Games/BlackOps3/mods/hypemystream" },
      }),
    ).toBeNull();
    expect(
      parseCallOfDutyZombiesEngineConfig({
        ...VALID_CALL_OF_DUTY_ZOMBIES,
        transport: { ...VALID_CALL_OF_DUTY_ZOMBIES.transport, logFile: "other.log" },
      }),
    ).toBeNull();
  });

  it("rejects another game profile or engine", () => {
    expect(parseCallOfDutyZombiesEngineConfig({ ...VALID_CALL_OF_DUTY_ZOMBIES, profile: "black-ops-2" })).toBeNull();
    expect(parseCallOfDutyZombiesEngineConfig({ ...VALID_CALL_OF_DUTY_ZOMBIES, engine: "unreal" })).toBeNull();
  });

  it("rejects unknown profile fields instead of silently stripping them", () => {
    expect(parseCallOfDutyZombiesEngineConfig({ ...VALID_CALL_OF_DUTY_ZOMBIES, arbitraryConsole: true })).toBeNull();
  });
});

const VALID_HMS_INTERNAL = {
  engine: "hms-internal",
  entry: "index.html",
  webhookPort: 7311,
  window: { width: 1280, height: 720 },
};

describe("parseHmsInternalEngineConfig", () => {
  it("accepts a complete hms-internal config", () => {
    expect(parseHmsInternalEngineConfig(VALID_HMS_INTERNAL)).not.toBeNull();
  });

  it("rejects a partial hms-internal config", () => {
    expect(parseHmsInternalEngineConfig({ engine: "hms-internal" })).toBeNull();
    expect(parseHmsInternalEngineConfig({ ...VALID_HMS_INTERNAL, entry: "" })).toBeNull();
    expect(parseHmsInternalEngineConfig({ ...VALID_HMS_INTERNAL, webhookPort: -1 })).toBeNull();
    expect(parseHmsInternalEngineConfig({ ...VALID_HMS_INTERNAL, window: { width: 0, height: 720 } })).toBeNull();
  });

  it("rejects a non-hms-internal engine", () => {
    expect(parseHmsInternalEngineConfig({ ...VALID_HMS_INTERNAL, engine: "unreal" })).toBeNull();
  });
});

const VALID_REMOTE = {
  engine: "hms-remote",
  gameKey: "tower-stack",
  entry: "index.html",
  webhookPort: 7312,
  window: { width: 1280, height: 720 },
};

describe("parseHmsRemoteEngineConfig", () => {
  it("accepts a complete hms-remote config", () => {
    expect(parseHmsRemoteEngineConfig(VALID_REMOTE)).not.toBeNull();
  });

  it("accepts an optional fullscreen launch preference", () => {
    expect(
      parseHmsRemoteEngineConfig({
        ...VALID_REMOTE,
        window: { ...VALID_REMOTE.window, fullscreen: true },
      })?.window.fullscreen,
    ).toBe(true);
  });

  it("rejects a missing gameKey", () => {
    const { gameKey, ...withoutKey } = VALID_REMOTE;
    expect(parseHmsRemoteEngineConfig(withoutKey)).toBeNull();
  });

  it("rejects a missing webhookPort", () => {
    const { webhookPort, ...withoutPort } = VALID_REMOTE;
    expect(parseHmsRemoteEngineConfig(withoutPort)).toBeNull();
  });

  it("rejects a non-kebab gameKey", () => {
    expect(parseHmsRemoteEngineConfig({ ...VALID_REMOTE, gameKey: "Tower_Stack" })).toBeNull();
  });

  it("rejects an entry that escapes the bundle", () => {
    expect(parseHmsRemoteEngineConfig({ ...VALID_REMOTE, entry: "../secret.html" })).toBeNull();
  });

  it("is selected by the engineConfigSchema union for engine hms-remote", () => {
    expect(engineConfigSchema.safeParse(VALID_REMOTE).success).toBe(true);
  });

  it("rejects a bare {} for engine hms-remote via the permissive-arm guard", () => {
    expect(engineConfigSchema.safeParse({ engine: "hms-remote" }).success).toBe(false);
  });
});

describe("parseMinecraftEngineConfig", () => {
  const VALID_MINECRAFT = { engine: "minecraft", hosting: "local", serverVersion: "26.3" };

  it("accepts a local server on a version line", () => {
    expect(parseMinecraftEngineConfig(VALID_MINECRAFT)).toEqual(VALID_MINECRAFT);
    expect(parseMinecraftEngineConfig({ ...VALID_MINECRAFT, serverVersion: "1.21.4" })).not.toBeNull();
  });

  it("accepts remote hosting", () => {
    expect(parseMinecraftEngineConfig({ ...VALID_MINECRAFT, hosting: "remote" })?.hosting).toBe("remote");
  });

  it("rejects an unknown hosting, a non-version serverVersion and unknown keys", () => {
    expect(parseMinecraftEngineConfig({ ...VALID_MINECRAFT, hosting: "cloud" })).toBeNull();
    expect(parseMinecraftEngineConfig({ ...VALID_MINECRAFT, serverVersion: "latest" })).toBeNull();
    expect(parseMinecraftEngineConfig({ ...VALID_MINECRAFT, port: 9876 })).toBeNull();
  });

  it("is enforced by the union for engine 'minecraft' but leaves the legacy { port } rows alone", () => {
    expect(engineConfigSchema.safeParse(VALID_MINECRAFT).success).toBe(true);
    expect(engineConfigSchema.safeParse({ engine: "minecraft", hosting: "local" }).success).toBe(false);
    expect(engineConfigSchema.safeParse({ port: 9876 }).success).toBe(true);
  });
});

describe("engineConfigSchema union", () => {
  it("still accepts the empty {} default (permissive for un-migrated rows)", () => {
    expect(engineConfigSchema.safeParse({}).success).toBe(true);
  });

  it("validates a full GTA config strictly", () => {
    expect(engineConfigSchema.safeParse(VALID_GTA).success).toBe(true);
  });

  it("validates a full hms-internal config strictly", () => {
    expect(engineConfigSchema.safeParse(VALID_HMS_INTERNAL).success).toBe(true);
  });

  it("rejects a config that claims engine 'gta' but doesn't match the shape", () => {
    expect(engineConfigSchema.safeParse({ engine: "gta", port: 1 }).success).toBe(false);
  });

  it("rejects a config that claims engine 'hms-internal' but doesn't match the shape", () => {
    expect(engineConfigSchema.safeParse({ engine: "hms-internal", entry: "index.html" }).success).toBe(false);
  });
});
