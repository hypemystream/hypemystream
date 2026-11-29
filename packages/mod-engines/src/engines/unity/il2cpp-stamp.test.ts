import { existsSync, promises as fsp, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  backfillIl2cppStamp,
  formatIl2cppStamp,
  il2cppInteropStale,
  parseIl2cppStamp,
  parseUnityBaseLibrariesSource,
  stampsDiffer,
  wipeIl2cppGenerated,
  writeIl2cppStamp,
} from "./il2cpp-stamp";
import { readPeProductVersion, readUnityPlayerVersion } from "./pe-file-version";

let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

function versionBlob(key: string, value: string): Buffer {
  const needle = Buffer.from(`${key}\0`, "utf16le");
  const pad = Buffer.alloc((4 - (needle.length % 4)) % 4);
  const val = Buffer.from(`${value}\0`, "utf16le");
  return Buffer.concat([needle, pad, val]);
}

describe("il2cpp stamp parse", () => {
  it("parses unity and libs keys", () => {
    expect(parseIl2cppStamp("unity=6000.3.6f1\nlibs=6000.3.6.zip\n")).toEqual({
      unity: "6000.3.6f1",
      libs: "6000.3.6.zip",
    });
  });

  it("rejects a partial stamp", () => {
    expect(parseIl2cppStamp("unity=6000.3.6f1\n")).toBeNull();
  });

  it("round-trips format", () => {
    const stamp = { unity: "6000.3.6f1", libs: "6000.3.6.zip" };
    expect(parseIl2cppStamp(formatIl2cppStamp(stamp))).toEqual(stamp);
  });
});

describe("parseUnityBaseLibrariesSource", () => {
  it("accepts a pinned zip filename", () => {
    expect(parseUnityBaseLibrariesSource("UnityBaseLibrariesSource = 6000.3.6.zip\n")).toBe("6000.3.6.zip");
  });

  it("takes the basename of a full URL", () => {
    expect(
      parseUnityBaseLibrariesSource("UnityBaseLibrariesSource = https://unity.bepinex.dev/libraries/6000.3.6.zip"),
    ).toBe("6000.3.6.zip");
  });

  it("rejects the {VERSION} placeholder", () => {
    expect(
      parseUnityBaseLibrariesSource("UnityBaseLibrariesSource = https://unity.bepinex.dev/libraries/{VERSION}.zip"),
    ).toBeNull();
  });

  it("ignores a commented-out line and reads the live setting (BepInEx writes a comment per setting)", () => {
    const cfg = [
      "## Base library source",
      "# UnityBaseLibrariesSource = https://unity.bepinex.dev/libraries/6000.3.6.zip",
      "UnityBaseLibrariesSource = https://unity.bepinex.dev/libraries/{VERSION}.zip",
      "",
    ].join("\r\n");
    expect(parseUnityBaseLibrariesSource(cfg)).toBeNull();
    expect(parseUnityBaseLibrariesSource(cfg.replace("{VERSION}", "6000.3.18"))).toBe("6000.3.18.zip");
  });
});

describe("stampsDiffer", () => {
  const a = { unity: "6000.3.6f1", libs: "6000.3.6.zip" };
  const b = { unity: "6000.3.6f1", libs: "6000.3.18.zip" };

  it("skips wipe when the new pack has no stamp", () => {
    expect(stampsDiffer(a, null)).toBe(false);
  });

  it("wipes when previous stamp is missing and the new pack has one", () => {
    expect(stampsDiffer(null, a)).toBe(true);
  });

  it("wipes when libs or unity change", () => {
    expect(stampsDiffer(a, b)).toBe(true);
  });

  it("does not wipe when stamp is unchanged", () => {
    expect(stampsDiffer(a, { ...a })).toBe(false);
  });
});

describe("wipeIl2cppGenerated", () => {
  it("deletes interop, cache, and extracted unity-libs dlls without touching plugins", () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-wipe-"));
    mkdirSync(join(dir, "BepInEx", "interop"), { recursive: true });
    mkdirSync(join(dir, "BepInEx", "cache"), { recursive: true });
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    mkdirSync(join(dir, "BepInEx", "plugins", "OtherMod"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "interop", "UnityEngine.CoreModule.dll"), "interop");
    writeFileSync(join(dir, "BepInEx", "cache", "x"), "cache");
    writeFileSync(join(dir, "BepInEx", "unity-libs", "UnityEngine.CoreModule.dll"), "extracted");
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    writeFileSync(join(dir, "BepInEx", "plugins", "OtherMod", "Other.dll"), "third-party");

    wipeIl2cppGenerated(dir);

    expect(existsSync(join(dir, "BepInEx", "interop"))).toBe(false);
    expect(existsSync(join(dir, "BepInEx", "cache"))).toBe(false);
    expect(existsSync(join(dir, "BepInEx", "unity-libs", "UnityEngine.CoreModule.dll"))).toBe(false);
    expect(readFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "utf8")).toBe("zip");
    expect(readFileSync(join(dir, "BepInEx", "plugins", "OtherMod", "Other.dll"), "utf8")).toBe("third-party");
  });
});

describe("il2cppInteropStale", () => {
  it("is stale when the stamp is missing on an IL2CPP install with our plugin", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-stale-"));
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    expect(await il2cppInteropStale(dir, true)).toBe(true);
  });

  it("is stale when UnityPlayer version does not match the stamp", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-mismatch-"));
    writeIl2cppStamp(dir, { unity: "6000.3.6f1", libs: "6000.3.6.zip" });
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    writeFileSync(join(dir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.4.0f1"));
    expect(await il2cppInteropStale(dir, true)).toBe(true);
  });

  it("is not stale when UnityPlayer matches the stamp", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-ok-"));
    writeIl2cppStamp(dir, { unity: "6000.3.6f1", libs: "6000.3.6.zip" });
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    writeFileSync(join(dir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.3.6f1"));
    expect(await il2cppInteropStale(dir, true)).toBe(false);
  });

  it("treats a Unity revision suffix as the same engine version", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-suffix-"));
    writeIl2cppStamp(dir, { unity: "6000.3.6f1", libs: "6000.3.6.zip" });
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    writeFileSync(join(dir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.3.6f1 (bbb010bdb8a3)"));
    expect(await il2cppInteropStale(dir, true)).toBe(false);
  });

  it("is not stale without our plugin", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-nomod-"));
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    expect(await il2cppInteropStale(dir, false)).toBe(false);
  });
});

describe("backfillIl2cppStamp", () => {
  it("writes a stamp from UnityPlayer + pinned cfg when missing", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-backfill-"));
    writeFileSync(join(dir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.3.6f1"));
    mkdirSync(join(dir, "BepInEx", "config"), { recursive: true });
    writeFileSync(join(dir, "BepInEx", "config", "BepInEx.cfg"), "UnityBaseLibrariesSource = 6000.3.6.zip\n");
    expect(await backfillIl2cppStamp(dir)).toEqual({ unity: "6000.3.6f1", libs: "6000.3.6.zip" });
    expect(readFileSync(join(dir, "BepInEx", "hms-il2cpp.stamp"), "utf8")).toContain("unity=6000.3.6f1");
  });

  it("writes a stamp from BepInEx's default resolved archive when the cfg uses {VERSION}", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-default-backfill-"));
    writeFileSync(join(dir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.0.65f1"));
    mkdirSync(join(dir, "BepInEx", "config"), { recursive: true });
    mkdirSync(join(dir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(
      join(dir, "BepInEx", "config", "BepInEx.cfg"),
      "UnityBaseLibrariesSource = https://unity.bepinex.dev/libraries/{VERSION}.zip\n",
    );
    writeFileSync(join(dir, "BepInEx", "unity-libs", "6000.0.65.zip"), "zip");

    expect(await backfillIl2cppStamp(dir)).toEqual({ unity: "6000.0.65f1", libs: "6000.0.65.zip" });
  });

  it("leaves an existing stamp alone", async () => {
    dir = mkdtempSync(join(tmpdir(), "il2cpp-keep-"));
    writeIl2cppStamp(dir, { unity: "6000.3.6f1", libs: "6000.3.6.zip" });
    writeFileSync(join(dir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.4.0f1"));
    expect(await backfillIl2cppStamp(dir)).toEqual({ unity: "6000.3.6f1", libs: "6000.3.6.zip" });
  });
});

describe("readPeProductVersion", () => {
  it("reads ProductVersion from a UTF-16 VERSIONINFO blob", async () => {
    dir = mkdtempSync(join(tmpdir(), "pe-ver-"));
    const file = join(dir, "UnityPlayer.dll");
    writeFileSync(file, versionBlob("ProductVersion", "6000.3.6f1"));
    expect(await readPeProductVersion(file)).toBe("6000.3.6f1");
  });
});

describe("readUnityPlayerVersion", () => {
  it("re-parses only when UnityPlayer.dll's size or mtime changes", async () => {
    dir = mkdtempSync(join(tmpdir(), "pe-cache-"));
    const file = join(dir, "UnityPlayer.dll");
    writeFileSync(file, versionBlob("ProductVersion", "6000.3.6f1"));
    expect(await readUnityPlayerVersion(dir)).toBe("6000.3.6f1");

    const open = vi.spyOn(fsp, "open");
    expect(await readUnityPlayerVersion(dir)).toBe("6000.3.6f1");
    expect(open).not.toHaveBeenCalled();

    writeFileSync(file, versionBlob("ProductVersion", "6000.4.10f1"));
    expect(await readUnityPlayerVersion(dir)).toBe("6000.4.10f1");
    expect(open).toHaveBeenCalledTimes(1);
    open.mockRestore();
  });

  it("scans only the head of a non-PE file", async () => {
    dir = mkdtempSync(join(tmpdir(), "pe-stub-"));
    writeFileSync(
      join(dir, "UnityPlayer.dll"),
      Buffer.concat([Buffer.alloc(64 * 1024), versionBlob("ProductVersion", "6000.3.6f1")]),
    );
    expect(await readUnityPlayerVersion(dir)).toBeNull();
  });
});
