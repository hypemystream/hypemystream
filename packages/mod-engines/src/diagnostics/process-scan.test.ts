import { execFile } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PROCESS_SCAN_TTL_MS,
  type RunningProcess,
  gameStartUnder,
  invalidateProcessScanCache,
  isProcessRunningUnder,
  listRunningProcesses,
} from "./process-scan";

vi.mock("node:child_process", () => ({ execFile: vi.fn() }));

const proc = (path: string, started = 0): RunningProcess => ({ path, started });

describe("isProcessRunningUnder", () => {
  it("matches a process running under the install path (case-insensitive)", () => {
    expect(isProcessRunningUnder("C:\\Games\\WP", [proc("c:\\games\\wp\\waterpark.exe")])).toBe(true);
  });

  it("does not match a sibling folder that shares a path prefix", () => {
    expect(isProcessRunningUnder("C:\\Games\\WP", [proc("c:\\games\\wprong\\game.exe")])).toBe(false);
  });

  it("returns false when nothing runs under the path", () => {
    expect(isProcessRunningUnder("C:\\Games\\WP", [proc("c:\\windows\\explorer.exe")])).toBe(false);
  });

  it("returns null when the scan is unavailable", () => {
    expect(isProcessRunningUnder("C:\\Games\\WP", null)).toBe(null);
  });

  it("returns null when there is no recorded install path", () => {
    expect(isProcessRunningUnder(null, [proc("c:\\games\\wp\\game.exe")])).toBe(null);
  });

  // Xbox app (Game Pass) games run from a WindowsApps package junction pointing at the mutable
  // install, often on a different drive — so the reported path shares no prefix with the install
  // path we record. Verified on a real Game Pass Palworld: the process reports
  // C:\Program Files\WindowsApps\PocketpairInc.Palworld_…\Pal\Binaries\WinGDK\… while the install is
  // D:\XboxGames\Palworld\Content. Without the resolved path this guard is blind and we would
  // extract over a running game.
  it("matches an Xbox install through the resolved package-junction path", () => {
    const xboxProc: RunningProcess = {
      path: "c:\\program files\\windowsapps\\pocketpairinc.palworld_1.10.619.0_x64__ad4psfrxyesvt\\pal\\binaries\\wingdk\\palworld-wingdk-shipping.exe",
      realPath: "d:\\xboxgames\\palworld\\content\\pal\\binaries\\wingdk\\palworld-wingdk-shipping.exe",
      started: 0,
    };
    expect(isProcessRunningUnder("D:\\XboxGames\\Palworld\\Content", [xboxProc])).toBe(true);
    // The unresolved path must still not match an unrelated install on the same gaming root.
    expect(isProcessRunningUnder("D:\\XboxGames\\Supermarket Simulator\\Content", [xboxProc])).toBe(false);
  });

  it("still boundary-matches on the resolved path (no sibling-prefix false positive)", () => {
    const p: RunningProcess = {
      path: "c:\\program files\\windowsapps\\pkg\\game.exe",
      realPath: "d:\\xboxgames\\wp\\content\\game.exe",
      started: 0,
    };
    expect(isProcessRunningUnder("D:\\XboxGames\\WPRong\\Content", [p])).toBe(false);
  });
});

describe("gameStartUnder", () => {
  it("returns the earliest start time under the path (the game's launch, not a later child)", () => {
    const procs = [proc("c:\\games\\wp\\waterpark.exe", 1000), proc("c:\\games\\wp\\anticheat.exe", 3000)];
    expect(gameStartUnder("C:\\Games\\WP", procs)).toBe(1000);
  });

  it("ignores processes outside the path", () => {
    expect(gameStartUnder("C:\\Games\\WP", [proc("c:\\windows\\explorer.exe", 5000)])).toBe(null);
  });

  it("returns null when start times are unknown (0)", () => {
    expect(gameStartUnder("C:\\Games\\WP", [proc("c:\\games\\wp\\waterpark.exe", 0)])).toBe(null);
  });

  it("returns null when the scan is unavailable or no install path", () => {
    expect(gameStartUnder("C:\\Games\\WP", null)).toBe(null);
    expect(gameStartUnder(null, [proc("c:\\games\\wp\\x.exe", 1000)])).toBe(null);
  });
});

describe("listRunningProcesses cache", () => {
  const realPlatform = process.platform;
  let spawns = 0;

  beforeEach(() => {
    Object.defineProperty(process, "platform", { value: "win32" });
    invalidateProcessScanCache();
    spawns = 0;
    // promisify(execFile) on a plain mock resolves with the callback's second argument.
    vi.mocked(execFile).mockImplementation(((...args: unknown[]) => {
      spawns++;
      const cb = args[args.length - 1] as (err: Error | null, out: { stdout: string; stderr: string }) => void;
      setTimeout(() => cb(null, { stdout: `C:\\Games\\WP\\wp.exe|${spawns}\r\n`, stderr: "" }), 0);
    }) as unknown as typeof execFile);
  });

  afterEach(() => {
    Object.defineProperty(process, "platform", { value: realPlatform });
    vi.useRealTimers();
  });

  it("shares one in-flight scan and serves repeat calls within the TTL from cache", async () => {
    const [a, b] = await Promise.all([listRunningProcesses(), listRunningProcesses()]);
    expect(a).toEqual([{ path: "c:\\games\\wp\\wp.exe", started: 1 }]);
    expect(b).toBe(a);
    await listRunningProcesses();
    expect(spawns).toBe(1);
  });

  it("rescans once the TTL lapses", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await listRunningProcesses();
    vi.setSystemTime(Date.now() + PROCESS_SCAN_TTL_MS + 1);
    await expect(listRunningProcesses()).resolves.toEqual([{ path: "c:\\games\\wp\\wp.exe", started: 2 }]);
    expect(spawns).toBe(2);
  });

  it("{ fresh: true } bypasses the cache and refreshes it", async () => {
    await listRunningProcesses();
    await expect(listRunningProcesses({ fresh: true })).resolves.toEqual([
      { path: "c:\\games\\wp\\wp.exe", started: 2 },
    ]);
    await expect(listRunningProcesses()).resolves.toEqual([{ path: "c:\\games\\wp\\wp.exe", started: 2 }]);
    expect(spawns).toBe(2);
  });

  it("never caches a failed scan", async () => {
    vi.mocked(execFile).mockImplementationOnce(((...args: unknown[]) => {
      spawns++;
      (args[args.length - 1] as (err: Error) => void)(new Error("timed out"));
    }) as unknown as typeof execFile);
    await expect(listRunningProcesses()).resolves.toBeNull();
    await expect(listRunningProcesses()).resolves.not.toBeNull();
    expect(spawns).toBe(2);
  });
});
