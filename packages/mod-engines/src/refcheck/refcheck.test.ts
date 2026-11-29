import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type ClrAssembly, readClrAssembly } from "./clr-metadata";
import {
  compareUnityVersions,
  detectUnityRuntime,
  formatMissingRef,
  isUnityVersion,
  parseSerializedUnityVersion,
  parseSteamAppManifest,
  partitionModFiles,
  readInstalledUnityVersion,
  readModFiles,
  readSteamBuild,
  runRefcheck,
} from "./refcheck";

const fixture = (name: string) => join(__dirname, "fixtures", `${name}.dll`);

function load(name: string): ClrAssembly {
  const assembly = readClrAssembly(readFileSync(fixture(name)));
  if (!assembly) throw new Error(`${name} is not managed`);
  return assembly;
}

describe("readClrAssembly", () => {
  it("returns null for a non-PE file", () => {
    expect(readClrAssembly(Buffer.from("not a dll"))).toBeNull();
  });

  it("reads definitions, nesting, generics and forwards", () => {
    const v2 = load("game-v2");
    expect(v2.name).toBe("Assembly-CSharp");
    expect(v2.types.get("Carryable")?.methods.get("Take")).toEqual(["instance void (Actor,bool)"]);
    expect(v2.types.get("Carryable")?.fields.get("Durability")).toEqual(["int"]);
    expect(v2.types.has("Carryable/Handle")).toBe(true);
    expect(v2.types.get("Inventory`1")?.methods.get("Put")).toEqual(["instance void (!0)"]);
    expect(v2.forwards.get("MovedToFirstpass")).toBe("Assembly-CSharp-firstpass");
  });
});

describe("runRefcheck", () => {
  it("passes a mod against the game it was built for", () => {
    const result = runRefcheck({ subjects: [load("mod")], game: [load("game-v1")] });
    expect(result.missing).toEqual([]);
    expect(result.memberRefsChecked).toBeGreaterThan(10);
    expect(result.unchecked.map((u) => u.assembly)).toEqual(["netstandard"]);
  });

  describe("against the updated game", () => {
    const result = () => runRefcheck({ subjects: [load("mod")], game: [load("game-v2"), load("firstpass")] });
    const lines = () => result().missing.map(formatMissingRef);

    it("reports exactly the references the update broke", () => {
      expect(
        result()
          .missing.map((m) => [m.reason, m.type, m.member].filter(Boolean).join(" "))
          .sort(),
      ).toEqual([
        "no-such-member Carryable Removed",
        "no-such-member Carryable Weight",
        "signature-changed Carryable Take",
        "type-missing Deleted",
        "type-missing Deleted .ctor",
        "type-missing Deleted Use",
      ]);
    });

    it("explains an added parameter, the #1641 break", () => {
      expect(lines()).toContain(
        "[Assembly-CSharp] Carryable::Take instance void (Actor) (signature changed; game has: instance void (Actor,bool))",
      );
    });

    it("attributes each miss to the assembly holding the reference", () => {
      expect(new Set(result().missing.flatMap((m) => m.from))).toEqual(new Set(["FixtureMod"]));
    });

    it("binds a member hoisted to a base class and a type forwarded elsewhere", () => {
      const members = result().missing.map((m) => m.member);
      expect(members).not.toContain("Hoisted");
      expect(members).not.toContain("Stay");
    });
  });

  it("fails a missing game assembly but only counts a missing framework one", () => {
    const result = runRefcheck({ subjects: [load("mod")], game: [] });
    expect(result.missing.every((m) => m.reason === "assembly-missing" && m.assembly === "Assembly-CSharp")).toBe(true);
    expect(result.missing.length).toBeGreaterThan(0);
    expect(result.unchecked.map((u) => u.assembly)).toEqual(["netstandard"]);
  });

  it("prefers the game's copy of an assembly over one bundled with the mod", () => {
    const result = runRefcheck({
      subjects: [load("mod")],
      game: [load("game-v2"), load("firstpass")],
      supporting: [load("game-v1")],
    });
    expect(result.missing.length).toBeGreaterThan(0);
  });
});

describe("install details", () => {
  it("reads the build and update time from an appmanifest", () => {
    const acf = '"AppState"\n{\n\t"LastUpdated"\t\t"1793291579"\n\t"buildid"\t\t"26294889"\n}\n';
    expect(parseSteamAppManifest(acf)).toEqual({
      buildId: "26294889",
      lastUpdated: new Date(1793291579 * 1000).toISOString(),
    });
  });

  it("reports nothing rather than failing on a manifest without those keys", () => {
    expect(parseSteamAppManifest("{}")).toEqual({ buildId: null, lastUpdated: null });
    expect(readSteamBuild(join(tmpdir(), "no-such", "game"), "1")).toEqual({ buildId: null, lastUpdated: null });
    expect(readSteamBuild(tmpdir(), undefined)).toEqual({ buildId: null, lastUpdated: null });
  });

  it("finds the version in a serialized file header", () => {
    const head = Buffer.concat([Buffer.alloc(48), Buffer.from("6000.3.17f1\0"), Buffer.alloc(16)]);
    expect(parseSerializedUnityVersion(head)).toBe("6000.3.17f1");
    expect(parseSerializedUnityVersion(Buffer.alloc(64))).toBeNull();
  });
});

describe("compareUnityVersions", () => {
  it("warns on a major change, without calling it a failure", () => {
    const jump = compareUnityVersions("6000.3.17f1", "2022.3.67f2", "--built-against");
    expect(jump.status).toBe("major-change");
    expect(jump.warning).toContain("2022.3.67f2");
    expect(jump.warning).toContain("6000.3.17f1");
    expect(jump.warning).toContain("bench run");
  });

  it("stays quiet within a major", () => {
    expect(compareUnityVersions("6000.3.17f1", "6000.0.75f1", "--built-against")).toMatchObject({
      status: "same-major",
      warning: null,
    });
  });

  it("is unknown when either side has no record, and claims no source", () => {
    expect(compareUnityVersions("6000.3.17f1", null, null)).toMatchObject({
      status: "unknown",
      warning: null,
      builtAgainstSource: null,
    });
    expect(compareUnityVersions(null, "2022.3.67f2", "--built-against").status).toBe("unknown");
  });

  it("recognises Unity versions", () => {
    expect(isUnityVersion("2022.3.67f2")).toBe(true);
    expect(isUnityVersion("6000.3")).toBe(false);
  });
});

describe("on disk", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "refcheck-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const write = (rel: string) => {
    const path = join(dir, rel);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, "x");
  };

  it("classifies a Mono install", () => {
    write("Game_Data/Managed/Assembly-CSharp.dll");
    expect(detectUnityRuntime(dir)).toEqual({ kind: "mono", root: dir, managedDir: join(dir, "Game_Data", "Managed") });
  });

  it("classifies a Mono install wrapped in one extra folder", () => {
    write("Inner/Game_Data/Managed/Assembly-CSharp.dll");
    expect(detectUnityRuntime(dir).kind).toBe("mono");
  });

  it("classifies IL2CPP ahead of any leftover Managed folder", () => {
    write("GameAssembly.dll");
    write("Game_Data/Managed/Assembly-CSharp.dll");
    expect(detectUnityRuntime(dir)).toEqual({ kind: "il2cpp", root: dir });
  });

  it("does not claim an install with no game assemblies", () => {
    write("BepInEx/core/BepInEx.dll");
    expect(detectUnityRuntime(dir)).toEqual({ kind: "unknown" });
  });

  it("falls back to globalgamemanagers when there is no UnityPlayer.dll", async () => {
    write("Game_Data/Managed/Assembly-CSharp.dll");
    writeFileSync(join(dir, "Game_Data", "globalgamemanagers"), Buffer.from("\0\0\0\x002021.3.45f2\0"));
    expect(await readInstalledUnityVersion(dir, join(dir, "Game_Data", "Managed"))).toBe("2021.3.45f2");
  });

  it("reports no Unity version when neither source exists", async () => {
    write("Game_Data/Managed/Assembly-CSharp.dll");
    expect(await readInstalledUnityVersion(dir, join(dir, "Game_Data", "Managed"))).toBeNull();
  });

  it("treats backslash zip entries, as Compress-Archive writes them, like forward-slash ones", () => {
    const zip = new AdmZip();
    const loaderEntry = "BepInEx/core/BepInEx.dll";
    zip.addFile(loaderEntry, readFileSync(fixture("firstpass")));
    zip.addFile("BepInEx/plugins/FixtureMod.dll", readFileSync(fixture("mod")));
    // Patch the stored names in place: adm-zip won't write a backslash entry itself.
    const bytes = zip.toBuffer();
    for (const name of [loaderEntry, "BepInEx/plugins/FixtureMod.dll"]) {
      const forward = Buffer.from(name);
      const back = Buffer.from(name.replaceAll("/", "\\"));
      for (let at = bytes.indexOf(forward); at >= 0; at = bytes.indexOf(forward, at + 1)) back.copy(bytes, at);
    }
    const path = join(dir, "compress-archive.zip");
    writeFileSync(path, bytes);
    expect(new AdmZip(path).getEntries()[0].entryName).toContain("\\");

    const files = readModFiles(path);
    expect(files.map((f) => f.path).sort()).toEqual([loaderEntry, "BepInEx/plugins/FixtureMod.dll"]);
    const { subjects, supporting } = partitionModFiles(files);
    expect(subjects.map((s) => s.name)).toEqual(["FixtureMod"]);
    expect(supporting.map((s) => s.name)).toEqual(["Assembly-CSharp-firstpass"]);
  });

  it("splits a zip into our DLLs and the bundled loader, ignoring native ones", () => {
    const zip = new AdmZip();
    zip.addFile("BepInEx/plugins/HypeMyStream/FixtureMod.dll", readFileSync(fixture("mod")));
    zip.addFile("BepInEx/core/BepInEx.dll", readFileSync(fixture("firstpass")));
    zip.addFile("winhttp.dll", Buffer.from("native"));
    const path = join(dir, "mod.zip");
    zip.writeZip(path);

    const { subjects, supporting } = partitionModFiles(readModFiles(path));
    expect(subjects.map((s) => s.name)).toEqual(["FixtureMod"]);
    expect(supporting.map((s) => s.name)).toEqual(["Assembly-CSharp-firstpass"]);
  });
});
