import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import { parseCallOfDutyZombiesEngineConfig } from "@hms/game-manifest";
import { listRunningProcesses } from "../../diagnostics/process-scan";
import { getGameRuntime } from "../../embedded-server/port-registry";
import { getEngineHost } from "../../host";
import type { IpcResult } from "../../shared/game-types";
import { getInstallPath } from "../install-state";
import { serializeBlackOps3Envelope, validateBlackOps3Event } from "./protocol";

const execFileAsync = promisify(execFile);
const MAX_SEQUENCE = 2_147_483_647;
const DEFAULT_MAX_PENDING = 4096;
const DEFAULT_INGRESS_BATCH_SIZE = 16;
const DEFAULT_INGRESS_BATCH_WINDOW_MS = 50;
const FOREGROUND_WAIT_MILLISECONDS = 5_000;
const DELIVERY_PROCESS_TIMEOUT_MILLISECONDS = 45_000;

type DispatchResult = { sequence: number; queuePosition: number };
type Delivery = (installPath: string, envelopes: readonly string[]) => Promise<void>;

type QueueJob = {
  envelope: string;
  installPath: string;
  sequence: number;
  queuePosition: number;
  resolve(value: DispatchResult): void;
  reject(error: Error): void;
};

type GameQueue = { gameId: string; installPath: string; active: boolean; jobs: QueueJob[]; pending: number };

export type BlackOps3QueueOptions = {
  stateDir: string;
  deliver: Delivery;
  nowSeconds?: () => number;
  maxPending?: number;
  ingressBatchSize?: number;
  ingressBatchWindowMs?: number;
};

type SequenceState = { version: 1; byGame: Record<string, number> };

function errorOf(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

function retryableDeliveryError(error: Error): boolean {
  return (
    error.message.includes("did not acknowledge") ||
    error.message.includes("ETIMEDOUT") ||
    error.message.includes("[HMS_GAME_NOT_FOREGROUND]") ||
    error.message.includes("does not currently have an interactive game window")
  );
}

/**
 * A per-game, acknowledgement-backed ingress batcher. Sequence ids are persisted before delivery;
 * a retry reuses the same immutable group, which BO3 treats idempotently. A short coalescing window
 * prevents a livestream burst from spending one foreground/F8/ACK cycle per gift.
 */
export class BlackOps3DispatchQueue {
  readonly #statePath: string;
  readonly #deliver: Delivery;
  readonly #nowSeconds: () => number;
  readonly #maxPending: number;
  readonly #ingressBatchSize: number;
  readonly #ingressBatchWindowMs: number;
  readonly #queues = new Map<string, GameQueue>();
  #sequences: SequenceState | null = null;
  /** Bumped per assigned id; `#persistedGeneration` is the highest generation known to be on disk. */
  #assignedGeneration = 0;
  #persistedGeneration = 0;
  #persisting: Promise<void> | null = null;
  #tempCounter = 0;

  constructor(options: BlackOps3QueueOptions) {
    this.#statePath = path.join(options.stateDir, "call-of-duty-zombies-sequences.json");
    this.#deliver = options.deliver;
    this.#nowSeconds = options.nowSeconds ?? (() => Math.floor(Date.now() / 1000));
    this.#maxPending = options.maxPending ?? DEFAULT_MAX_PENDING;
    this.#ingressBatchSize = Math.max(
      1,
      Math.min(DEFAULT_INGRESS_BATCH_SIZE, options.ingressBatchSize ?? DEFAULT_INGRESS_BATCH_SIZE),
    );
    this.#ingressBatchWindowMs = Math.max(
      0,
      Math.min(1_000, options.ingressBatchWindowMs ?? DEFAULT_INGRESS_BATCH_WINDOW_MS),
    );
  }

  pending(gameId: string): number {
    let pending = 0;
    for (const queue of this.#queues.values()) {
      if (queue.gameId === gameId) pending += queue.pending;
    }
    return pending;
  }

  enqueue(
    gameId: string,
    installPath: string,
    command: string,
    params: Record<string, string> = {},
  ): Promise<DispatchResult> {
    const event = validateBlackOps3Event(command, params);
    const queueKey = this.#queueKey(gameId, installPath);
    const queue = this.#queues.get(queueKey) ?? { gameId, installPath, active: false, jobs: [], pending: 0 };
    if (queue.pending >= this.#maxPending) {
      return Promise.reject(new Error(`The Black Ops III event queue is full (${this.#maxPending} pending events).`));
    }
    this.#queues.set(queueKey, queue);

    const sequence = this.#nextSequence(gameId);
    const envelope = serializeBlackOps3Envelope(sequence, event);
    const queuePosition = queue.pending + 1;
    queue.pending += 1;

    return new Promise<DispatchResult>((resolve, reject) => {
      queue.jobs.push({ envelope, installPath, sequence, queuePosition, resolve, reject });
      void this.#drain(queueKey, queue);
    });
  }

  #loadSequences(): SequenceState {
    if (this.#sequences) return this.#sequences;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.#statePath, "utf8")) as Partial<SequenceState>;
      if (parsed.version === 1 && parsed.byGame && typeof parsed.byGame === "object") {
        this.#sequences = { version: 1, byGame: { ...parsed.byGame } };
        return this.#sequences;
      }
    } catch {
      // First launch or an interrupted legacy write: begin from the current epoch-second floor.
    }
    this.#sequences = { version: 1, byGame: {} };
    return this.#sequences;
  }

  /**
   * Assign the next id in memory only. Persistence is coalesced into one async write per ingress
   * batch (`#persistSequences`, awaited by `#drain` BEFORE delivery) instead of a sync
   * mkdir+write+rename on the main process per gift. The crash-safety invariant is unchanged: no
   * id reaches BO3 until a state file covering it is on disk. An id assigned but lost to a crash
   * before its write was never delivered, so reusing it after restart (from the stale file, or the
   * epoch-second floor when the file is missing/corrupt) cannot collide with anything BO3 has seen.
   */
  #nextSequence(gameId: string): number {
    const state = this.#loadSequences();
    const prior = Number.isSafeInteger(state.byGame[gameId]) ? state.byGame[gameId]! : 0;
    const next = Math.max(prior + 1, this.#nowSeconds());
    if (next > MAX_SEQUENCE) throw new Error("Black Ops III event sequence space has been exhausted.");
    state.byGame[gameId] = next;
    this.#assignedGeneration += 1;
    return next;
  }

  /**
   * Resolve once every id assigned before the call is persisted. One writer at a time; ids assigned
   * while a write is in flight are picked up by the next loop iteration (one more write covers the
   * whole burst). A failed write rejects the waiting batch — as the sync write used to fail its
   * enqueue — and the next batch retries.
   */
  async #persistSequences(): Promise<void> {
    const target = this.#assignedGeneration;
    while (this.#persistedGeneration < target) {
      if (!this.#persisting) {
        const generation = this.#assignedGeneration;
        const snapshot = `${JSON.stringify(this.#loadSequences(), null, 2)}\n`;
        this.#persisting = this.#writeState(snapshot)
          .then(() => {
            this.#persistedGeneration = Math.max(this.#persistedGeneration, generation);
          })
          .finally(() => {
            this.#persisting = null;
          });
      }
      await this.#persisting;
    }
  }

  /** Atomic temp+rename, same shape as the previous sync write. */
  async #writeState(serialized: string): Promise<void> {
    await fs.promises.mkdir(path.dirname(this.#statePath), { recursive: true });
    const temporary = `${this.#statePath}.${process.pid}.${Date.now()}.${this.#tempCounter++}.tmp`;
    try {
      await fs.promises.writeFile(temporary, serialized, "utf8");
      await fs.promises.rename(temporary, this.#statePath);
    } catch (error) {
      await fs.promises.rm(temporary, { force: true }).catch(() => {});
      throw error;
    }
  }

  async #deliverWithRetry(jobs: readonly QueueJob[]): Promise<void> {
    const first = jobs[0];
    if (!first) return;
    let retryDelayMilliseconds = 250;
    for (;;) {
      try {
        await this.#deliver(
          first.installPath,
          jobs.map((job) => job.envelope),
        );
        return;
      } catch (error) {
        const lastError = errorOf(error);
        // A livestream gift must not be silently discarded merely because BO3
        // is loading, temporarily unfocused, or its 100ms inbox poll missed an
        // acknowledgement. Keep the immutable batch at the head of its
        // path-bound queue until BO3 accepts it or reports a definite error.
        if (!retryableDeliveryError(lastError)) throw lastError;
        await new Promise((resolve) => setTimeout(resolve, retryDelayMilliseconds));
        retryDelayMilliseconds = Math.min(5_000, retryDelayMilliseconds * 2);
      }
    }
  }

  #queueKey(gameId: string, installPath: string): string {
    return `${gameId}\u0000${path.resolve(installPath).toLowerCase()}`;
  }

  async #drain(queueKey: string, queue: GameQueue): Promise<void> {
    if (queue.active) return;
    queue.active = true;
    try {
      while (queue.jobs.length > 0) {
        // Give near-simultaneous gifts a tiny window to join the same immutable
        // F8 transaction. Callers receive their normal asynchronous result, but
        // the game receives up to sixteen events in one acknowledged batch.
        if (this.#ingressBatchWindowMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, this.#ingressBatchWindowMs));
        }
        const jobs = queue.jobs.splice(0, this.#ingressBatchSize);
        try {
          // Ids must be durable before BO3 can see them (see #nextSequence).
          await this.#persistSequences();
          await this.#deliverWithRetry(jobs);
          for (const job of jobs) {
            job.resolve({ sequence: job.sequence, queuePosition: job.queuePosition });
          }
        } catch (error) {
          for (const job of jobs) {
            job.reject(errorOf(error));
          }
        } finally {
          queue.pending -= jobs.length;
        }
      }
    } finally {
      queue.active = false;
      if (queue.pending === 0) this.#queues.delete(queueKey);
      // A job can be appended between the final length check and active=false.
      if (queue.jobs.length > 0) void this.#drain(queueKey, queue);
    }
  }
}

function runtimeResource(name: string): string {
  const root = getEngineHost().resourcesDir();
  return path.join(root, "call-of-duty-zombies", name);
}

// Follow-up (perf): this spawns one powershell.exe per ingress batch (~200-500ms cold start each).
// A long-lived helper process fed over stdin would remove that cost during gift storms.
async function deliverWithPowerShell(installPath: string, envelopes: readonly string[]): Promise<void> {
  if (process.platform !== "win32") throw new Error("Black Ops III event delivery is supported on Windows only.");
  if (envelopes.length < 1 || envelopes.length > DEFAULT_INGRESS_BATCH_SIZE) {
    throw new Error(`Black Ops III ingress batches must contain 1-${DEFAULT_INGRESS_BATCH_SIZE} events.`);
  }
  const encodedBatch = Buffer.from(JSON.stringify(envelopes), "utf8").toString("base64");
  await execFileAsync(
    "powershell.exe",
    [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      runtimeResource("send-black-ops-3-event.ps1"),
      "-GameRoot",
      installPath,
      "-EventEnvelopesBase64",
      encodedBatch,
      "-ForegroundWaitMilliseconds",
      String(FOREGROUND_WAIT_MILLISECONDS),
    ],
    { windowsHide: true, timeout: DELIVERY_PROCESS_TIMEOUT_MILLISECONDS, maxBuffer: 1024 * 1024 },
  );
}

// One queue per state dir: a process driving several channels (the Test Bench) must never share
// dispatch sequence state between their ledgers.
const productionQueues = new Map<string, BlackOps3DispatchQueue>();

function queue(): BlackOps3DispatchQueue {
  const stateDir = getEngineHost().appDataDir();
  let existing = productionQueues.get(stateDir);
  if (!existing) {
    existing = new BlackOps3DispatchQueue({ stateDir, deliver: deliverWithPowerShell });
    productionQueues.set(stateDir, existing);
  }
  return existing;
}

function blackOps3Context(gameId: string | undefined): {
  gameId: string;
  installPath: string;
  executablePath: string;
  versionPath: string;
  logPath: string;
} {
  if (!gameId) throw new Error("A game id is required for Call of Duty Zombies events.");
  const runtime = getGameRuntime(gameId);
  if (!runtime || runtime.engine !== "call_of_duty_zombies") {
    throw new Error(`No Call of Duty Zombies runtime profile is registered for ${gameId}.`);
  }
  const config = parseCallOfDutyZombiesEngineConfig(runtime.engineConfig);
  if (!config || config.profile !== "black-ops-3") throw new Error(`The ${gameId} Zombies profile is not supported.`);
  if (runtime.steamAppId !== "311210") throw new Error(`The ${gameId} Zombies profile has an invalid Steam identity.`);
  const installPath = getInstallPath(gameId) ?? getInstallPath(runtime.id);
  if (!installPath) throw new Error("Install Call of Duty: Black Ops III Zombies through HypeMyStream first.");
  return {
    gameId: runtime.id,
    installPath,
    executablePath: path.join(installPath, config.exeName),
    versionPath: path.join(installPath, ...config.install.path.split("/"), "hypemystream-version.txt"),
    logPath: path.join(installPath, ...config.transport.logFile.split("/")),
  };
}

export async function dispatchBlackOps3Event(
  gameId: string | undefined,
  command: string,
  params: Record<string, string>,
): Promise<IpcResult<{ success: boolean; message: string; resultCode: number }>> {
  try {
    const context = blackOps3Context(gameId);
    const result = await queue().enqueue(context.gameId, context.installPath, command, params);
    return {
      ok: true,
      data: {
        success: true,
        message: `Black Ops III acknowledged ${command} (sequence ${result.sequence}).`,
        resultCode: 0,
      },
    };
  } catch (error) {
    return { ok: false, code: "MOD_DISPATCH_FAILED", message: errorOf(error).message };
  }
}

const READY_MARKER = /HMS\|READY\|3\|/;
// The mod repeats READY only every ten minutes (`ready_heartbeat` in _hms_core.gsc), and a busy
// console_mp.log can grow well past 64KB in that time, so the log is searched backwards in 64KB chunks
// and stops at the first hit (usually the first chunk), never reading more than 2MB — the old fixed
// tail size. Chunks overlap by a few bytes so a marker straddling a boundary is still found.
const LOG_CHUNK_BYTES = 64 * 1024;
const LOG_MAX_SCAN_BYTES = 2 * 1024 * 1024;
const LOG_CHUNK_OVERLAP = 32;

/** Whether READY appears in `[floor, size)` of the file, scanning backwards from the end. */
async function logRangeHasReady(filePath: string, size: number, floor: number): Promise<boolean> {
  const handle = await fs.promises.open(filePath, "r");
  try {
    let end = size;
    while (end > floor) {
      const start = Math.max(floor, end - LOG_CHUNK_BYTES);
      const length = Math.min(end + LOG_CHUNK_OVERLAP, size) - start;
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, start);
      // latin1: the marker is ASCII, and a chunk boundary may split a multi-byte UTF-8 character.
      if (READY_MARKER.test(buffer.toString("latin1", 0, bytesRead))) return true;
      end = start;
    }
    return false;
  } finally {
    await handle.close();
  }
}

type LogVerdict = { size: number; mtimeMs: number; birthtimeMs?: number; sessionStart: number; ready: boolean };
const logVerdicts = new Map<string, LogVerdict>();

/**
 * Whether the console log shows READY for the session that started at `sessionStart`. Health is polled
 * every 5s, so the verdict is remembered per log: an unchanged log (same size + mtime) reuses it with
 * no read at all; a log that only grew is searched just in the appended bytes (a READY already seen
 * this session cannot be un-written by an append); anything else — first look, new game session,
 * truncated/rotated log — is a fresh backward scan. "Only grew" also requires the same file identity
 * (birthtime) and a non-decreasing mtime, so a log recreated and regrown past its old size mid-session
 * is rescanned rather than inheriting a stale READY. Exported for tests.
 */
export async function blackOps3LogShowsReady(
  logPath: string,
  stats: { size: number; mtimeMs: number; birthtimeMs?: number },
  sessionStart: number,
): Promise<boolean> {
  const prior = logVerdicts.get(logPath);
  const sameSession = prior !== undefined && prior.sessionStart === sessionStart;
  if (sameSession && prior.size === stats.size && prior.mtimeMs === stats.mtimeMs) return prior.ready;
  const sameFile =
    sameSession &&
    (prior.birthtimeMs === undefined || stats.birthtimeMs === undefined || prior.birthtimeMs === stats.birthtimeMs);
  const grew = sameFile && stats.size > prior.size && stats.mtimeMs >= prior.mtimeMs;
  let ready: boolean;
  if (grew && prior.ready) {
    ready = true;
  } else {
    const floor = grew
      ? Math.max(0, prior.size - LOG_CHUNK_OVERLAP, stats.size - LOG_MAX_SCAN_BYTES)
      : Math.max(0, stats.size - LOG_MAX_SCAN_BYTES);
    ready = await logRangeHasReady(logPath, stats.size, floor);
  }
  logVerdicts.set(logPath, {
    size: stats.size,
    mtimeMs: stats.mtimeMs,
    birthtimeMs: stats.birthtimeMs,
    sessionStart,
    ready,
  });
  return ready;
}

const versionCache = new Map<string, { mtimeMs: number; size: number; value: string }>();

/** The installed mod's version marker, re-read only when the file's mtime/size changes. */
async function readModVersion(versionPath: string): Promise<string> {
  let stats: fs.Stats;
  try {
    stats = await fs.promises.stat(versionPath);
  } catch {
    versionCache.delete(versionPath);
    return "unknown";
  }
  const cached = versionCache.get(versionPath);
  if (cached && cached.mtimeMs === stats.mtimeMs && cached.size === stats.size) return cached.value;
  try {
    const value = (await fs.promises.readFile(versionPath, "utf8")).trim() || "unknown";
    versionCache.set(versionPath, { mtimeMs: stats.mtimeMs, size: stats.size, value });
    return value;
  } catch {
    return "unknown";
  }
}

export async function checkBlackOps3Health(gameId: string | undefined): Promise<
  IpcResult<{
    modVersion: string;
    gameVersion: string;
    playerName: string;
    worldName: string;
    serverRunning: boolean;
    gameSlug: string;
  }>
> {
  try {
    const context = blackOps3Context(gameId);
    const processes = await listRunningProcesses();
    const expectedExe = path.resolve(context.executablePath).toLowerCase().replaceAll("/", "\\");
    const gameProcess = processes?.find((candidate) => candidate.path.replaceAll("/", "\\") === expectedExe);
    if (!gameProcess) {
      return { ok: false, code: "MOD_UNREACHABLE", message: "Call of Duty: Black Ops III is not running." };
    }
    let stats: fs.Stats;
    try {
      stats = await fs.promises.stat(context.logPath);
    } catch {
      return { ok: false, code: "MOD_UNREACHABLE", message: "BO3 is running, but the Zombies mod log is not ready." };
    }
    const currentSessionLog = gameProcess.started > 0 && stats.mtimeMs >= gameProcess.started - 2_000;
    const ready = currentSessionLog && (await blackOps3LogShowsReady(context.logPath, stats, gameProcess.started));
    if (!ready) {
      return {
        ok: false,
        code: "MOD_UNREACHABLE",
        message: "BO3 is running, but the HypeMyStream Zombies mod has not reported ready for this session.",
      };
    }
    const version = await readModVersion(context.versionPath);
    return {
      ok: true,
      data: {
        modVersion: version,
        gameVersion: "Black Ops III",
        playerName: "Streamer",
        worldName: "Zombies",
        serverRunning: true,
        gameSlug: "call-of-duty-black-ops-3-zombies",
      },
    };
  } catch (error) {
    return { ok: false, code: "MOD_UNREACHABLE", message: errorOf(error).message };
  }
}
