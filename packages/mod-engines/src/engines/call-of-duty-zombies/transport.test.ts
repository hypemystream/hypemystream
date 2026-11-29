import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installTestHost } from "../../test-support/test-host";
import { BlackOps3DispatchQueue, blackOps3LogShowsReady } from "./transport";

installTestHost();

const roots: string[] = [];
function tempDir(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hms-bo3-queue-"));
  roots.push(root);
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("BlackOps3DispatchQueue", () => {
  it("coalesces a burst into one ordered, atomic ingress batch", async () => {
    const delivered: string[][] = [];
    const queue = new BlackOps3DispatchQueue({
      stateDir: tempDir(),
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 1,
      deliver: async (_root, envelopes) => {
        await new Promise((resolve) => setTimeout(resolve, 2));
        delivered.push([...envelopes]);
      },
    });

    await Promise.all([
      queue.enqueue("game-bo3", "C:\\BO3", "heal_full"),
      queue.enqueue("game-bo3", "C:\\BO3", "give_max_ammo", { target: "all" }),
      queue.enqueue("game-bo3", "C:\\BO3", "damage_player", { amount: "75" }),
    ]);

    expect(delivered).toEqual([
      [
        "1800000000|heal_full|streamer|0|0|0|",
        "1800000001|give_max_ammo|all|0|0|0|",
        "1800000002|damage_player|streamer|75|0|0|",
      ],
    ]);
    expect(queue.pending("game-bo3")).toBe(0);
  });

  it("chunks a large burst into bounded ordered ingress batches", async () => {
    const delivered: string[][] = [];
    const queue = new BlackOps3DispatchQueue({
      stateDir: tempDir(),
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 1,
      deliver: async (_root, envelopes) => {
        delivered.push([...envelopes]);
      },
    });

    await Promise.all(Array.from({ length: 20 }, () => queue.enqueue("game-bo3", "C:\\BO3", "heal_full")));

    expect(delivered.map((batch) => batch.length)).toEqual([16, 4]);
    expect(delivered.flat()).toEqual(
      Array.from({ length: 20 }, (_, index) => `18000000${String(index).padStart(2, "0")}|heal_full|streamer|0|0|0|`),
    );
  });

  it("persists monotonic sequences across queue instances", async () => {
    const stateDir = tempDir();
    const deliver = vi.fn(async (_installPath: string, _envelopes: readonly string[]) => {});
    const first = new BlackOps3DispatchQueue({
      stateDir,
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 0,
      deliver,
    });
    await first.enqueue("game-bo3", "C:\\BO3", "heal_full");
    const second = new BlackOps3DispatchQueue({
      stateDir,
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 0,
      deliver,
    });
    await second.enqueue("game-bo3", "C:\\BO3", "heal_full");
    expect(deliver.mock.calls.map((call) => call[1])).toEqual([
      ["1800000000|heal_full|streamer|0|0|0|"],
      ["1800000001|heal_full|streamer|0|0|0|"],
    ]);
  });

  it("retries an unacknowledged ingress batch with the same ids before continuing", async () => {
    const attempts: string[][] = [];
    const queue = new BlackOps3DispatchQueue({
      stateDir: tempDir(),
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 0,
      deliver: async (_root, envelopes) => {
        attempts.push([...envelopes]);
        if (attempts.length === 1) throw new Error("BO3 did not acknowledge batch within the timeout");
      },
    });
    await queue.enqueue("game-bo3", "C:\\BO3", "heal_full");
    expect(attempts).toEqual([["1800000000|heal_full|streamer|0|0|0|"], ["1800000000|heal_full|streamer|0|0|0|"]]);
  });

  it("retains a batch while BO3 is temporarily in the background", async () => {
    const attempts: string[][] = [];
    const queue = new BlackOps3DispatchQueue({
      stateDir: tempDir(),
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 0,
      deliver: async (_root, envelopes) => {
        attempts.push([...envelopes]);
        if (attempts.length === 1) throw new Error("[HMS_GAME_NOT_FOREGROUND] BO3 stayed in the background");
      },
    });

    await queue.enqueue("game-bo3", "C:\\BO3", "heal_full");
    expect(attempts).toEqual([["1800000000|heal_full|streamer|0|0|0|"], ["1800000000|heal_full|streamer|0|0|0|"]]);
  });

  it("never mixes events from different install paths", async () => {
    const delivered: Array<{ root: string; envelopes: string[] }> = [];
    const queue = new BlackOps3DispatchQueue({
      stateDir: tempDir(),
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 1,
      deliver: async (root, envelopes) => {
        delivered.push({ root, envelopes: [...envelopes] });
      },
    });

    await Promise.all([
      queue.enqueue("game-bo3", "C:\\BO3-A", "heal_full"),
      queue.enqueue("game-bo3", "C:\\BO3-B", "give_max_ammo"),
    ]);
    expect(delivered).toEqual([
      { root: "C:\\BO3-A", envelopes: ["1800000000|heal_full|streamer|0|0|0|"] },
      { root: "C:\\BO3-B", envelopes: ["1800000001|give_max_ammo|all|0|0|0|"] },
    ]);
  });

  it("persists every id with one coalesced async write before BO3 can see it", async () => {
    const stateDir = tempDir();
    const statePath = path.join(stateDir, "call-of-duty-zombies-sequences.json");
    const rename = vi.spyOn(fs.promises, "rename");
    const persistedAtDelivery: number[] = [];
    const queue = new BlackOps3DispatchQueue({
      stateDir,
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 1,
      deliver: async (_root, envelopes) => {
        const state = JSON.parse(fs.readFileSync(statePath, "utf8")) as { byGame: Record<string, number> };
        const highest = Math.max(...envelopes.map((envelope) => Number(envelope.split("|")[0])));
        expect(state.byGame["game-bo3"]).toBeGreaterThanOrEqual(highest); // durable before delivery
        persistedAtDelivery.push(state.byGame["game-bo3"]!);
      },
    });

    try {
      await Promise.all(Array.from({ length: 10 }, () => queue.enqueue("game-bo3", "C:\\BO3", "heal_full")));
      expect(persistedAtDelivery).toEqual([1_800_000_009]);
      expect(rename.mock.calls.filter(([, to]) => String(to) === statePath)).toHaveLength(1); // not one per gift
    } finally {
      rename.mockRestore();
    }
  });

  it("rejects a batch whose ids could not be persisted, then recovers on the next batch", async () => {
    const stateDir = tempDir();
    const deliver = vi.fn(async (_installPath: string, _envelopes: readonly string[]) => {});
    const queue = new BlackOps3DispatchQueue({
      stateDir,
      nowSeconds: () => 1_800_000_000,
      ingressBatchWindowMs: 0,
      deliver,
    });
    const rename = vi.spyOn(fs.promises, "rename").mockRejectedValueOnce(new Error("EPERM: simulated"));
    try {
      await expect(queue.enqueue("game-bo3", "C:\\BO3", "heal_full")).rejects.toThrow("EPERM");
      expect(deliver).not.toHaveBeenCalled(); // never deliver an id that isn't durable
      await queue.enqueue("game-bo3", "C:\\BO3", "heal_full");
      expect(deliver.mock.calls.map((call) => call[1])).toEqual([["1800000001|heal_full|streamer|0|0|0|"]]);
      expect(fs.readdirSync(stateDir)).toEqual(["call-of-duty-zombies-sequences.json"]); // failed temp cleaned up
    } finally {
      rename.mockRestore();
    }
  });

  it("fails fast at the explicit queue bound", async () => {
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queue = new BlackOps3DispatchQueue({
      stateDir: tempDir(),
      maxPending: 1,
      ingressBatchWindowMs: 0,
      deliver: async () => blocked,
    });
    const first = queue.enqueue("game-bo3", "C:\\BO3", "heal_full");
    await expect(queue.enqueue("game-bo3", "C:\\BO3", "heal_full")).rejects.toThrow("queue is full");
    release();
    await first;
  });
});

describe("blackOps3LogShowsReady", () => {
  const READY = "HMS|READY|3|zm_castle\n";
  function writeLog(content: string): { file: string; stats: { size: number; mtimeMs: number } } {
    const file = path.join(tempDir(), "console_mp.log");
    fs.writeFileSync(file, content, "latin1");
    return { file, stats: { size: Buffer.byteLength(content, "latin1"), mtimeMs: 1 } };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("finds a READY line older than one 64KB chunk (the heartbeat is every ten minutes)", async () => {
    const { file, stats } = writeLog(READY + "x".repeat(300 * 1024));
    await expect(blackOps3LogShowsReady(file, stats, 1000)).resolves.toBe(true);
  });

  it("does not look further back than 2MB", async () => {
    const { file, stats } = writeLog(READY + "x".repeat(2 * 1024 * 1024 + 10));
    await expect(blackOps3LogShowsReady(file, stats, 1001)).resolves.toBe(false);
  });

  it("finds a marker straddling a chunk boundary", async () => {
    // Place the marker so it starts a few bytes before the last chunk's start.
    const { file, stats } = writeLog(`${"x".repeat(1000)}${READY}${"y".repeat(64 * 1024 - 5)}`);
    await expect(blackOps3LogShowsReady(file, stats, 1002)).resolves.toBe(true);
  });

  it("reuses the verdict without reading when size and mtime are unchanged", async () => {
    const { file, stats } = writeLog(`noise\n${READY}`);
    await blackOps3LogShowsReady(file, stats, 1003);
    const open = vi.spyOn(fs.promises, "open");
    await expect(blackOps3LogShowsReady(file, { ...stats }, 1003)).resolves.toBe(true);
    expect(open).not.toHaveBeenCalled();
  });

  it("scans only appended bytes, and rescans for a new game session", async () => {
    const { file, stats } = writeLog("x".repeat(100 * 1024));
    await expect(blackOps3LogShowsReady(file, stats, 1004)).resolves.toBe(false);
    fs.appendFileSync(file, READY, "latin1");
    const grown = { size: stats.size + READY.length, mtimeMs: 2 };
    const read = vi.spyOn(fs.promises, "open");
    await expect(blackOps3LogShowsReady(file, grown, 1004)).resolves.toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
    // A different process start is a new session: the old verdict is not reused.
    fs.writeFileSync(file, "x".repeat(10), "latin1");
    await expect(blackOps3LogShowsReady(file, { size: 10, mtimeMs: 3 }, 2000)).resolves.toBe(false);
  });

  it("rescans a log recreated and regrown past its old size in the same session", async () => {
    const { file } = writeLog(READY);
    const first = { size: READY.length, mtimeMs: 10, birthtimeMs: 100 };
    await expect(blackOps3LogShowsReady(file, first, 3000)).resolves.toBe(true);
    fs.writeFileSync(file, "x".repeat(READY.length * 4), "latin1");
    const recreated = { size: READY.length * 4, mtimeMs: 20, birthtimeMs: 200 };
    await expect(blackOps3LogShowsReady(file, recreated, 3000)).resolves.toBe(false);
  });
});
