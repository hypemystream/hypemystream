import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  type Footprint,
  type FootprintFile,
  beginInstall,
  buildFootprintFiles,
  buildFootprintFilesAsync,
  completeInstall,
  computeInheritableRels,
  getFootprint,
  getInstall,
  getRuntimeOwner,
  invalidateLedgerCache,
  isSafeBlackOps3LaunchConfigContent,
  reapSupersededFiles,
  reapSupersededFilesAsync,
  reconcileOnStartup,
  removeOwnedFiles,
  removeOwnedFilesAsync,
  setInstall,
  setRuntimeOwner,
  verifyFootprint,
} from "./install-state-core";

describe("runtime release ledger compatibility", () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "hms-runtime-ledger-"));
  const installDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-runtime-game-"));

  afterAll(() => {
    fs.rmSync(appData, { recursive: true, force: true });
    fs.rmSync(installDir, { recursive: true, force: true });
  });

  it("reads legacy ownership entries and round-trips optional release provenance", () => {
    fs.writeFileSync(
      path.join(appData, "runtimes.json"),
      JSON.stringify({ [installDir]: { legacy: { managedByUs: false, fingerprint: "old" } } }),
    );
    expect(getRuntimeOwner(appData, installDir, "legacy")).toEqual({ managedByUs: false, fingerprint: "old" });

    setRuntimeOwner(appData, installDir, "current", {
      managedByUs: true,
      fingerprint: "new",
      releaseId: "opaque-release",
      sourceUrl: "https://example/runtime.zip",
      installedAt: "2026-07-18T00:00:00.000Z",
    });
    expect(getRuntimeOwner(appData, installDir, "current")).toMatchObject({
      releaseId: "opaque-release",
      sourceUrl: "https://example/runtime.zip",
      installedAt: "2026-07-18T00:00:00.000Z",
    });
  });
});

describe("missing-ledger cache", () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "hms-missing-ledger-"));

  afterAll(() => {
    fs.rmSync(appData, { recursive: true, force: true });
  });

  it("caches a missing ledger until this process writes it or the cache is invalidated", () => {
    expect(getInstall(appData, "g1")).toBeNull();
    // Another process creating the ledger is not seen until invalidation (same rule as parsed ledgers).
    fs.writeFileSync(path.join(appData, "installs.json"), JSON.stringify({ g1: { path: "C:/elsewhere" } }));
    expect(getInstall(appData, "g1")).toBeNull();
    invalidateLedgerCache(appData);
    expect(getInstall(appData, "g1")).toEqual({ path: "C:/elsewhere" });

    fs.rmSync(path.join(appData, "installs.json"));
    invalidateLedgerCache(appData);
    expect(getInstall(appData, "g2")).toBeNull();
    setInstall(appData, "g2", { path: "C:/games/g2", sourceHash: "h" });
    expect(getInstall(appData, "g2")).toEqual({ path: "C:/games/g2", sourceHash: "h" });
  });
});

// unlinkSync is wrapped (real implementation by default) so the reap carryover test can force a
// single deletion failure — the "DLL locked by a running game" case — without touching real state.
// promises.stat is wrapped so a test can rewrite a file between removeOwnedFilesAsync's gate and delete.
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    fsyncSync: vi.fn(actual.fsyncSync),
    renameSync: vi.fn(actual.renameSync),
    unlinkSync: vi.fn(actual.unlinkSync),
    promises: { ...actual.promises, stat: vi.fn(actual.promises.stat), unlink: vi.fn(actual.promises.unlink) },
  };
});

const sha = (content: string): string => createHash("sha256").update(content).digest("hex");
const BO3_LAUNCH_INBOX_LINES = [
  'modvar hms_event ""',
  'modvar hms_batch_id "0"',
  'modvar hms_batch_count "0"',
  ...Array.from({ length: 16 }, (_, index) => `modvar hms_batch_${index} ""`),
  'modvar hms_batch_commit ""',
];

function bo3LaunchConfig(safeTestMode = "0", offlineAiLimit = "24", newline = "\n"): string {
  return (
    [
      `modvar hms_safe_test_mode "${safeTestMode}"`,
      `modvar hms_offline_ai_limit "${offlineAiLimit}"`,
      ...BO3_LAUNCH_INBOX_LINES,
    ].join(newline) + newline
  );
}

function legacyBo3LaunchConfig(safeTestMode = "0", offlineAiLimit = "24"): string {
  return `modvar hms_safe_test_mode "${safeTestMode}"\r\nmodvar hms_offline_ai_limit "${offlineAiLimit}"\r\n`;
}

describe("BO3 launch config compatibility", () => {
  it("accepts the bounded two-line config written by production v0.3.110 and v0.3.111", () => {
    expect(isSafeBlackOps3LaunchConfigContent(legacyBo3LaunchConfig("1", "64"))).toBe(true);
  });

  it("rejects extra commands and out-of-range settings in the legacy shape", () => {
    expect(isSafeBlackOps3LaunchConfigContent(`${legacyBo3LaunchConfig()}quit\r\n`)).toBe(false);
    expect(isSafeBlackOps3LaunchConfigContent(legacyBo3LaunchConfig("1", "65"))).toBe(false);
  });
});

/**
 * verifyFootprint re-hashes the files we own on disk against the recorded footprint — the dev
 * "modified / missing since install" signal behind the Mod State panel. Read-only.
 */
describe("verifyFootprint", () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "hms-fp-"));
  const installDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-game-"));
  const gameId = "game-fp-test";
  const rel = "mod/main.lua";
  const abs = path.join(installDir, rel);

  const write = (content: string): string => {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    return createHash("sha256").update(content).digest("hex");
  };

  afterAll(() => {
    fs.rmSync(appData, { recursive: true, force: true });
    fs.rmSync(installDir, { recursive: true, force: true });
  });

  it("reports not-installed when there is no install record", async () => {
    expect(await verifyFootprint(appData, "no-such-game")).toMatchObject({ installed: false, hasFootprint: false });
  });

  it("detects clean, modified, and missing owned files vs the ledger (ignoring preexisting)", async () => {
    const sha256 = write("-- original\n");
    setInstall(appData, gameId, { path: installDir, sourceHash: "url-hash" });
    completeInstall(appData, installDir, gameId, [
      { rel, sha256, preexisted: false },
      { rel: "shared/third-party.txt", sha256: "n/a", preexisted: true },
    ]);

    // Clean — on-disk matches the recorded hash; the preexisting file is not counted as ours.
    let v = await verifyFootprint(appData, gameId);
    expect(v).toMatchObject({ installed: true, hasFootprint: true, ownedFileCount: 1 });
    expect(v.modifiedFiles).toEqual([]);
    expect(v.missingFiles).toEqual([]);

    // Modified — edit the owned file (the normal "iterating locally" state).
    write("-- edited locally\n");
    v = await verifyFootprint(appData, gameId);
    expect(v.modifiedFiles).toEqual([rel]);
    expect(v.missingFiles).toEqual([]);

    // Missing — delete the owned file.
    fs.rmSync(abs);
    v = await verifyFootprint(appData, gameId);
    expect(v.missingFiles).toEqual([rel]);
    expect(v.modifiedFiles).toEqual([]);
  });

  it("accepts strict BO3 runtime rewrites but still reports arbitrary edits and missing mutable files", async () => {
    const mutableGameId = "game-bo3-mutable";
    const eventRel = "mods/hypemystream/hms_event.cfg";
    const launchRel = "mods/hypemystream/hms_launch.cfg";
    const eventAbs = path.join(installDir, eventRel);
    const launchAbs = path.join(installDir, launchRel);
    fs.mkdirSync(path.dirname(eventAbs), { recursive: true });
    fs.writeFileSync(eventAbs, "// empty release inbox\n");
    fs.writeFileSync(launchAbs, bo3LaunchConfig());
    setInstall(appData, mutableGameId, { path: installDir, sourceHash: "url-hash" });
    completeInstall(appData, installDir, mutableGameId, [
      {
        rel: eventRel,
        sha256: sha("// empty release inbox\n"),
        preexisted: false,
        mutablePolicy: "bo3-event-envelope-v2",
      },
      {
        rel: launchRel,
        sha256: sha(bo3LaunchConfig()),
        preexisted: false,
        mutablePolicy: "bo3-launch-settings-v1",
      },
    ]);

    fs.writeFileSync(eventAbs, 'modvar hms_event "123|random_points|all|-10|50"\n');
    fs.writeFileSync(launchAbs, bo3LaunchConfig("1", "64", "\r\n"));
    let verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([]);
    expect(verification.missingFiles).toEqual([]);

    fs.writeFileSync(launchAbs, legacyBo3LaunchConfig("1", "64"));
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([]);

    fs.writeFileSync(
      launchAbs,
      bo3LaunchConfig("1", "64").replace('modvar hms_batch_15 ""', 'modvar hms_batch_15 "1"'),
    );
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([launchRel]);
    fs.writeFileSync(launchAbs, bo3LaunchConfig("1", "64", "\r\n"));

    fs.writeFileSync(
      eventAbs,
      [
        'modvar hms_batch_id "124"',
        'modvar hms_batch_count "2"',
        'modvar hms_batch_0 "124|heal_full|streamer|0|0"',
        'modvar hms_batch_1 "125|random_points|all|-10|50"',
        'modvar hms_batch_commit "124"',
      ].join("\r\n"),
    );
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([]);

    // Protocol v3 batches carry a third integer and the sanitised viewer name.
    fs.writeFileSync(
      eventAbs,
      [
        'modvar hms_batch_id "126"',
        'modvar hms_batch_count "2"',
        'modvar hms_batch_0 "126|spawn_horde|streamer|8|2|0|Cool Viewer_1"',
        'modvar hms_batch_1 "127|heal_full|streamer|0|0|0|"',
        'modvar hms_batch_commit "126"',
      ].join("\r\n"),
    );
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([]);

    // A viewer name can never smuggle a quote/semicolon into the exec'd config.
    fs.writeFileSync(
      eventAbs,
      [
        'modvar hms_batch_id "128"',
        'modvar hms_batch_count "1"',
        'modvar hms_batch_0 "128|spawn_horde|streamer|8|2|0|x;quit"',
        'modvar hms_batch_commit "128"',
      ].join("\r\n"),
    );
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([eventRel]);

    fs.writeFileSync(eventAbs, "streamer custom config\n");
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.modifiedFiles).toEqual([eventRel]);

    fs.unlinkSync(launchAbs);
    verification = await verifyFootprint(appData, mutableGameId);
    expect(verification.missingFiles).toEqual([launchRel]);
  });
});

describe("buildFootprintFiles", () => {
  const installDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-bff-"));
  afterAll(() => fs.rmSync(installDir, { recursive: true, force: true }));

  const write = (rel: string, content: string): void => {
    const abs = path.join(installDir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  };

  it("dedupes, sorts, hashes off disk, and skips rels not on disk", () => {
    write("a.txt", "content-a");
    write("B/b.txt", "content-b");
    const files = buildFootprintFiles(installDir, ["a.txt", "B/b.txt", "a.txt", "missing.txt"]);
    expect(files.map((f) => f.rel)).toEqual(["B/b.txt", "a.txt"]); // sorted, deduped, missing dropped
    expect(files.map((f) => f.sha256)).toEqual([sha("content-b"), sha("content-a")]);
    expect(files.every((f) => f.preexisted === false)).toBe(true);
  });

  it("hashes the bytes actually on disk even when a pre-extract hash was cached for the same mtime+size", async () => {
    // computeInheritableRels hashes (and caches) the PRE-extract bytes; a same-size overwrite that
    // lands within the filesystem's mtime granularity would otherwise serve that stale digest here.
    write("swap.dll", "AAAA");
    const abs = path.join(installDir, "swap.dll");
    const stat = fs.statSync(abs);
    const prior: Footprint = {
      status: "installed",
      files: [{ rel: "swap.dll", sha256: sha("AAAA"), preexisted: false }],
    };
    await computeInheritableRels(installDir, prior); // seeds the hash cache with the AAAA digest

    fs.writeFileSync(abs, "BBBB"); // same size…
    fs.utimesSync(abs, stat.atime, stat.mtime); // …and forced-identical mtime → cache key unchanged

    const files = buildFootprintFiles(installDir, ["swap.dll"]);
    expect(files[0]?.sha256).toBe(sha("BBBB")); // must be the real on-disk bytes, not the cached AAAA
  });

  it("flags preexisted rels, and inheritance overrides the flag", () => {
    write("a.txt", "content-a");
    write("B/b.txt", "content-b");
    const preexistedRels = new Set(["a.txt", "B/b.txt"]);
    const withoutInherit = buildFootprintFiles(installDir, ["a.txt", "B/b.txt"], { preexistedRels });
    expect(withoutInherit.map((f) => f.preexisted)).toEqual([true, true]);
    const withInherit = buildFootprintFiles(installDir, ["a.txt", "B/b.txt"], {
      preexistedRels,
      inheritedRels: new Set(["a.txt"]),
    });
    expect(withInherit.find((f) => f.rel === "a.txt")?.preexisted).toBe(false);
    expect(withInherit.find((f) => f.rel === "B/b.txt")?.preexisted).toBe(true);
  });
});

describe("computeInheritableRels", () => {
  const installDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-inherit-"));
  afterAll(() => fs.rmSync(installDir, { recursive: true, force: true }));

  it("inherits only prior-OWNED files whose bytes still match the recorded hash", async () => {
    const write = (rel: string, content: string): void => {
      const abs = path.join(installDir, ...rel.split("/"));
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content);
    };
    write("core/unchanged.dll", "v1-bytes");
    write("core/edited.dll", "user-edited-bytes");
    write("core/theirs.dll", "streamer-bytes");
    const prior: Footprint = {
      status: "installed",
      files: [
        { rel: "core/unchanged.dll", sha256: sha("v1-bytes"), preexisted: false },
        { rel: "core/edited.dll", sha256: sha("v1-bytes"), preexisted: false }, // edited since install
        { rel: "core/theirs.dll", sha256: sha("streamer-bytes"), preexisted: true }, // never ours
        { rel: "core/gone.dll", sha256: sha("v1-bytes"), preexisted: false }, // deleted since install
      ],
    };
    expect(await computeInheritableRels(installDir, prior)).toEqual(new Set(["core/unchanged.dll"]));
    expect(await computeInheritableRels(installDir, null)).toEqual(new Set());
  });
});

describe("reapSupersededFiles", () => {
  const makeDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "hms-reap-"));
  const write = (dir: string, rel: string, content: string): FootprintFile => {
    const abs = path.join(dir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    return { rel, sha256: sha(content), preexisted: false };
  };
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
  });

  it("deletes prior-owned files the new install no longer ships and prunes vacated dirs", () => {
    const dir = makeDir();
    dirs.push(dir);
    const kept = write(dir, "plugins/kept.dll", "kept-bytes");
    const dropped = write(dir, "plugins/old/dropped.dll", "old-bytes");
    const prior: Footprint = { status: "installed", files: [kept, dropped] };
    const { result, carryover } = reapSupersededFiles(dir, prior, [{ ...kept, sha256: sha("kept-v2") }]);
    expect(result.removed).toEqual(["plugins/old/dropped.dll"]);
    expect(carryover).toEqual([]);
    expect(fs.existsSync(path.join(dir, "plugins/old"))).toBe(false); // vacated dir pruned
    expect(fs.existsSync(path.join(dir, "plugins/kept.dll"))).toBe(true);
  });

  it("never touches preexisted or user-modified prior entries", () => {
    const dir = makeDir();
    dirs.push(dir);
    const theirs = { ...write(dir, "theirs.dll", "streamer-bytes"), preexisted: true };
    const edited = write(dir, "edited.dll", "v1-bytes");
    fs.writeFileSync(path.join(dir, "edited.dll"), "user-edited"); // hash no longer matches
    const prior: Footprint = { status: "installed", files: [theirs, edited] };
    const { result, carryover } = reapSupersededFiles(dir, prior, []);
    expect(result.removed).toEqual([]);
    expect(carryover).toEqual([]); // skipped (user-modified) is NOT carried over
    expect(fs.existsSync(path.join(dir, "theirs.dll"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "edited.dll"))).toBe(true);
  });

  it("treats a case-only rename as the same file (never deletes what the install just wrote)", () => {
    const dir = makeDir();
    dirs.push(dir);
    const prior: Footprint = { status: "installed", files: [write(dir, "Plugins/Mod.dll", "same-bytes")] };
    const { result } = reapSupersededFiles(dir, prior, [
      { rel: "plugins/mod.dll", sha256: sha("same-bytes"), preexisted: false },
    ]);
    expect(result.removed).toEqual([]);
    expect(fs.existsSync(path.join(dir, "Plugins", "Mod.dll"))).toBe(true);
  });

  it("carries over entries whose deletion failed (locked file) for retry on the next pass", () => {
    const dir = makeDir();
    dirs.push(dir);
    const locked = write(dir, "locked.dll", "locked-bytes");
    const prior: Footprint = { status: "installed", files: [locked] };
    vi.mocked(fs.unlinkSync).mockImplementationOnce(() => {
      throw new Error("EBUSY: resource busy or locked");
    });
    const { result, carryover } = reapSupersededFiles(dir, prior, []);
    expect(result.failed).toEqual(["locked.dll"]);
    expect(carryover).toEqual([locked]);
  });
});

// The async variants are what the app's install/uninstall paths run; the sync ones stay for the
// mod-doctor rig. Every case runs both against identical trees and requires identical results.
describe("async footprint variants match their sync counterparts", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
  });
  const makeTree = (files: Record<string, string>): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-async-parity-"));
    dirs.push(dir);
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, ...rel.split("/"));
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content);
    }
    return dir;
  };
  const snapshot = (dir: string): string[] =>
    (fs.readdirSync(dir, { recursive: true }) as string[]).map((p) => p.split(path.sep).join("/")).sort();

  // More than the concurrency bound (8), plus a duplicate, a missing rel, and nested dirs.
  const tree = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`BepInEx/plugins/p${i}/mod${i}.dll`, `b${i}`]));

  it("buildFootprintFilesAsync: same sorted/deduped/hashed output and preexisted rule", async () => {
    const dir = makeTree(tree);
    const rels = [...Object.keys(tree).reverse(), "BepInEx/plugins/p3/mod3.dll", "missing.dll"];
    const opts = {
      preexistedRels: new Set(["BepInEx/plugins/p1/mod1.dll", "BepInEx/plugins/p2/mod2.dll"]),
      inheritedRels: new Set(["BepInEx/plugins/p2/mod2.dll"]),
    };
    const expected = buildFootprintFiles(dir, rels, opts);
    expect(expected).toHaveLength(20);
    expect(await buildFootprintFilesAsync(dir, rels, opts)).toEqual(expected);
  });

  it("buildFootprintFilesAsync hashes the real bytes even when a same mtime+size digest is cached", async () => {
    const dir = makeTree({ "swap.dll": "AAAA" });
    const abs = path.join(dir, "swap.dll");
    const stat = fs.statSync(abs);
    await computeInheritableRels(dir, {
      status: "installed",
      files: [{ rel: "swap.dll", sha256: sha("AAAA"), preexisted: false }],
    });
    fs.writeFileSync(abs, "BBBB");
    fs.utimesSync(abs, stat.atime, stat.mtime);
    expect((await buildFootprintFilesAsync(dir, ["swap.dll"]))[0]?.sha256).toBe(sha("BBBB"));
  });

  it("removeOwnedFilesAsync: same removed/skipped/failed, same disk result, vacated dirs pruned", async () => {
    const files = { ...tree, "edited.dll": "v1", "theirs.dll": "user" };
    const footprint = (): Footprint => ({
      status: "installed",
      files: [
        ...Object.entries(tree).map(([rel, content]) => ({ rel, sha256: sha(content), preexisted: false })),
        { rel: "BepInEx/plugins/p0/mod0.dll", sha256: sha("b0"), preexisted: false }, // duplicate → already gone
        { rel: "edited.dll", sha256: sha("v0"), preexisted: false }, // user-modified → skipped
        { rel: "theirs.dll", sha256: sha("user"), preexisted: true }, // pre-existing → skipped
        { rel: "gone.dll", sha256: sha("x"), preexisted: false }, // absent → nothing
        { rel: "../escape.dll", sha256: sha("x"), preexisted: false }, // traversal → skipped
      ],
    });
    const syncDir = makeTree(files);
    const asyncDir = makeTree(files);
    const expected = removeOwnedFiles(syncDir, footprint());
    expect(expected.removed).toHaveLength(20);
    expect(expected.skipped).toEqual(["edited.dll", "theirs.dll", "../escape.dll"]);
    expect(await removeOwnedFilesAsync(asyncDir, footprint())).toEqual(expected);
    expect(snapshot(asyncDir)).toEqual(snapshot(syncDir));
    expect(snapshot(asyncDir)).toEqual(["edited.dll", "theirs.dll"]); // BepInEx/plugins/* chain pruned
  });

  it("removeOwnedFilesAsync never deletes a file rewritten between its hash gate and its delete", async () => {
    const dir = makeTree({ "raced.dll": "ours", "plain.dll": "ours-too" });
    const raced = path.join(dir, "raced.dll");
    const realStat = vi.mocked(fs.promises.stat).getMockImplementation();
    let racedStats = 0;
    // Stats on raced.dll: the gate's existence stat, hashFileAsync's cache stat, then the re-stat
    // right before unlink. The user/game rewrites it just before that last one — after the hash
    // already proved the OLD bytes ours.
    vi.mocked(fs.promises.stat).mockImplementation((async (p: fs.PathLike, opts?: fs.StatOptions) => {
      if (String(p) === raced && ++racedStats === 3) fs.writeFileSync(raced, "user's new bytes");
      return realStat?.(p, opts);
    }) as typeof fs.promises.stat);
    try {
      const result = await removeOwnedFilesAsync(dir, {
        status: "installed",
        files: [
          { rel: "raced.dll", sha256: sha("ours"), preexisted: false },
          { rel: "plain.dll", sha256: sha("ours-too"), preexisted: false },
        ],
      });
      expect(racedStats).toBe(3);
      expect(result).toEqual({ removed: ["plain.dll"], skipped: ["raced.dll"], failed: [] });
      expect(fs.readFileSync(raced, "utf8")).toBe("user's new bytes");
    } finally {
      vi.mocked(fs.promises.stat).mockImplementation(realStat as typeof fs.promises.stat);
    }
  });

  it("reapSupersededFilesAsync carries a locked (failed) deletion over for retry", async () => {
    const dir = makeTree({ "locked.dll": "locked-bytes", "dropped.dll": "old" });
    const locked: FootprintFile = { rel: "locked.dll", sha256: sha("locked-bytes"), preexisted: false };
    const dropped: FootprintFile = { rel: "dropped.dll", sha256: sha("old"), preexisted: false };
    // Fail the delete of locked.dll by path, not by call order: the deletes are not ordered.
    const realUnlink = vi.mocked(fs.promises.unlink).getMockImplementation();
    vi.mocked(fs.promises.unlink).mockImplementation((async (p: fs.PathLike) => {
      if (path.basename(String(p)) === "locked.dll") {
        throw Object.assign(new Error("EBUSY: resource busy or locked"), { code: "EBUSY" });
      }
      return realUnlink?.(p);
    }) as typeof fs.promises.unlink);
    try {
      const { result, carryover } = await reapSupersededFilesAsync(
        dir,
        { status: "installed", files: [locked, dropped] },
        [],
      );
      expect(result).toEqual({ removed: ["dropped.dll"], skipped: [], failed: ["locked.dll"] });
      expect(carryover).toEqual([locked]);
      expect(fs.existsSync(path.join(dir, "locked.dll"))).toBe(true);
    } finally {
      vi.mocked(fs.promises.unlink).mockImplementation(realUnlink as typeof fs.promises.unlink);
    }
  });
});

describe("beginInstall journal + reconcileOnStartup", () => {
  const makeAppData = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "hms-journal-"));
  const installDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-journal-game-"));
  const priorFiles: FootprintFile[] = [{ rel: "mod/main.lua", sha256: sha("v1"), preexisted: false }];
  const dirs: string[] = [installDir];
  afterAll(() => {
    for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
  });

  it("restores a crashed over-the-top update to the prior installed footprint", () => {
    const appData = makeAppData();
    dirs.push(appData);
    setInstall(appData, "game-x", { path: installDir, sourceHash: "h1" });
    beginInstall(appData, installDir, "game-x", "bepinex", priorFiles);
    expect(getFootprint(appData, installDir, "game-x")).toMatchObject({ status: "installing", files: priorFiles });

    expect(reconcileOnStartup(appData)).toEqual(["game-x"]);
    expect(getFootprint(appData, installDir, "game-x")).toMatchObject({
      status: "installed",
      files: priorFiles,
      runtime: "bepinex",
    });
    expect(getInstall(appData, "game-x")).toMatchObject({ path: installDir }); // install record kept
  });

  it("clears a crashed FRESH install (empty journal) as before", () => {
    const appData = makeAppData();
    dirs.push(appData);
    beginInstall(appData, installDir, "game-x", "bepinex");
    expect(reconcileOnStartup(appData)).toEqual(["game-x"]);
    expect(getFootprint(appData, installDir, "game-x")).toBeNull();
  });

  it("clears a journal with prior files when no matching install record exists", () => {
    const appData = makeAppData();
    dirs.push(appData);
    setInstall(appData, "game-x", { path: "D:\\somewhere-else", sourceHash: "h1" });
    beginInstall(appData, installDir, "game-x", "bepinex", priorFiles);
    expect(reconcileOnStartup(appData)).toEqual(["game-x"]);
    expect(getFootprint(appData, installDir, "game-x")).toBeNull();
    expect(getInstall(appData, "game-x")).toBeNull();
  });
});

describe("atomic ledger persistence", () => {
  const dirs: string[] = [];
  const makeAppData = (): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-ledger-"));
    dirs.push(dir);
    return dir;
  };

  afterAll(() => {
    for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  it("creates a missing channel app-data directory on the first ledger write", () => {
    const parent = fs.mkdtempSync(path.join(os.tmpdir(), "hms-ledger-parent-"));
    dirs.push(parent);
    const appData = path.join(parent, "never-created", "channel");

    setInstall(appData, "game-first-write", { path: "C:\\Games\\First", sourceHash: "hash-first" });

    expect(getInstall(appData, "game-first-write")).toEqual({
      path: "C:\\Games\\First",
      sourceHash: "hash-first",
    });
    expect(fs.existsSync(path.join(appData, "installs.json"))).toBe(true);
  });

  it("flushes a unique same-directory temp before rename and leaves stale or foreign temps untouched", () => {
    const appData = makeAppData();
    const stale = path.join(appData, ".installs.json.hms-ledger-999-00000000-0000-4000-8000-000000000000.tmp");
    fs.writeFileSync(stale, "foreign-or-stale-bytes");
    const fsyncCall = vi.mocked(fs.fsyncSync).mock.calls.length;
    const renameCall = vi.mocked(fs.renameSync).mock.calls.length;

    setInstall(appData, "game-atomic", { path: "C:\\Games\\Atomic", sourceHash: "hash-a" });

    const [temp, canonical] = vi.mocked(fs.renameSync).mock.calls[renameCall] ?? [];
    expect(path.dirname(String(temp))).toBe(appData);
    expect(path.basename(String(temp))).toMatch(
      /^\.installs\.json\.hms-ledger-\d+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.tmp$/,
    );
    expect(canonical).toBe(path.join(appData, "installs.json"));
    expect(fs.existsSync(String(temp))).toBe(false);
    expect(fs.readFileSync(stale, "utf8")).toBe("foreign-or-stale-bytes");
    expect(vi.mocked(fs.fsyncSync).mock.invocationCallOrder[fsyncCall]).toBeLessThan(
      vi.mocked(fs.renameSync).mock.invocationCallOrder[renameCall] ?? Number.POSITIVE_INFINITY,
    );
    expect(getInstall(appData, "game-atomic")).toEqual({ path: "C:\\Games\\Atomic", sourceHash: "hash-a" });
  });

  it("keeps the prior canonical ledger and invalidates phantom cache state when rename fails", () => {
    const appData = makeAppData();
    setInstall(appData, "game-existing", { path: "C:\\Games\\Existing", sourceHash: "hash-old" });
    const canonical = path.join(appData, "installs.json");
    const before = fs.readFileSync(canonical, "utf8");
    vi.mocked(fs.renameSync).mockImplementationOnce(() => {
      throw Object.assign(new Error("simulated rename failure"), { code: "EIO" });
    });

    expect(() => setInstall(appData, "game-phantom", { path: "C:\\Games\\Phantom", sourceHash: "hash-new" })).toThrow(
      "simulated rename failure",
    );

    expect(fs.readFileSync(canonical, "utf8")).toBe(before);
    expect(getInstall(appData, "game-existing")).toEqual({
      path: "C:\\Games\\Existing",
      sourceHash: "hash-old",
    });
    expect(getInstall(appData, "game-phantom")).toBeNull();
    expect(fs.readdirSync(appData).filter((name) => name.includes(".hms-ledger-"))).toEqual([]);
  });

  it("does not expose an unflushed replacement and succeeds cleanly on the next write", () => {
    const appData = makeAppData();
    setInstall(appData, "game-retry", { path: "C:\\Games\\V1", sourceHash: "hash-v1" });
    const canonical = path.join(appData, "installs.json");
    const before = fs.readFileSync(canonical, "utf8");
    vi.mocked(fs.fsyncSync).mockImplementationOnce(() => {
      throw Object.assign(new Error("simulated fsync failure"), { code: "EIO" });
    });

    expect(() => setInstall(appData, "game-retry", { path: "C:\\Games\\V2", sourceHash: "hash-v2" })).toThrow(
      "simulated fsync failure",
    );
    expect(fs.readFileSync(canonical, "utf8")).toBe(before);
    expect(getInstall(appData, "game-retry")).toEqual({ path: "C:\\Games\\V1", sourceHash: "hash-v1" });

    setInstall(appData, "game-retry", { path: "C:\\Games\\V2", sourceHash: "hash-v2" });
    expect(getInstall(appData, "game-retry")).toEqual({ path: "C:\\Games\\V2", sourceHash: "hash-v2" });
    expect(JSON.parse(fs.readFileSync(canonical, "utf8"))).toEqual({
      "game-retry": { path: "C:\\Games\\V2", sourceHash: "hash-v2" },
    });
  });
});
