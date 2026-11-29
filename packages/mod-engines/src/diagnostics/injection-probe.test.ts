import * as fs from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { probeInjection, probeInjectionAsync } from "./injection-probe";

// The async probe's fs.promises calls delegate to the same sync fakes, so one fake FS drives both.
vi.mock("node:fs", () => {
  const existsSync = vi.fn();
  const readFileSync = vi.fn();
  const statSync = vi.fn();
  return {
    existsSync,
    readFileSync,
    statSync,
    promises: {
      access: vi.fn(async (p: string) => {
        if (!existsSync(p)) throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      }),
      readFile: vi.fn(async (p: string, enc: string) => readFileSync(p, enc)),
      stat: vi.fn(async (p: string) => statSync(p)),
    },
  };
});

const INSTALL = "C:\\Games\\WP";

/**
 * Flexible fake FS keyed on path suffixes:
 *   - exists:  file suffixes that exist on disk
 *   - config:  suffix → text content (for readFileSync)
 *   - mtimes:  suffix → mtimeMs (for statSync)
 *   - motw:    file suffixes whose ":Zone.Identifier" ADS exists
 */
function fakeFs(cfg: {
  exists?: string[];
  config?: Record<string, string>;
  mtimes?: Record<string, number>;
  motw?: string[];
}): void {
  const endsAny = (s: string, list: string[]) => list.some((suf) => s.endsWith(suf.toLowerCase()));
  vi.mocked(fs.existsSync).mockImplementation((p: fs.PathLike) => {
    const s = String(p).toLowerCase();
    if (s.endsWith(":zone.identifier")) {
      return endsAny(s.slice(0, -":zone.identifier".length), cfg.motw ?? []);
    }
    return endsAny(s, cfg.exists ?? []);
  });
  vi.mocked(fs.readFileSync).mockImplementation(((p: fs.PathOrFileDescriptor) => {
    const s = String(p);
    for (const [suf, content] of Object.entries(cfg.config ?? {})) if (s.endsWith(suf)) return content;
    throw new Error("ENOENT");
  }) as typeof fs.readFileSync);
  vi.mocked(fs.statSync).mockImplementation(((p: fs.PathLike) => {
    const s = String(p);
    for (const [suf, mt] of Object.entries(cfg.mtimes ?? {})) if (s.endsWith(suf)) return { mtimeMs: mt } as fs.Stats;
    throw new Error("ENOENT");
  }) as typeof fs.statSync);
}

beforeEach(() => vi.clearAllMocks());

type Probe = (...args: Parameters<typeof probeInjection>) => Promise<ReturnType<typeof probeInjection>>;

describe.each<[string, Probe]>([
  ["probeInjection", async (...args) => probeInjection(...args)],
  ["probeInjectionAsync", probeInjectionAsync],
])("%s", (_name, probe) => {
  it("returns null for engines with no spec", async () => {
    expect(await probe("roblox", INSTALL, 1000, [])).toBeNull();
  });
  it("does not diagnose a native Unity host using BepInEx files", async () => {
    expect(await probe("unity", INSTALL, 1000, ["HypeMyStream/LeafItAlone/EmbeddedServer.dll"])).toBeNull();
    expect(await probe("unity", INSTALL, 1000, ["Mods/Rarvibe/EmbeddedServer.dll"])).toBeNull();
  });

  it("returns null when there is no install path", async () => {
    expect(await probe("unity", null, 1000, [])).toBeNull();
  });

  describe("unity (BepInEx)", () => {
    it("blocked: loader present + enabled, log stale (never ran this session)", async () => {
      fakeFs({
        exists: ["winhttp.dll", "LogOutput.log"],
        config: { "doorstop_config.ini": "enabled = true" },
        mtimes: { "LogOutput.log": 500 },
      });
      const r = await probe("unity", INSTALL, 10_000, []);
      expect(r?.ranThisSession).toBe(false);
      expect(r?.verdict).toBe("blocked");
    });

    it("loader-disabled: doorstop enabled = false", async () => {
      fakeFs({
        exists: ["winhttp.dll", "LogOutput.log"],
        config: { "doorstop_config.ini": "enabled = false" },
        mtimes: { "LogOutput.log": 500 },
      });
      expect((await probe("unity", INSTALL, 10_000, []))?.verdict).toBe("loader-disabled");
    });

    it("crashed: log written at/after game start", async () => {
      fakeFs({
        exists: ["winhttp.dll", "LogOutput.log"],
        config: { "doorstop_config.ini": "enabled = true" },
        mtimes: { "LogOutput.log": 20_000 },
      });
      expect((await probe("unity", INSTALL, 10_000, []))?.verdict).toBe("crashed");
    });

    it("unknown: log exists but game start unavailable", async () => {
      fakeFs({
        exists: ["winhttp.dll", "LogOutput.log"],
        config: { "doorstop_config.ini": "enabled = true" },
        mtimes: { "LogOutput.log": 500 },
      });
      expect((await probe("unity", INSTALL, null, []))?.verdict).toBe("unknown");
    });
  });

  describe("gta (ScriptHookV)", () => {
    it("blocked: ScriptHookV present but its log is stale", async () => {
      fakeFs({ exists: ["ScriptHookV.dll", "ScriptHookV.log"], mtimes: { "ScriptHookV.log": 500 } });
      const r = await probe("gta", INSTALL, 10_000, []);
      expect(r?.loaderPresent).toBe(true);
      expect(r?.verdict).toBe("blocked");
    });

    it("crashed: ScriptHookV log is fresh", async () => {
      fakeFs({ exists: ["ScriptHookV.dll", "ScriptHookV.log"], mtimes: { "ScriptHookV.log": 20_000 } });
      expect((await probe("gta", INSTALL, 10_000, []))?.verdict).toBe("crashed");
    });
  });

  describe("unreal (UE4SS)", () => {
    const owned = ["Binaries/Win64/UE4SS.dll", "Binaries/Win64/dwmapi.dll"];

    it("returns null when UE4SS.dll isn't in the footprint (loader unlocatable)", async () => {
      fakeFs({ exists: ["dwmapi.dll"] });
      expect(await probe("unreal", INSTALL, 10_000, [])).toBeNull();
    });

    it("blocked: dwmapi proxy present but UE4SS.log is stale", async () => {
      fakeFs({ exists: ["dwmapi.dll", "UE4SS.dll", "UE4SS.log"], mtimes: { "UE4SS.log": 500 } });
      const r = await probe("unreal", INSTALL, 10_000, owned);
      expect(r?.loaderPresent).toBe(true);
      expect(r?.verdict).toBe("blocked");
    });

    it("crashed: UE4SS.log is fresh", async () => {
      fakeFs({ exists: ["dwmapi.dll", "UE4SS.dll", "UE4SS.log"], mtimes: { "UE4SS.log": 20_000 } });
      expect((await probe("unreal", INSTALL, 10_000, owned))?.verdict).toBe("crashed");
    });

    it("real ue4ss-subdir layout: log next to UE4SS.dll, dwmapi one level up (from footprint)", async () => {
      // Mirrors the on-disk Sandwich Simulator layout verified against a real install.
      fakeFs({ exists: ["dwmapi.dll", "UE4SS.dll", "UE4SS.log"], mtimes: { "UE4SS.log": 500 } });
      const realOwned = [
        "SandwichSimulator/Binaries/Win64/ue4ss/UE4SS.dll",
        "SandwichSimulator/Binaries/Win64/dwmapi.dll",
      ];
      const r = await probe("unreal", INSTALL, 10_000, realOwned);
      expect(r?.loaderPresent).toBe(true);
      expect(r?.verdict).toBe("blocked");
    });

    it("locates the dwmapi proxy on disk even when it isn't in the footprint (loader present)", async () => {
      fakeFs({ exists: ["dwmapi.dll", "UE4SS.dll", "UE4SS.log"], mtimes: { "UE4SS.log": 500 } });
      const r = await probe("unreal", INSTALL, 10_000, ["Binaries/Win64/ue4ss/UE4SS.dll"]);
      expect(r?.loaderPresent).toBe(true);
      expect(r?.verdict).toBe("blocked");
    });

    it("missing dwmapi proxy → loader-disabled, not a false 'blocked' (game update deleted it)", async () => {
      fakeFs({ exists: ["UE4SS.dll", "UE4SS.log"], mtimes: { "UE4SS.log": 500 } });
      const r = await probe("unreal", INSTALL, 10_000, ["Binaries/Win64/ue4ss/UE4SS.dll"]);
      expect(r?.loaderPresent).toBe(false);
      expect(r?.verdict).toBe("loader-disabled");
    });
  });

  describe("Mark-of-the-Web (Windows only)", () => {
    const realPlatform = process.platform;
    beforeEach(() => Object.defineProperty(process, "platform", { value: "win32", configurable: true }));
    afterEach(() => Object.defineProperty(process, "platform", { value: realPlatform, configurable: true }));

    it("flags markOfTheWeb when the loader carries a Zone.Identifier", async () => {
      fakeFs({
        exists: ["winhttp.dll", "LogOutput.log"],
        config: { "doorstop_config.ini": "enabled = true" },
        mtimes: { "LogOutput.log": 500 },
        motw: ["winhttp.dll"],
      });
      const r = await probe("unity", INSTALL, 10_000, []);
      expect(r?.markOfTheWeb).toBe(true);
      expect(r?.verdict).toBe("blocked");
    });
  });
});
