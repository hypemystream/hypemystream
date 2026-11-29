import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { platform, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// log-collector pulls in electron; the pure discovery logic under test doesn't need it.
vi.mock("../log", () => ({ log: vi.fn() }));

// The cached scanner gates on platform() — mock it (default win32) so these tests behave the
// same on every dev machine and in CI; tmpdir and friends stay real.
vi.mock("node:os", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:os")>();
  return { ...actual, platform: vi.fn(() => "win32") };
});

import {
  type EpicInstalledApp,
  __resetEpicLibraryCacheForTests,
  epicLaunchUrl,
  findEpicAppByAppName,
  findEpicAppByInstallPath,
  findEpicAppByName,
  findEpicGameInstallPathByAppName,
  listEpicAppsInDir,
  listEpicInstalledApps,
  parseEpicItemManifest,
} from "./library";

function itemJson(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    DisplayName: "Tuk Tuk Race",
    InstallLocation: "C:\\Program Files\\Epic Games\\TukTukRaceqtOTP",
    LaunchExecutable: "Tuk Tuk Race.exe",
    AppName: "1e68b898d67a471388123d939456bde2",
    CatalogNamespace: "ac81f14c79ea44c49607398f6ade3b69",
    CatalogItemId: "0016d288e0d7450eafb81fe5df476907",
    bIsIncompleteInstall: false,
    ...overrides,
  });
}

describe("parseEpicItemManifest", () => {
  it("parses a well-formed .item manifest", () => {
    const app = parseEpicItemManifest(itemJson());
    expect(app).toEqual({
      displayName: "Tuk Tuk Race",
      installLocation: "C:\\Program Files\\Epic Games\\TukTukRaceqtOTP",
      appName: "1e68b898d67a471388123d939456bde2",
      catalogNamespace: "ac81f14c79ea44c49607398f6ade3b69",
      catalogItemId: "0016d288e0d7450eafb81fe5df476907",
      launchExecutable: "Tuk Tuk Race.exe",
    });
  });

  it("rejects malformed JSON", () => {
    expect(parseEpicItemManifest("{not json")).toBeNull();
  });

  it("rejects an incomplete install", () => {
    expect(parseEpicItemManifest(itemJson({ bIsIncompleteInstall: true }))).toBeNull();
  });

  it("rejects missing DisplayName / InstallLocation / AppName", () => {
    expect(parseEpicItemManifest(itemJson({ DisplayName: undefined }))).toBeNull();
    expect(parseEpicItemManifest(itemJson({ InstallLocation: "" }))).toBeNull();
    expect(parseEpicItemManifest(itemJson({ AppName: 42 }))).toBeNull();
  });

  it("tolerates a missing catalog triple (older manifests)", () => {
    const app = parseEpicItemManifest(itemJson({ CatalogNamespace: undefined, CatalogItemId: undefined }));
    expect(app?.catalogNamespace).toBe("");
    expect(app?.catalogItemId).toBe("");
  });
});

describe("findEpicAppByName", () => {
  const apps = [
    parseEpicItemManifest(itemJson()),
    parseEpicItemManifest(itemJson({ DisplayName: "Rocket League®", AppName: "Sugar" })),
  ].filter(Boolean) as EpicInstalledApp[];

  it("matches on normalized display name", () => {
    expect(findEpicAppByName(apps, "tuk tuk race")?.appName).toBe("1e68b898d67a471388123d939456bde2");
    expect(findEpicAppByName(apps, "Rocket League")?.appName).toBe("Sugar");
  });

  it("returns null for an unknown or empty name", () => {
    expect(findEpicAppByName(apps, "Fortnite")).toBeNull();
    expect(findEpicAppByName(apps, "™")).toBeNull();
  });
});

describe("findEpicAppByAppName", () => {
  const apps = [
    parseEpicItemManifest(itemJson()),
    parseEpicItemManifest(
      itemJson({
        DisplayName: "Grand Theft Auto: San Andreas – The Definitive Edition",
        AppName: "0828ecd4297c4f89bfcc45420e695b67",
      }),
    ),
  ].filter(Boolean) as EpicInstalledApp[];

  it("matches the stable catalog key case-insensitively even when the product name differs", () => {
    expect(findEpicAppByAppName(apps, "0828ECD4297C4F89BFCC45420E695B67")?.displayName).toContain("San Andreas");
  });

  it("returns null for an unknown or empty catalog key", () => {
    expect(findEpicAppByAppName(apps, "missing")).toBeNull();
    expect(findEpicAppByAppName(apps, " ")).toBeNull();
  });
});

describe("listEpicAppsInDir", () => {
  let manifestsDir: string;
  let installDir: string;

  beforeEach(() => {
    manifestsDir = mkdtempSync(join(tmpdir(), "epic-manifests-"));
    installDir = mkdtempSync(join(tmpdir(), "epic-install-"));
  });
  afterEach(() => {
    rmSync(manifestsDir, { recursive: true, force: true });
    rmSync(installDir, { recursive: true, force: true });
  });

  it("returns apps whose install dir exists, skipping stale and malformed manifests", async () => {
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    writeFileSync(
      join(manifestsDir, "BBB.item"),
      itemJson({ DisplayName: "Gone Game", AppName: "gone", InstallLocation: join(installDir, "does-not-exist") }),
    );
    writeFileSync(join(manifestsDir, "CCC.item"), "{corrupt");
    writeFileSync(join(manifestsDir, "ignored.txt"), itemJson({ AppName: "not-an-item" }));

    const apps = await listEpicAppsInDir(manifestsDir);
    expect(apps.map((a) => a.appName)).toEqual(["1e68b898d67a471388123d939456bde2"]);
    expect(apps[0]?.installLocation).toBe(installDir);
  });

  it("dedupes by AppName across manifest files", async () => {
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    writeFileSync(join(manifestsDir, "BBB.item"), itemJson({ InstallLocation: installDir }));
    expect(await listEpicAppsInDir(manifestsDir)).toHaveLength(1);
  });

  it("returns [] for a missing manifests dir", async () => {
    mkdirSync(join(manifestsDir, "sub"));
    expect(await listEpicAppsInDir(join(manifestsDir, "sub", "nope"))).toEqual([]);
  });
});

describe("epicLaunchUrl", () => {
  it("targets the encoded namespace:item:app triple", () => {
    const app = parseEpicItemManifest(itemJson()) as EpicInstalledApp;
    expect(epicLaunchUrl(app)).toBe(
      "com.epicgames.launcher://apps/ac81f14c79ea44c49607398f6ade3b69%3A0016d288e0d7450eafb81fe5df476907%3A1e68b898d67a471388123d939456bde2?action=launch&silent=true",
    );
  });

  it("falls back to the bare AppName when the catalog triple is absent", () => {
    const app = parseEpicItemManifest(itemJson({ CatalogNamespace: undefined, CatalogItemId: undefined }));
    expect(epicLaunchUrl(app as EpicInstalledApp)).toBe(
      "com.epicgames.launcher://apps/1e68b898d67a471388123d939456bde2?action=launch&silent=true",
    );
  });
});

/**
 * The cached scanner + path matcher, against a real fixture manifests dir. `defaultManifestsDir()`
 * resolves from %ProgramData%, so the fixture is wired in via that env var.
 */
describe("listEpicInstalledApps / findEpicAppByInstallPath", () => {
  let programData: string;
  let manifestsDir: string;
  let installDir: string;
  let savedProgramData: string | undefined;

  beforeEach(() => {
    programData = mkdtempSync(join(tmpdir(), "epic-programdata-"));
    manifestsDir = join(programData, "Epic", "EpicGamesLauncher", "Data", "Manifests");
    mkdirSync(manifestsDir, { recursive: true });
    installDir = mkdtempSync(join(tmpdir(), "epic-install-"));
    savedProgramData = process.env.ProgramData;
    process.env.ProgramData = programData;
    __resetEpicLibraryCacheForTests();
  });

  afterEach(() => {
    // Not `process.env.X = undefined` (that stores the string "undefined") and not the delete
    // operator (lint/performance/noDelete) — Reflect.deleteProperty restores a truly-unset var.
    if (savedProgramData === undefined) Reflect.deleteProperty(process.env, "ProgramData");
    else process.env.ProgramData = savedProgramData;
    rmSync(programData, { recursive: true, force: true });
    rmSync(installDir, { recursive: true, force: true });
    __resetEpicLibraryCacheForTests();
    vi.mocked(platform).mockReturnValue("win32");
  });

  it("resolves [] off win32 without touching the filesystem", async () => {
    vi.mocked(platform).mockReturnValue("darwin");
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    await expect(listEpicInstalledApps()).resolves.toEqual([]);
  });

  it("serves the TTL cache until reset — a scan burst pays one directory read", async () => {
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    expect(await listEpicInstalledApps()).toHaveLength(1);

    // A manifest that appears within the TTL window is invisible until the cache expires…
    writeFileSync(
      join(manifestsDir, "BBB.item"),
      itemJson({ DisplayName: "Second Game", AppName: "second", InstallLocation: installDir }),
    );
    expect(await listEpicInstalledApps()).toHaveLength(1);

    // …modeled here by the test-only reset (the TTL constant is module-private).
    __resetEpicLibraryCacheForTests();
    expect(await listEpicInstalledApps()).toHaveLength(2);
  });

  it("dedupes concurrent callers onto one in-flight scan", async () => {
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    const first = listEpicInstalledApps();
    const second = listEpicInstalledApps();
    expect(second).toBe(first);
    expect(await first).toHaveLength(1);
  });

  it("matches an install path exactly, and any subdir of it, case-insensitively", async () => {
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    expect((await findEpicAppByInstallPath(installDir))?.appName).toBe("1e68b898d67a471388123d939456bde2");
    expect((await findEpicAppByInstallPath(join(installDir, "TukTuk", "Binaries")))?.appName).toBe(
      "1e68b898d67a471388123d939456bde2",
    );
    expect((await findEpicAppByInstallPath(installDir.toUpperCase()))?.appName).toBe(
      "1e68b898d67a471388123d939456bde2",
    );
  });

  it("finds an install by stable AppName when its storefront title differs from the app name", async () => {
    writeFileSync(
      join(manifestsDir, "AAA.item"),
      itemJson({
        DisplayName: "Grand Theft Auto: San Andreas – The Definitive Edition",
        AppName: "0828ecd4297c4f89bfcc45420e695b67",
        InstallLocation: installDir,
      }),
    );
    await expect(findEpicGameInstallPathByAppName("0828ECD4297C4F89BFCC45420E695B67")).resolves.toBe(installDir);
  });

  it("rejects a sibling directory sharing a name prefix", async () => {
    writeFileSync(join(manifestsDir, "AAA.item"), itemJson({ InstallLocation: installDir }));
    await expect(findEpicAppByInstallPath(`${installDir}2`)).resolves.toBeNull();
  });
});
