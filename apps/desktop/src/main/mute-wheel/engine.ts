import { MUTE_WHEEL_HEARTBEAT_MS } from "../../shared/mute-wheel-ipc";
import {
  muteWheelStageSegments,
  pickMuteWheelSegment,
  formatMuteSeconds,
  applyMuteWheelResult,
} from "@hms/api-contract";

const ACTIONS = ["mute", "demute", "unmute"];
function firstPerAction(triggers) {
  return ACTIONS.flatMap((action) => {
    const found = triggers.find((t) => t.action === action);
    return found ? [found] : [];
  });
}
class MuteWheelEngine {
  deps = null;
  dto = null;
  platform = "tiktok";
  live = false;
  unavailable = false;
  refused = null;
  // Trigger indexes for the session platform (enabled triggers only).
  giftById = new Map();
  anyGift = [];
  byType = new Map();
  chat = new Map();
  cooldowns = new Map();
  giftAcc = new Map();
  likeAcc = new Map();
  queue = [];
  current = null;
  mute = null;
  seq = 0;
  /** The page currently shows something (so a stop must post an empty frame). */
  shown = false;
  /** What the page shows is an off-live test (`testFrame`), not the live engine's own frames. */
  testing = false;
  stepTimer = null;
  muteTimer = null;
  heartbeatTimer = null;
  idCounter = 0;
  droppedLogged = false;
  configure(deps) {
    this.deps = deps;
  }
  // ─── Config / session ──────────────────────────────────────────────────────
  /** The latest config (null = none). Rebuilds the trigger indexes and stops the engine when it may not run. */
  applyDto(dto) {
    this.dto = dto;
    this.refused = null;
    this.unavailable = false;
    this.rebuildIndexes();
    const keepTest = this.testing && !this.live && dto !== null && dto.enabled && !dto.locked;
    if (!this.active() && !keepTest) this.stopAll();
    this.pushState();
  }
  /** The config loader failed while live (true) or recovered (false). */
  setUnavailable(unavailable) {
    this.unavailable = unavailable;
    this.pushState();
  }
  /** A fresh stream (never a reconnect): everything starts over. */
  startSession(platform) {
    this.stopAll();
    this.live = true;
    this.platform = platform;
    this.seq = 0;
    this.cooldowns.clear();
    this.giftAcc.clear();
    this.likeAcc.clear();
    this.droppedLogged = false;
    this.rebuildIndexes();
    this.pushState();
    this.deps?.onSessionStart?.();
  }
  /** The stream ended: stop and clear the countdown (the OBS page empties). */
  endSession() {
    if (!this.live && (!this.shown || this.testing)) return;
    this.stopAll();
    this.live = false;
    this.unavailable = false;
    this.pushState();
  }
  isLive() {
    return this.live;
  }
  /** Live with a config that may run: a streamer's `spin` control is honoured only then. */
  isRunning() {
    return this.active();
  }
  /**
   * An off-live test frame from the page's simulator: relayed to the OBS page as is (the engine's own queue and
   * countdown stay untouched), so the overlay shows exactly what the page's preview shows. `null`, or a frame with
   * nothing on screen, empties the page. Refused while live: a test never mixes with real spins.
   */
  testFrame(frame) {
    if (this.live) return "live";
    if (!this.deps || !this.dto) return "unavailable";
    if (this.dto.locked || this.refused === "locked") return "locked";
    if (!this.dto.enabled || this.refused === "disabled") return "disabled";
    const visible = frame !== null && (frame.spin !== null || frame.result !== null || frame.mute !== null);
    if (!frame || !visible) {
      if (this.shown) this.post(null);
      this.shown = false;
      this.testing = false;
      return "sent";
    }
    this.seq += 1;
    this.shown = true;
    this.testing = true;
    this.post({ ...frame, seq: this.seq });
    return "sent";
  }
  state() {
    const now = this.deps?.now() ?? Date.now();
    const remaining = this.remainingMs();
    return {
      live: this.live,
      status: this.status(),
      muteRemainingMs: remaining,
      muteTotalMs: remaining > 0 ? (this.mute?.totalMs ?? 0) : 0,
      spinning: this.current?.kind === "spin" ? this.current.spin.action : null,
      queued: this.queue.length,
      at: now,
    };
  }
  control(input) {
    if (input.op === "spin") {
      if (this.active()) this.enqueue(input.action, null);
    } else if (input.op === "clear-queue") {
      this.queue = [];
      this.publish();
    } else if (input.op === "unmute" && this.remainingMs() > 0) {
      this.setMute(0, 0);
      this.publish();
    }
    this.pushState();
    return this.state();
  }
  // ─── Live hooks (LiveManager) ──────────────────────────────────────────────
  onGift(input) {
    if (!this.active() || input.newUnits <= 0) return;
    const specific = this.giftById.get(input.canonicalGiftId) ?? [];
    let triggers;
    if (specific.length > 0) {
      triggers = firstPerAction(specific);
    } else {
      const compared = input.value.unit === input.nativeUnit;
      triggers = firstPerAction(
        this.anyGift.filter((t) => t.minUnitValue <= 0 || !compared || input.value.amount >= t.minUnitValue),
      );
    }
    for (const trigger of triggers) {
      const per = Math.max(1, Math.floor(trigger.unitsPerSpin) || 1);
      const key = `${input.viewerKey}:${trigger.id}`;
      const acc = (this.giftAcc.get(key) ?? 0) + input.newUnits;
      this.giftAcc.set(key, acc % per);
      this.fire(trigger, Math.floor(acc / per), input.viewerName);
    }
  }
  onEngagement(type, viewerName) {
    if (!this.active()) return;
    for (const trigger of firstPerAction(this.byType.get(type) ?? [])) this.fire(trigger, 1, viewerName);
  }
  onLikes(viewerKey, count, viewerName) {
    if (!this.active() || count <= 0) return;
    for (const trigger of firstPerAction(this.byType.get("like") ?? [])) {
      const required = Math.max(1, Math.floor(trigger.likesRequired) || 1);
      const key = `${viewerKey}:${trigger.id}`;
      const acc = (this.likeAcc.get(key) ?? 0) + count;
      this.likeAcc.set(key, acc % required);
      this.fire(trigger, Math.floor(acc / required), viewerName);
    }
  }
  onChat(text2, isSubscriber, viewerName) {
    if (!this.active()) return;
    const key = text2.trim().toLowerCase();
    if (!key) return;
    const matching = (this.chat.get(key) ?? []).filter((t) => !t.subscribersOnly || isSubscriber);
    for (const trigger of firstPerAction(matching)) this.fire(trigger, 1, viewerName);
  }
  // ─── Internals ─────────────────────────────────────────────────────────────
  config() {
    return this.dto?.config ?? null;
  }
  active() {
    return this.live && this.dto !== null && this.dto.enabled && !this.dto.locked && this.refused === null;
  }
  status() {
    if (this.live && this.unavailable) return "unavailable";
    if (this.dto?.locked || this.refused === "locked") return "locked";
    if ((this.dto && !this.dto.enabled) || this.refused === "disabled") return "disabled";
    if (!this.live || !this.dto) return "off";
    return this.current?.kind === "spin" ? "spinning" : "idle";
  }
  rebuildIndexes() {
    this.giftById = new Map();
    this.anyGift = [];
    this.byType = new Map();
    this.chat = new Map();
    const config = this.config();
    if (!config) return;
    for (const trigger of config.triggers) {
      if (!trigger.enabled || trigger.platform !== this.platform) continue;
      if (trigger.trigger === "gift") {
        if (trigger.giftId) {
          const list = this.giftById.get(trigger.giftId) ?? [];
          list.push(trigger);
          this.giftById.set(trigger.giftId, list);
        } else {
          this.anyGift.push(trigger);
        }
      } else if (trigger.trigger === "chat_command") {
        const key = (trigger.chatCommand ?? "").trim().toLowerCase();
        if (!key) continue;
        const list = this.chat.get(key) ?? [];
        list.push(trigger);
        this.chat.set(key, list);
      } else {
        const list = this.byType.get(trigger.trigger) ?? [];
        list.push(trigger);
        this.byType.set(trigger.trigger, list);
      }
    }
  }
  /** `count` spins from one trigger, behind its cooldown (a cooldown admits one spin per window). */
  fire(trigger, count, viewerName) {
    if (count <= 0 || !this.deps) return;
    let spins = count;
    if (trigger.cooldownMs > 0) {
      const now = this.deps.now();
      const last = this.cooldowns.get(trigger.id);
      if (last !== undefined && now - last < trigger.cooldownMs) return;
      this.cooldowns.set(trigger.id, now);
      spins = 1;
    }
    for (let i = 0; i < spins; i++) this.enqueue(trigger.action, viewerName);
  }
  enqueue(action, viewerName) {
    const config = this.config();
    if (!config || !this.deps) return;
    if (this.queue.length >= config.play.queueMax) {
      if (!this.droppedLogged) {
        this.droppedLogged = true;
        this.deps.log("info", "Mute Wheel: queue full, extra spins dropped", { queueMax: config.play.queueMax });
      }
      return;
    }
    this.queue.push({ action, viewer: config.style.showViewer ? viewerName : null });
    if (this.current) {
      this.publish();
      this.pushState();
    } else {
      this.pump();
    }
  }
  /** Start the next queued item (if nothing is running). */
  pump() {
    const deps = this.deps;
    const config = this.config();
    if (!deps || !config || this.current) return;
    while (this.queue.length > 0) {
      const next = this.queue.shift();
      if (next.action !== "mute" && this.remainingMs() <= 0) continue;
      if (next.action === "unmute") {
        this.land("unmute", 0, config.style.text.unmutedLabel, this.nextId());
        return;
      }
      const isMute = next.action === "mute";
      const segments = muteWheelStageSegments(
        isMute ? config.muteSegments : config.demuteSegments,
        isMute ? config.style.colors.segments : config.style.colors.demuteSegments,
      );
      const winner = pickMuteWheelSegment(segments, deps.random);
      if (winner === null) continue;
      const id = this.nextId();
      const spin = {
        id,
        action: next.action === "demute" ? "demute" : "mute",
        segments,
        winner,
        seed: Math.floor(deps.random() * 2 ** 31),
        durationMs: config.play.spinMs,
        viewer: next.viewer,
      };
      this.current = { kind: "spin", spin, startedAt: deps.now() };
      this.publish();
      this.pushState();
      this.stepTimer = deps.setTimer(() => {
        this.stepTimer = null;
        const seg = segments[winner];
        const label = seg.label || (seg.seconds > 0 ? formatMuteSeconds(seg.seconds) : config.style.text.nothingLabel);
        this.land(spin.action, seg.seconds, label, id);
      }, config.play.spinMs);
      return;
    }
    this.publish();
    this.pushState();
  }
  /** Apply a result, show it for the gap, then move on. */
  land(action, seconds, label, id) {
    const deps = this.deps;
    const config = this.config();
    if (!deps || !config) return;
    const next = applyMuteWheelResult(
      { remainingMs: this.remainingMs(), totalMs: this.mute?.totalMs ?? 0 },
      action,
      seconds,
      config.play,
    );
    this.setMute(next.remainingMs, next.totalMs);
    this.current = { kind: "result", result: { id, action, seconds, label }, at: deps.now() };
    this.publish();
    this.pushState();
    this.stepTimer = deps.setTimer(
      () => {
        this.stepTimer = null;
        this.current = null;
        this.pump();
      },
      Math.max(0, config.play.gapMs),
    );
  }
  /** The countdown changes (and ends on its own timer). */
  setMute(remainingMs, totalMs) {
    const deps = this.deps;
    if (!deps) return;
    if (this.muteTimer !== null) deps.clearTimer(this.muteTimer);
    this.muteTimer = null;
    if (remainingMs > 0) {
      this.mute = { endsAt: deps.now() + remainingMs, totalMs: Math.max(totalMs, remainingMs) };
      this.muteTimer = deps.setTimer(() => {
        this.muteTimer = null;
        this.mute = null;
        this.publish();
        this.pushState();
      }, remainingMs);
    } else {
      this.mute = null;
    }
  }
  remainingMs() {
    if (!this.mute || !this.deps) return 0;
    return Math.max(0, this.mute.endsAt - this.deps.now());
  }
  nextId() {
    this.idCounter += 1;
    return `mw-${(this.deps?.now() ?? 0).toString(36)}-${this.idCounter}`;
  }
  /** Build and post the frame for this instant (and keep the heartbeat going while anything is on screen). */
  publish() {
    const deps = this.deps;
    const config = this.config();
    if (!deps || !config || !this.active()) return;
    const now = deps.now();
    const remaining = this.remainingMs();
    this.seq += 1;
    const frame = {
      v: 1,
      seq: this.seq,
      spin: this.current?.kind === "spin" ? { ...this.current.spin, elapsedMs: now - this.current.startedAt } : null,
      result: this.current?.kind === "result" ? { ...this.current.result, ageMs: now - this.current.at } : null,
      mute: remaining > 0 ? { remainingMs: remaining, totalMs: this.mute?.totalMs ?? remaining } : null,
      queued: this.queue.length,
      sound: { ...config.play.sound },
    };
    const visible = frame.spin !== null || frame.result !== null || frame.mute !== null;
    if (!visible && !this.shown) return;
    this.shown = visible;
    this.post(frame);
    deps.pushFrame?.(frame);
    this.scheduleHeartbeat(visible);
  }
  post(frame) {
    const deps = this.deps;
    if (!deps) return;
    deps
      .postFrame(frame)
      .then((response) => {
        if (!response) return;
        if (!response.accepted) this.refuse(response.reason);
      })
      .catch((err) => {
        deps.log("warn", "Mute Wheel: frame post failed", {
          message: err instanceof Error ? err.message : String(err),
        });
      });
  }
  scheduleHeartbeat(visible) {
    const deps = this.deps;
    if (!deps) return;
    if (this.heartbeatTimer !== null) deps.clearTimer(this.heartbeatTimer);
    this.heartbeatTimer = null;
    if (!visible) return;
    this.heartbeatTimer = deps.setTimer(() => {
      this.heartbeatTimer = null;
      this.publish();
    }, MUTE_WHEEL_HEARTBEAT_MS);
  }
  /** An authoritative refusal from the API: stop until the next config. */
  refuse(reason) {
    if (this.refused) return;
    this.deps?.log("info", "Mute Wheel: the API refused live frames, the wheel stops", { reason });
    this.refused = reason === "LOCKED" ? "locked" : "disabled";
    this.stopAll(false);
    this.pushState();
  }
  /** Stop timers, drop the queue and the countdown, and empty the page if needed. */
  stopAll(postEmpty = true) {
    const deps = this.deps;
    if (deps) {
      for (const timer of [this.stepTimer, this.muteTimer, this.heartbeatTimer]) {
        if (timer !== null) deps.clearTimer(timer);
      }
    }
    this.stepTimer = null;
    this.muteTimer = null;
    this.heartbeatTimer = null;
    this.queue = [];
    this.current = null;
    this.mute = null;
    if (this.shown && postEmpty) this.post(null);
    if (this.shown && !this.testing) deps?.pushFrame?.(null);
    this.shown = false;
    this.testing = false;
  }
  pushState() {
    this.deps?.pushState(this.state());
  }
}
let singleton = null;

export function getMuteWheelEngine() {
  singleton ??= new MuteWheelEngine();
  return singleton;
}
