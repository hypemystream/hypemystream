import { randomUUID } from "node:crypto";

const GIFT_REPORT_IDLE_FLUSH_MS = 10000;
const GIFT_REPORT_TERMINAL_GRACE_MS = 5000;

export class GiftReportAggregator {
  constructor(emit2, options = {}) {
    this.emit = emit2;
    this.idleFlushMs = options.idleFlushMs ?? GIFT_REPORT_IDLE_FLUSH_MS;
    this.terminalGraceMs = options.terminalGraceMs ?? GIFT_REPORT_TERMINAL_GRACE_MS;
    this.now = options.now ?? Date.now;
    this.newId = options.newId ?? randomUUID;
  }
  open = new Map();
  activityByStreak = new Map();
  idleFlushMs;
  terminalGraceMs;
  now;
  newId;
  /** Number of combos still open (not yet reported). */
  get openCount() {
    return this.open.size;
  }
  /** Whether a combo with this activity key is currently being aggregated (not yet reported). */
  isOpen(activityKey) {
    return activityKey !== undefined && this.open.has(activityKey);
  }
  observe(frame) {
    const at = this.now();
    const key = frame.activityKey;
    const existing = key ? this.open.get(key) : undefined;
    if (existing) {
      existing.record.units += Math.max(0, frame.newUnits);
      existing.lastFrameAt = at;
      if (frame.atomic) this.flush(key, at);
      else this.armFlushTimer(key, existing, frame.endsStreak);
      return;
    }
    if (frame.newUnits <= 0) return;
    const previous = this.activityByStreak.get(frame.streakKey);
    if (previous && previous !== key) this.flushOpen(previous);
    const record = {
      sessionId: frame.sessionId,
      clientEventId: this.newId(),
      platform: frame.platform,
      platformGiftId: frame.platformGiftId,
      giftId: frame.giftId,
      giftName: frame.giftName,
      units: frame.newUnits,
      value: frame.value,
      sender: frame.sender,
      occurredAt: new Date(at).toISOString(),
      endedAt: null,
    };
    if (!key || frame.atomic) {
      record.endedAt = record.occurredAt;
      this.safeEmit(record);
      return;
    }
    const combo = { record, streakKey: frame.streakKey, lastFrameAt: at, timer: null };
    this.open.set(key, combo);
    this.activityByStreak.set(frame.streakKey, key);
    this.armFlushTimer(key, combo, frame.endsStreak);
  }
  /** Report every open combo now (disconnect, session stop, app quit). */
  flushAll() {
    for (const key of [...this.open.keys()]) this.flushOpen(key);
  }
  /** (Re)arm the combo flush: the short terminal grace after a terminal frame, else the idle timeout. */
  armFlushTimer(key, combo, afterTerminal) {
    if (combo.timer) clearTimeout(combo.timer);
    combo.timer = setTimeout(
      () => {
        combo.timer = null;
        this.flushOpen(key);
      },
      afterTerminal ? this.terminalGraceMs : this.idleFlushMs,
    );
    combo.timer.unref?.();
  }
  /** Flush with the last frame's time as the end (grace / idle / supersede / disconnect). */
  flushOpen(key) {
    const combo = this.open.get(key);
    if (combo) this.flush(key, combo.lastFrameAt);
  }
  flush(key, endedAtMs) {
    const combo = this.open.get(key);
    if (!combo) return;
    if (combo.timer) clearTimeout(combo.timer);
    this.open.delete(key);
    if (this.activityByStreak.get(combo.streakKey) === key) this.activityByStreak.delete(combo.streakKey);
    combo.record.endedAt = new Date(endedAtMs).toISOString();
    this.safeEmit(combo.record);
  }
  safeEmit(record) {
    try {
      this.emit(record);
    } catch {}
  }
}
