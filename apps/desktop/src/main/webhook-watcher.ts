import { BrowserWindow, net } from "electron";
import { IpcChannels } from "../shared/ipc-channels";

const watches = new Map();
const POLL_INTERVAL_MS = 5000;
const REQUEST_TIMEOUT_MS = 2000;
function getWindows() {
  return BrowserWindow.getAllWindows();
}
async function probe(origin) {
  try {
    const res = await net.fetch(`${origin}/`, {
      method: "GET",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    void res.body?.cancel().catch(() => {});
    return true;
  } catch {
    return false;
  }
}
function emit(gameId, reachable, origin) {
  for (const win of getWindows()) {
    win.webContents.send(IpcChannels.WEBHOOK_STATUS, { gameId, reachable, origin });
  }
}
async function runProbe(gameId) {
  const state = watches.get(gameId);
  if (!state) return;
  const reachable = await probe(state.origin);
  if (!watches.has(gameId)) return;
  if (state.reachable !== reachable) {
    state.reachable = reachable;
    emit(gameId, reachable, state.origin);
  }
}

export function startWebhookWatch(gameId, origin) {
  const existing = watches.get(gameId);
  if (existing) {
    if (existing.origin === origin) return;
    clearInterval(existing.timer);
    watches.delete(gameId);
  }
  const timer = setInterval(() => {
    void runProbe(gameId);
  }, POLL_INTERVAL_MS);
  const state = { origin, timer, reachable: null };
  watches.set(gameId, state);
  void runProbe(gameId);
}

export function stopWebhookWatch(gameId) {
  const state = watches.get(gameId);
  if (!state) return;
  clearInterval(state.timer);
  watches.delete(gameId);
}

export function stopAllWebhookWatches() {
  for (const state of watches.values()) clearInterval(state.timer);
  watches.clear();
}
