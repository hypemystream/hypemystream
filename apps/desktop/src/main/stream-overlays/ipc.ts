import path from "node:path";
import { app, ipcMain } from "electron";
import { LIVE_CAPABILITIES } from "../../shared/game-types";
import { IpcChannels } from "../../shared/ipc-channels";
import { get, post, patch, del, put } from "../api-client";
import { getLiveManager } from "../live/manager";
import { log } from "../log-collector";
import { createDayStateStore } from "./day-store";
import { offlineProgress } from "./kinds-engine";
import { STREAM_OVERLAY_REQUEST_LIMITS } from "@hms/api-contract";

const STREAM_OVERLAYS_LIVE_CONFIG_TIMEOUT_MS = 4000;
const STREAM_OVERLAYS_LIVE_CONFIG_RETRY_MS = [5000, 15000, 30000, 60000];
function createStreamOverlaysLiveConfigLoader(deps) {
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((timer) => clearTimeout(timer));
  let generation = 0;
  let loadedGeneration = null;
  let failureLogged = false;
  let retryWanted = false;
  let retryTimer = null;
  let retryAttempt = 0;
  const fetchConfig = async () => {
    let result;
    try {
      result = await deps.get("/api/stream-overlays/live-config", {
        timeoutMs: STREAM_OVERLAYS_LIVE_CONFIG_TIMEOUT_MS,
      });
    } catch (err) {
      result = { ok: false, code: "NETWORK_ERROR", message: err instanceof Error ? err.message : String(err) };
    }
    if (!result.ok) {
      if (!failureLogged) {
        failureLogged = true;
        deps.log("warn", "Overlays: live config unavailable (retried while live)", { code: result.code });
      }
      return { ok: false, retry: result.code !== "NOT_FOUND" };
    }
    if (failureLogged) deps.log("info", "Overlays: live config loaded after a failure");
    failureLogged = false;
    return { ok: true, config: result.data };
  };
  const cancelRetry = () => {
    if (retryTimer !== null) clearTimer(retryTimer);
    retryTimer = null;
  };
  const scheduleRetry = () => {
    if (retryTimer !== null || !retryWanted || !deps.isLive()) return;
    const delay =
      STREAM_OVERLAYS_LIVE_CONFIG_RETRY_MS[Math.min(retryAttempt, STREAM_OVERLAYS_LIVE_CONFIG_RETRY_MS.length - 1)];
    retryAttempt++;
    retryTimer = setTimer(() => {
      retryTimer = null;
      if (!deps.isLive()) {
        retryWanted = false;
        retryAttempt = 0;
        return;
      }
      loader.refresh().catch(() => {});
    }, delay);
  };
  const settle = (fetched) => {
    if (fetched.ok) {
      retryWanted = false;
      retryAttempt = 0;
      cancelRetry();
      return;
    }
    retryWanted = fetched.retry;
    scheduleRetry();
  };
  const loader = {
    async load() {
      cancelRetry();
      retryAttempt = 0;
      if (!deps.enabled()) {
        retryWanted = false;
        loadedGeneration = null;
        return null;
      }
      try {
        let mine = generation;
        let fetched = await fetchConfig();
        if (mine !== generation) {
          mine = generation;
          fetched = await fetchConfig();
        }
        loadedGeneration = mine;
        settle(fetched);
        return fetched.ok ? fetched.config : null;
      } catch {
        loadedGeneration = null;
        settle({ ok: false, retry: true });
        return null;
      }
    },
    refreshIfStale() {
      if (!deps.enabled()) return;
      const loaded = loadedGeneration;
      loadedGeneration = null;
      if (loaded !== null && loaded !== generation) {
        loader.refresh().catch(() => {});
        return;
      }
      scheduleRetry();
    },
    async refresh() {
      const mine = ++generation;
      if (!deps.enabled() || !deps.isLive()) return;
      let fetched;
      try {
        fetched = await fetchConfig();
      } catch {
        fetched = { ok: false, retry: true };
      }
      if (mine !== generation) return;
      settle(fetched);
      if (fetched.ok) deps.apply(fetched.config);
    },
  };
  return loader;
}
const STREAM_OVERLAYS_OFFLINE_REPUBLISH_MS = 3 * 60000;
const STREAM_OVERLAYS_OFFLINE_RETRY_MS = 30000;
const STREAM_OVERLAYS_OFFLINE_HOLD_WAIT_MS = 3000;
const OFFLINE_STOP_CODES = new Set(["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND"]);
function createStreamOverlaysOfflinePublisher(deps) {
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((timer2) => clearTimeout(timer2));
  let gameId = null;
  let platform = "tiktok";
  let known = false;
  let held = false;
  let started = false;
  let generation = 0;
  let inflight = Promise.resolve();
  let timer = null;
  const blocked = () => !known || held || !deps.enabled() || deps.isLive();
  const releaseIfDropped = () => {
    if (held && started && !deps.isLive()) held = false;
  };
  const schedule = (ms) => {
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => {
      timer = null;
      if (blocked()) {
        if (known) schedule(STREAM_OVERLAYS_OFFLINE_REPUBLISH_MS);
        return;
      }
      publish().catch(() => {});
    }, ms);
  };
  const run = async (mine) => {
    let result;
    try {
      result = await deps.get("/api/stream-overlays/live-config", {
        timeoutMs: STREAM_OVERLAYS_LIVE_CONFIG_TIMEOUT_MS,
      });
    } catch {
      return false;
    }
    if (mine !== generation || blocked()) return true;
    if (!result.ok) return OFFLINE_STOP_CODES.has(result.code) ? "stop" : false;
    const items = offlineProgress(result.data, {
      gameId,
      countsLikes: LIVE_CAPABILITIES[platform]?.roomLikeTotal ?? true,
      dayStore: deps.dayStore(),
    });
    const max = STREAM_OVERLAY_REQUEST_LIMITS.progressMaxItems;
    for (let i = 0; i < items.length; i += max) {
      if (mine !== generation || blocked()) return true;
      const posted = await deps
        .post("/api/stream-overlays/progress", { items: items.slice(i, i + max) })
        .catch((err) => ({ ok: false, code: "NETWORK_ERROR", message: String(err) }));
      if (!posted.ok) {
        if (OFFLINE_STOP_CODES.has(posted.code)) return "stop";
        deps.log("warn", "Overlays: couldn't update the pages while offline", { code: posted.code });
        return false;
      }
    }
    return true;
  };
  const publish = () => {
    const mine = ++generation;
    if (blocked()) return inflight;
    const job = run(mine).then((outcome) => {
      if (mine !== generation) return;
      if (outcome === "stop") {
        known = false;
        return;
      }
      schedule(outcome ? STREAM_OVERLAYS_OFFLINE_REPUBLISH_MS : STREAM_OVERLAYS_OFFLINE_RETRY_MS);
    });
    inflight = job.catch(() => {});
    return job;
  };
  return {
    setGame(nextGame, nextPlatform) {
      gameId = nextGame;
      platform = nextPlatform;
      known = true;
      releaseIfDropped();
      return publish();
    },
    refresh() {
      releaseIfDropped();
      return publish();
    },
    liveStarted() {
      started = true;
    },
    async holdForLive() {
      held = true;
      started = false;
      generation++;
      if (timer !== null) clearTimer(timer);
      timer = null;
      let waited;
      await Promise.race([
        inflight,
        new Promise((resolve) => {
          waited = setTimeout(resolve, STREAM_OVERLAYS_OFFLINE_HOLD_WAIT_MS);
        }),
      ]);
      clearTimeout(waited);
    },
    endLive() {
      held = false;
      return publish();
    },
  };
}
function invalid() {
  return { ok: false, code: "VALIDATION_ERROR", message: "Invalid overlay request." };
}
const isId = (value) => typeof value === "string" && value.length > 0 && value.length <= 200;
function overlayPath(id) {
  return `/api/stream-overlays/${encodeURIComponent(id)}`;
}
function unwrapOverlay(result) {
  return result.ok ? { ok: true, data: result.data.overlay } : result;
}

export function registerStreamOverlaysIpcHandlers() {
  let dayStoreOpened = false;
  let dayStore = null;
  const enabled = () => {
    if (!dayStoreOpened) {
      dayStoreOpened = true;
      try {
        dayStore = createDayStateStore({
          filePath: path.join(app.getPath("userData"), "stream-overlays-day.json"),
          onError: (message) => log("warn", "Overlays: couldn't save the day's tops", { message }),
        });
        getLiveManager().setStreamOverlayDayStore(dayStore);
      } catch (err) {
        log("warn", "Overlays: day store unavailable", { message: err instanceof Error ? err.message : String(err) });
      }
    }
    return true;
  };
  const loader = createStreamOverlaysLiveConfigLoader({
    enabled,
    get,
    apply: (config) => getLiveManager().updateConfig({ streamOverlays: config }),
    isLive: () => getLiveManager().currentState !== "disconnected",
    log: (level, message, meta) => log(level, message, meta),
  });
  const offline = createStreamOverlaysOfflinePublisher({
    enabled,
    get,
    post,
    isLive: () => getLiveManager().currentState !== "disconnected",
    dayStore: () => dayStore,
    log: (level, message, meta) => log(level, message, meta),
  });
  const refreshLive = () => {
    loader.refresh().catch(() => {});
    offline.refresh().catch(() => {});
  };
  const afterWrite = (result) => {
    if (result.ok) refreshLive();
    return result;
  };
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_LIST, async () => {
    return get("/api/stream-overlays");
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_CREATE, async (_e, input) => {
    if (!input || typeof input.type !== "string") return invalid();
    return afterWrite(unwrapOverlay(await post("/api/stream-overlays", input)));
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_UPDATE, async (_e, input) => {
    if (!isId(input?.id) || !input.patch || typeof input.patch !== "object") return invalid();
    return afterWrite(unwrapOverlay(await patch(overlayPath(input.id), input.patch)));
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_DELETE, async (_e, input) => {
    if (!isId(input?.id)) return invalid();
    return afterWrite(await del(overlayPath(input.id)));
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_DUPLICATE, async (_e, input) => {
    if (!isId(input?.id)) return invalid();
    return afterWrite(unwrapOverlay(await post(`${overlayPath(input.id)}/duplicate`, {})));
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_SAVE_GAME, async (_e, input) => {
    if (!isId(input?.id) || !isId(input.gameId) || !input.config || typeof input.config !== "object") {
      return invalid();
    }
    const path2 = `${overlayPath(input.id)}/games/${encodeURIComponent(input.gameId)}`;
    return afterWrite(unwrapOverlay(await put(path2, { config: input.config })));
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_DELETE_GAME, async (_e, input) => {
    if (!isId(input?.id) || !isId(input.gameId)) return invalid();
    const path2 = `${overlayPath(input.id)}/games/${encodeURIComponent(input.gameId)}`;
    return afterWrite(unwrapOverlay(await del(path2)));
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_GET_URL, async (_e, input) => {
    if (!isId(input?.id)) return invalid();
    return get(`${overlayPath(input.id)}/obs-url`);
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_REGENERATE_URL, async (_e, input) => {
    if (!isId(input?.id)) return invalid();
    return post(`${overlayPath(input.id)}/regenerate-url`, {});
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_SET_OFFLINE_GAME, async (_e, input) => {
    const gameId = input?.gameId ?? null;
    if (gameId !== null && !isId(gameId)) return invalid();
    const platform =
      typeof input?.platform === "string" && input.platform in LIVE_CAPABILITIES ? input.platform : "tiktok";
    offline.setGame(gameId, platform).catch(() => {});
    return { ok: true, data: { ok: true } };
  });
  ipcMain.handle(IpcChannels.STREAM_OVERLAYS_GET_LIVE, async () => ({
    ok: true,
    data: getLiveManager().streamOverlaysSnapshot(),
  }));
  return Object.assign(loader, { offline });
}
