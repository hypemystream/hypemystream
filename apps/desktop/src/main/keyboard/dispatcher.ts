import path from "node:path";
import { app } from "electron";
import { IpcChannels } from "../../shared/ipc-channels";
import { log } from "../log-collector";
import { sendToMainWindow } from "../windows";

const DEFAULT_GAP_MS = 250;
const MAX_QUEUE_DEPTH = 200;
const STATUS_THROTTLE_MS = 100;
let addon = null;
let addonLoadAttempted = false;
function tryLoadAddon() {
  if (addon || addonLoadAttempted) return addon;
  addonLoadAttempted = true;
  const candidates = [
    // Packaged: electron-builder extraResources copies it next to the app bundle.
    path.join(process.resourcesPath, "keyboard.node"),
    // Dev: the committed prebuilt binary (present on a fresh clone).
    path.join(app.getAppPath(), "..", "native", "keyboard", "prebuilt", "keyboard.node"),
    path.join(app.getAppPath(), "native", "keyboard", "prebuilt", "keyboard.node"),
    // Dev fallback: a locally-rebuilt binary under build/Release/.
    path.join(app.getAppPath(), "..", "native", "keyboard", "build", "Release", "keyboard.node"),
    path.join(app.getAppPath(), "native", "keyboard", "build", "Release", "keyboard.node"),
  ];
  for (const path of candidates) {
    try {
      const req = eval("require");
      const mod = req(path);
      if (typeof mod.keyDown === "function" && typeof mod.keyUp === "function") {
        addon = mod;
        log("info", "Keyboard: native addon loaded", { path });
        return addon;
      }
    } catch {}
  }
  return null;
}
class KeyboardDispatcher {
  constructor(loadAddon = tryLoadAddon) {
    this.loadAddon = loadAddon;
  }
  active = null;
  /**
   * FIFO queue, capped at MAX_QUEUE_DEPTH. Streak gifts (10 roses → 10 presses) all get
   * through; only a sustained flood beyond the cap collapses the oldest pending items.
   */
  queue = [];
  /** Timestamp (ms) of the last throttled status emit, used to coalesce during drain. */
  lastStatusEmitAt = 0;
  worker = null;
  /** Per-game enable toggle. Undefined or true = enabled. */
  enabledByGame = new Map();
  /** Per-game gap between invocations (resolved from user override → admin default → global default). */
  gapByGame = new Map();
  /**
   * Overall "running" flag. Set while the worker loop is actively draining.
   * The renderer's queue-depth indicator subscribes to status updates.
   */
  running = false;
  lastError = null;
  enqueue(item) {
    if (!this.isEnabled(item.gameId)) {
      log("info", "Keyboard: enqueue skipped (game disabled)", { gameId: item.gameId });
      return;
    }
    this.queue.push(item);
    if (this.queue.length > MAX_QUEUE_DEPTH) {
      this.queue.splice(0, this.queue.length - MAX_QUEUE_DEPTH);
    }
    this.emitStatusThrottled();
    this.kickWorker();
  }
  setGameEnabled(gameId, enabled) {
    this.enabledByGame.set(gameId, enabled);
    if (!enabled) this.clearQueueForGame(gameId);
    this.emitStatus();
  }
  isEnabled(gameId) {
    const v = this.enabledByGame.get(gameId);
    return v === undefined ? true : v;
  }
  setGap(gameId, gapMs) {
    this.gapByGame.set(gameId, Math.max(0, Math.round(gapMs)));
  }
  getQueueDepth() {
    return this.queue.length;
  }
  getStatus() {
    return {
      depth: this.queue.length,
      running: this.running,
      lastError: this.lastError,
      // The overall "enabled" flag we report is true iff any game is enabled — the renderer
      // uses per-game state for toggle UI, this is just the broad signal.
      enabled: [...this.enabledByGame.values()].some((v) => v) || this.enabledByGame.size === 0,
    };
  }
  clearQueue() {
    this.queue = [];
    this.active?.controller.abort();
    this.emitStatus();
  }
  clearQueueForGame(gameId) {
    this.queue = this.queue.filter((q) => q.gameId !== gameId);
    if (this.active?.gameId === gameId) this.active.controller.abort();
    this.emitStatus();
  }
  kickWorker() {
    if (this.worker) return;
    this.worker = this.drain().finally(() => {
      this.worker = null;
    });
  }
  async drain() {
    this.running = true;
    this.emitStatus();
    try {
      while (this.queue.length > 0) {
        const item = this.queue.shift();
        if (!this.isEnabled(item.gameId)) continue;
        const controller = new AbortController();
        this.active = { gameId: item.gameId, controller };
        try {
          if (item.preDelayMs && item.preDelayMs > 0) {
            await sleep(item.preDelayMs, controller.signal);
            if (!this.isEnabled(item.gameId)) continue;
          }
          await pressChord(this.loadAddon(), item.keys, item.durationMs, controller.signal);
          this.lastError = null;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") continue;
          this.lastError = { gameId: item.gameId, message: err instanceof Error ? err.message : String(err) };
          this.emitStatus();
          log("error", "Keyboard: press failed", {
            gameId: item.gameId,
            keys: item.keys,
            error: err instanceof Error ? err.message : String(err),
          });
        } finally {
          this.active = null;
        }
        const gap = this.gapByGame.get(item.gameId) ?? DEFAULT_GAP_MS;
        if (this.queue.length > 0 && gap > 0) await sleep(gap);
        this.emitStatusThrottled();
      }
    } finally {
      this.running = false;
      this.emitStatus();
    }
  }
  /** Send the current status to the main renderer immediately, resetting the throttle window. */
  emitStatus() {
    this.lastStatusEmitAt = Date.now();
    sendToMainWindow(IpcChannels.KEYBOARD_QUEUE_STATUS, this.getStatus());
  }
  /**
   * Emit at most once per STATUS_THROTTLE_MS. The drain loop's forced start/end emits
   * guarantee the renderer always converges on a correct final depth/running value.
   */
  emitStatusThrottled() {
    if (Date.now() - this.lastStatusEmitAt >= STATUS_THROTTLE_MS) {
      this.emitStatus();
    }
  }
}
async function pressChord(native, keys, durationMs, signal) {
  if (!native) {
    throw new Error(
      "Keyboard input is unavailable: the native keyboard module could not be loaded. Reinstall HypeMyStream.",
    );
  }
  const downCount = native.keyDown(keys);
  if (downCount !== keys.length) {
    if (downCount > 0) {
      native.keyUp(keys);
    }
    throw new Error(
      `Windows accepted ${downCount}/${keys.length} key-down events. Check key names and run HypeMyStream at the same privilege level as the game.`,
    );
  }
  let waitError;
  try {
    await sleep(durationMs, signal);
  } catch (error) {
    waitError = error;
  }
  const upCount = native.keyUp(keys);
  if (upCount !== keys.length) {
    throw new Error(`Windows accepted ${upCount}/${keys.length} key-up events; one or more keys may still be held.`);
  }
  if (waitError) throw waitError;
}
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Keyboard input cancelled", "AbortError"));
    };
    const timer = setTimeout(
      () => {
        signal?.removeEventListener("abort", abort);
        resolve();
      },
      Math.max(0, ms),
    );
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}
let instance = null;

export function getKeyboardDispatcher() {
  if (!instance) instance = new KeyboardDispatcher();
  return instance;
}
