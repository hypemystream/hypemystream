import { createTypeEngines, NOTHING } from "./kinds-engine";

const STREAM_OVERLAY_PUSH_MIN_MS = 1000;
const STREAM_OVERLAY_RESYNC_SAMPLES = 15;

export class StreamOverlayEngine {
  config = null;
  gameId = null;
  countsLikes = false;
  roomTotal = null;
  live = false;
  dayStore;
  now;
  engines = createTypeEngines();
  entries = new Map();
  snapshotKey = "";
  streamId = "";
  streamSeq = 0;
  samples = 0;
  constructor(opts = {}) {
    this.dayStore = opts.dayStore ?? null;
    this.now = opts.now ?? Date.now;
  }
  setDayStore(store) {
    this.dayStore = store;
  }
  context() {
    return {
      gameId: this.gameId,
      countsLikes: this.countsLikes,
      roomTotal: this.roomTotal,
      dayStore: this.dayStore,
      now: this.now,
      streamId: this.streamId,
    };
  }
  /** Enabled overlays of one type (disabled ones show nothing and never fire). */
  overlaysOf(type) {
    return (this.config?.overlays ?? []).filter((overlay) => overlay.enabled && overlay.type === type);
  }
  run(pick, mode = "full") {
    if (!this.live) return { progress: [], fires: [], snapshotChanged: this.touchSnapshot() };
    const ctx = this.context();
    const now = this.now();
    const progress = [];
    const fires = [];
    const pushed = new Set();
    const enabledIds = new Set((this.config?.overlays ?? []).filter((o) => o.enabled).map((o) => o.id));
    for (const id of [...this.entries.keys()]) if (!enabledIds.has(id)) this.entries.delete(id);
    for (const type of Object.keys(this.engines)) {
      const engine = this.engines[type];
      const result = pick(engine, this.overlaysOf(type), ctx);
      fires.push(...result.fires);
      for (const update of result.updates) {
        const stateKey = JSON.stringify(update.state);
        const before = this.entries.get(update.overlayId);
        const completions = (before?.completions ?? 0) + (update.justCompleted ? 1 : 0);
        const changed = before?.sentKey !== stateKey;
        const urgent = update.justCompleted || type === "follower_alert" || mode === "full";
        const due = !before || now - before.sentAt >= STREAM_OVERLAY_PUSH_MIN_MS;
        const send = update.justCompleted || (changed && (urgent || due));
        this.entries.set(update.overlayId, {
          type,
          state: update.state,
          source: update.source,
          completions,
          stateKey,
          sentKey: send ? stateKey : (before?.sentKey ?? ""),
          sentAt: send ? now : (before?.sentAt ?? 0),
        });
        if (send) {
          pushed.add(update.overlayId);
          progress.push({ overlayId: update.overlayId, state: update.state, justCompleted: update.justCompleted });
        }
      }
    }
    for (const [overlayId, entry] of this.entries) {
      if (pushed.has(overlayId) || entry.stateKey === entry.sentKey) continue;
      if (mode === "event" && now - entry.sentAt < STREAM_OVERLAY_PUSH_MIN_MS) continue;
      entry.sentKey = entry.stateKey;
      entry.sentAt = now;
      progress.push({ overlayId, state: entry.state, justCompleted: false });
    }
    return { progress, fires, snapshotChanged: this.touchSnapshot() };
  }
  reconcileAll() {
    return this.run((engine, overlays, ctx) => engine.reconcile(overlays, ctx));
  }
  /** A fresh Go LIVE: per-stream state starts over. */
  startStream(opts) {
    this.live = true;
    this.gameId = opts.gameId;
    this.countsLikes = opts.countsLikes;
    this.roomTotal = null;
    this.entries.clear();
    this.samples = 0;
    this.streamSeq += 1;
    this.streamId = `${this.now().toString(36)}-${this.streamSeq}`;
    const ctx = this.context();
    for (const engine of Object.values(this.engines)) engine.startStream(ctx);
    return this.reconcileAll();
  }
  /** A (re)connect inside the same stream: the platform may differ now, and the room total arrives again. */
  resync(opts) {
    if (!this.live) return { progress: [], fires: [], snapshotChanged: false };
    this.countsLikes = opts.countsLikes;
    this.roomTotal = null;
    const ctx = this.context();
    for (const engine of Object.values(this.engines)) engine.resync?.(ctx);
    return this.reconcileAll();
  }
  /**
   * End LIVE / teardown: nothing runs until the next startStream. A last sample first, while still live: it saves the
   * day's tops (the store is otherwise written on the 4 s sample, so the last seconds were lost) and sends any state a
   * throttle was holding back. No events fire from it.
   */
  endStream() {
    const last = this.live ? this.run((engine, overlays, ctx) => engine.sample(overlays, ctx)) : null;
    this.live = false;
    this.roomTotal = null;
    this.entries.clear();
    this.streamId = "";
    return { progress: last?.progress ?? [], fires: [], snapshotChanged: this.touchSnapshot() };
  }
  /**
   * These overlays' last pushes didn't reach the API (a failed POST): they go again on the next full pass (the 4 s
   * sample at the latest), instead of the page staying wrong until its state changes again.
   */
  markUnsent(overlayIds) {
    for (const id of overlayIds) {
      const entry = this.entries.get(id);
      if (entry) entry.sentKey = "";
    }
  }
  setConfig(config) {
    this.config = config;
    return this.reconcileAll();
  }
  setGame(gameId) {
    if (gameId === this.gameId) return { progress: [], fires: [], snapshotChanged: false };
    this.gameId = gameId;
    return this.reconcileAll();
  }
  /** A room like total from the platform (only platforms that count likes call this). */
  roomLikes(total) {
    if (!this.live || !this.countsLikes || !Number.isFinite(total) || total <= 0) {
      return { progress: [], fires: [], snapshotChanged: false };
    }
    const first = this.roomTotal === null;
    this.roomTotal = Math.max(this.roomTotal ?? 0, Math.floor(total));
    if (!first) return { progress: [], fires: [], snapshotChanged: false };
    return this.run((engine, overlays, ctx) => engine.onRoomLikes?.(overlays, ctx) ?? NOTHING);
  }
  onGift(event) {
    return this.run((engine, overlays, ctx) => engine.onGift?.(event, overlays, ctx) ?? NOTHING, "event");
  }
  onFollow(event) {
    return this.run((engine, overlays, ctx) => engine.onFollow?.(event, overlays, ctx) ?? NOTHING, "event");
  }
  onShare(event) {
    return this.run((engine, overlays, ctx) => engine.onShare?.(event, overlays, ctx) ?? NOTHING, "event");
  }
  onLikeBatch(event) {
    return this.run((engine, overlays, ctx) => engine.onLikeBatch?.(event, overlays, ctx) ?? NOTHING, "event");
  }
  /** The periodic sample (LiveManager's 4 s likes-goal tick). Once a minute it re-sends every state too. */
  sample() {
    if (this.live && ++this.samples % STREAM_OVERLAY_RESYNC_SAMPLES === 0) {
      for (const entry of this.entries.values()) if (entry.type !== "follower_alert") entry.sentKey = "";
    }
    return this.run((engine, overlays, ctx) => engine.sample(overlays, ctx));
  }
  /** Every enabled overlay's current progress (e.g. after the OBS pages may have missed pushes). */
  currentProgress() {
    return [...this.entries.entries()].map(([overlayId, entry]) => ({
      overlayId,
      state: entry.state,
      justCompleted: false,
    }));
  }
  snapshot() {
    const overlays = {};
    if (this.live) {
      for (const [id, { sentKey: _sentKey, sentAt: _sentAt, stateKey: _stateKey, ...entry }] of this.entries) {
        overlays[id] = entry;
      }
    }
    return {
      live: this.live,
      countsLikes: this.live && this.countsLikes,
      roomTotal: this.live ? this.roomTotal : null,
      gameId: this.live ? this.gameId : null,
      overlays,
    };
  }
  touchSnapshot() {
    const key = JSON.stringify(this.snapshot());
    if (key === this.snapshotKey) return false;
    this.snapshotKey = key;
    return true;
  }
}
