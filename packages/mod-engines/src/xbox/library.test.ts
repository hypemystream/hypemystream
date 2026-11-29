import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// log-collector pulls in electron; the pure discovery logic under test doesn't need it.
vi.mock("../log", () => ({ log: vi.fn() }));

import {
  findXboxGameInstallPathInRoots,
  isXboxInstallPathIn,
  parseGamingRootBuffer,
  resolveGamingRootIn,
} from "./library";

/**
 * Build a .GamingRoot buffer in the REAL on-disk format: 4-byte ASCII "RGBX" magic, 4 header bytes
 * (`01 00 00 00` as observed on a real machine), then the UTF-16LE path. Verified against
 * `od -c D:\.GamingRoot`:
 *
 *     R   G   B   X 001  \0  \0  \0   X  \0   b  \0   o  \0   x  \0
 *     G  \0   a  \0   m  \0   e  \0   s  \0  \0  \0
 *
 * An earlier fixture encoded the magic as UTF-16LE, which no real file uses — the parser it
 * validated could never parse an actual .GamingRoot.
 */
function gamingRootBuffer(tail: string): Buffer {
  return Buffer.concat([
    Buffer.from("RGBX", "latin1"),
    Buffer.from([0x01, 0x00, 0x00, 0x00]),
    Buffer.from(tail, "utf16le"),
  ]);
}

describe("parseGamingRootBuffer", () => {
  it("parses the real on-disk byte layout captured from a live machine", () => {
    // Byte-for-byte from `od -c D:\.GamingRoot`, not synthesised by the helper below.
    const real = Buffer.from(
      [
        "52474258", // "RGBX" — ASCII magic
        "01000000", // 4 header bytes
        "580062006f007800", // "Xbox"  (UTF-16LE)
        "470061006d0065007300", // "Games" (UTF-16LE)
        "0000", // NUL terminator
      ].join(""),
      "hex",
    );
    expect(parseGamingRootBuffer(real)).toBe("XboxGames");
  });

  it("parses a well-formed buffer with a NUL terminator", () => {
    expect(parseGamingRootBuffer(gamingRootBuffer("XboxGames\0"))).toBe("XboxGames");
  });

  it("accepts a missing NUL terminator", () => {
    expect(parseGamingRootBuffer(gamingRootBuffer("XboxGames"))).toBe("XboxGames");
  });

  it("stops at the first NUL", () => {
    expect(parseGamingRootBuffer(gamingRootBuffer("Games\0trailing"))).toBe("Games");
  });

  it("rejects a wrong magic", () => {
    const wrong = Buffer.concat([
      Buffer.from("XBGR", "latin1"),
      Buffer.from([0x01, 0x00, 0x00, 0x00]),
      Buffer.from("XboxGames\0", "utf16le"),
    ]);
    expect(parseGamingRootBuffer(wrong)).toBeNull();
  });

  it("rejects a UTF-16LE-encoded magic (the format no real .GamingRoot uses)", () => {
    const utf16Magic = Buffer.concat([Buffer.from("RGBX", "utf16le"), Buffer.from("XboxGames\0", "utf16le")]);
    expect(parseGamingRootBuffer(utf16Magic)).toBeNull();
  });

  it("rejects a high-bit magic that would alias onto RGBX under ascii decoding", () => {
    const aliased = Buffer.concat([
      Buffer.from([0xd2, 0xc7, 0xc2, 0xd8]), // "RGBX" with the high bit set
      Buffer.from([0x01, 0x00, 0x00, 0x00]),
      Buffer.from("XboxGames\0", "utf16le"),
    ]);
    expect(parseGamingRootBuffer(aliased)).toBeNull();
  });

  it("rejects truncated buffers", () => {
    expect(parseGamingRootBuffer(Buffer.alloc(0))).toBeNull();
    // Magic + header but no path at all.
    expect(
      parseGamingRootBuffer(Buffer.concat([Buffer.from("RGBX", "latin1"), Buffer.from([0x01, 0, 0, 0])])),
    ).toBeNull();
  });

  it("rejects odd-length buffers", () => {
    expect(parseGamingRootBuffer(Buffer.concat([gamingRootBuffer("XboxGames\0"), Buffer.from([0x41])]))).toBeNull();
  });

  it("rejects an empty path", () => {
    expect(parseGamingRootBuffer(gamingRootBuffer("\0"))).toBeNull();
    expect(parseGamingRootBuffer(gamingRootBuffer("  \0"))).toBeNull();
  });

  it("rejects absolute and parent-traversal paths", () => {
    expect(parseGamingRootBuffer(gamingRootBuffer("C:\\Evil\0"))).toBeNull();
    expect(parseGamingRootBuffer(gamingRootBuffer("\\Evil\0"))).toBeNull();
    expect(parseGamingRootBuffer(gamingRootBuffer("..\\Evil\0"))).toBeNull();
    expect(parseGamingRootBuffer(gamingRootBuffer("Games\\..\\Evil\0"))).toBeNull();
  });

  it("never throws on garbage bytes", () => {
    expect(parseGamingRootBuffer(Buffer.from([0xff, 0xfe, 0x00, 0x01, 0x80, 0x81, 0xaa, 0xbb, 0xcc, 0xdd]))).toBeNull();
  });
});

describe("resolveGamingRootIn", () => {
  let drive: string;

  beforeEach(() => {
    drive = mkdtempSync(join(tmpdir(), "xbox-drive-"));
  });
  afterEach(() => {
    rmSync(drive, { recursive: true, force: true });
  });

  it("follows a .GamingRoot naming a NON-default folder", async () => {
    // The case the XboxGames fallback cannot rescue: if the parse fails, this drive resolves to
    // null and every game installed on it becomes undetectable.
    mkdirSync(join(drive, "My Games", "Xbox"), { recursive: true });
    writeFileSync(join(drive, ".GamingRoot"), gamingRootBuffer("My Games\\Xbox\0"));
    await expect(resolveGamingRootIn(drive)).resolves.toBe(join(drive, "My Games", "Xbox"));
  });

  it("follows a .GamingRoot naming the default folder", async () => {
    mkdirSync(join(drive, "XboxGames"), { recursive: true });
    writeFileSync(join(drive, ".GamingRoot"), gamingRootBuffer("XboxGames\0"));
    await expect(resolveGamingRootIn(drive)).resolves.toBe(join(drive, "XboxGames"));
  });

  it("falls back to XboxGames when .GamingRoot is absent", async () => {
    mkdirSync(join(drive, "XboxGames"), { recursive: true });
    await expect(resolveGamingRootIn(drive)).resolves.toBe(join(drive, "XboxGames"));
  });

  it("falls back to XboxGames when .GamingRoot is unparseable", async () => {
    mkdirSync(join(drive, "XboxGames"), { recursive: true });
    writeFileSync(join(drive, ".GamingRoot"), Buffer.from("not a gaming root", "latin1"));
    await expect(resolveGamingRootIn(drive)).resolves.toBe(join(drive, "XboxGames"));
  });

  it("falls back to XboxGames when .GamingRoot names a folder that doesn't exist", async () => {
    mkdirSync(join(drive, "XboxGames"), { recursive: true });
    writeFileSync(join(drive, ".GamingRoot"), gamingRootBuffer("Moved Elsewhere\0"));
    await expect(resolveGamingRootIn(drive)).resolves.toBe(join(drive, "XboxGames"));
  });

  it("returns null for a drive with no gaming folder at all", async () => {
    await expect(resolveGamingRootIn(drive)).resolves.toBeNull();
  });
});

describe("findXboxGameInstallPathInRoots", () => {
  let rootA: string;
  let rootB: string;

  beforeEach(() => {
    rootA = mkdtempSync(join(tmpdir(), "xbox-root-a-"));
    rootB = mkdtempSync(join(tmpdir(), "xbox-root-b-"));
  });
  afterEach(() => {
    rmSync(rootA, { recursive: true, force: true });
    rmSync(rootB, { recursive: true, force: true });
  });

  it("returns the Content dir for a normalized name match", async () => {
    mkdirSync(join(rootA, "Egging On", "Content"), { recursive: true });
    await expect(findXboxGameInstallPathInRoots([rootA], "Egging On")).resolves.toBe(
      join(rootA, "Egging On", "Content"),
    );
  });

  it("skips a matching folder without a Content dir", async () => {
    mkdirSync(join(rootA, "Egging On"), { recursive: true });
    await expect(findXboxGameInstallPathInRoots([rootA], "Egging On")).resolves.toBeNull();
  });

  it("returns null for an empty root and ignores missing roots", async () => {
    await expect(
      findXboxGameInstallPathInRoots([join(rootA, "does-not-exist"), rootA], "Egging On"),
    ).resolves.toBeNull();
  });

  it("returns the first match across roots", async () => {
    mkdirSync(join(rootA, "EggingOn", "Content"), { recursive: true });
    mkdirSync(join(rootB, "Egging On", "Content"), { recursive: true });
    await expect(findXboxGameInstallPathInRoots([rootA, rootB], "Egging On")).resolves.toBe(
      join(rootA, "EggingOn", "Content"),
    );
  });

  it("returns null when no folder matches", async () => {
    mkdirSync(join(rootA, "Marble Trap", "Content"), { recursive: true });
    await expect(findXboxGameInstallPathInRoots([rootA], "Egging On")).resolves.toBeNull();
  });
});

describe("isXboxInstallPathIn", () => {
  let gamingRoot: string;

  beforeEach(() => {
    // The Xbox app lets you pick any folder as its install location (say D:\Games); a Steam library can live under it.
    gamingRoot = mkdtempSync(join(tmpdir(), "xbox-gaming-root-"));
  });
  afterEach(() => {
    rmSync(gamingRoot, { recursive: true, force: true });
  });

  function steamLibraryGame(installdir: string, manifest: string | null): string {
    const steamapps = join(gamingRoot, "SteamLibrary", "steamapps");
    const dir = join(steamapps, "common", installdir);
    mkdirSync(dir, { recursive: true });
    if (manifest !== null) {
      writeFileSync(
        join(steamapps, "appmanifest_3240220.acf"),
        `"AppState"
{
	"appid"		"3240220"
	"installdir"		"${manifest}"
}
`,
      );
    }
    return dir;
  }

  it("flags an Xbox app install under the gaming root", async () => {
    const content = join(gamingRoot, "Grand Theft Auto V Enhanced", "Content");
    mkdirSync(content, { recursive: true });
    await expect(isXboxInstallPathIn([gamingRoot], content)).resolves.toBe(true);
  });

  it("does not flag a Steam copy whose library sits inside the gaming root (#159)", async () => {
    const dir = steamLibraryGame("Grand Theft Auto V Enhanced", "Grand Theft Auto V Enhanced");
    await expect(isXboxInstallPathIn([gamingRoot], dir)).resolves.toBe(false);
    // Folder names are matched the way Windows does, case-insensitively.
    const differentCase = steamLibraryGame("GTA V", "gta v");
    await expect(isXboxInstallPathIn([gamingRoot], differentCase)).resolves.toBe(false);
  });

  it("still flags a steamapps-looking folder that Steam has no manifest for", async () => {
    const unmanifested = steamLibraryGame("Grand Theft Auto V Enhanced", null);
    await expect(isXboxInstallPathIn([gamingRoot], unmanifested)).resolves.toBe(true);
    const otherGame = steamLibraryGame("Something Else", "Grand Theft Auto V Enhanced");
    await expect(isXboxInstallPathIn([gamingRoot], otherGame)).resolves.toBe(true);
  });

  it("ignores paths outside every gaming root", async () => {
    await expect(isXboxInstallPathIn([gamingRoot], tmpdir())).resolves.toBe(false);
  });
});
