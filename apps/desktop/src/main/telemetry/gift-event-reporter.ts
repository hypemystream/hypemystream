import { post } from "../api-client";
import { log } from "../log-collector";

const GIFT_REPORT_BATCH_SIZE = 50;
const GIFT_REPORT_FLUSH_DELAY_MS = 2000;
const GIFT_REPORT_MAX_QUEUE = 2000;
const GIFT_REPORT_RETRY_BASE_MS = 2000;
const GIFT_REPORT_RETRY_MAX_MS = 60000;
const GIFT_REPORT_MAX_ATTEMPTS = 10;
const GIFT_REPORT_REQUEST_TIMEOUT_MS = 10000;
const MAX_LOGGED_REJECTIONS = 5;
const PERMANENT_FAILURE_CODES = new Set(["VALIDATION_ERROR", "UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND"]);
function giftReportRetryDelayMs(failures) {
  return Math.min(GIFT_REPORT_RETRY_MAX_MS, GIFT_REPORT_RETRY_BASE_MS * 2 ** Math.max(0, failures - 1));
}
function rejectionsOf(data) {
  const rejected = data !== null && typeof data === "object" ? data.rejected : undefined;
  return Array.isArray(rejected) ? rejected : [];
}
class GiftEventReporter {
  constructor(postFn = post) {
    this.postFn = postFn;
  }
  queue = [];
  timer = null;
  timerDueAt = 0;
  inFlight = null;
  /** Per session: consecutive transient failures, and when its next attempt may go out. */
  backoff = new Map();
  get pending() {
    return this.queue.length;
  }
  enqueue(record) {
    this.queue.push(record);
    this.trimQueue();
    if (this.inFlight) return;
    const now = Date.now();
    if (this.isReady(record.sessionId, now) && this.countForSession(record.sessionId) >= GIFT_REPORT_BATCH_SIZE) {
      this.cancelTimer();
      void this.drain(false);
      return;
    }
    const retryAt = this.backoff.get(record.sessionId)?.retryAt ?? 0;
    this.scheduleAt(Math.max(now + GIFT_REPORT_FLUSH_DELAY_MS, retryAt));
  }
  /** Send everything queued now, ignoring backoff (one attempt per batch). Used on app quit. */
  async flush() {
    this.cancelTimer();
    if (this.inFlight) await this.inFlight;
    await this.drain(true);
  }
  drain(force) {
    if (!this.inFlight) {
      this.inFlight = this.run(force).finally(() => {
        this.inFlight = null;
        this.scheduleBackedOff();
      });
    }
    return this.inFlight;
  }
  async run(force) {
    const failedThisPass = new Set();
    for (;;) {
      const now = Date.now();
      const head = this.queue.find(
        (r) => !failedThisPass.has(r.sessionId) && (force || this.isReady(r.sessionId, now)),
      );
      if (!head) return;
      const sessionId2 = head.sessionId;
      const batch = this.takeBatch(sessionId2);
      let result;
      try {
        result = await this.postFn(
          `/api/sessions/${encodeURIComponent(sessionId2)}/gift-events`,
          { events: batch.map(toWire) },
          { timeoutMs: GIFT_REPORT_REQUEST_TIMEOUT_MS },
        );
      } catch (err) {
        result = { ok: false, code: "NETWORK_ERROR", message: err instanceof Error ? err.message : String(err) };
      }
      if (result.ok) {
        this.backoff.delete(sessionId2);
        const rejected = rejectionsOf(result.data);
        if (rejected.length > 0) {
          log("warn", "GiftEvents: server rejected malformed records (not retried)", {
            sessionId: sessionId2,
            rejected: rejected.length,
            sent: batch.length,
            samples: rejected.slice(0, MAX_LOGGED_REJECTIONS),
          });
        }
        continue;
      }
      if (PERMANENT_FAILURE_CODES.has(result.code)) {
        this.backoff.delete(sessionId2);
        log("warn", "GiftEvents: dropped batch (rejected)", {
          sessionId: sessionId2,
          count: batch.length,
          code: result.code,
        });
        continue;
      }
      const failures = (this.backoff.get(sessionId2)?.failures ?? 0) + 1;
      if (failures >= GIFT_REPORT_MAX_ATTEMPTS) {
        this.backoff.delete(sessionId2);
        log("warn", "GiftEvents: dropped batch after retries", {
          sessionId: sessionId2,
          count: batch.length,
          attempts: failures,
          code: result.code,
        });
        continue;
      }
      const delayMs = giftReportRetryDelayMs(failures);
      this.backoff.set(sessionId2, { failures, retryAt: Date.now() + delayMs });
      failedThisPass.add(sessionId2);
      this.queue.unshift(...batch);
      this.trimQueue();
      log("warn", "GiftEvents: send failed, will retry", {
        sessionId: sessionId2,
        count: batch.length,
        attempt: failures,
        delayMs,
        code: result.code,
      });
    }
  }
  isReady(sessionId, now) {
    const state = this.backoff.get(sessionId);
    return !state || state.retryAt <= now;
  }
  /** After a pass, wake up when the earliest backed-off session with queued records may retry. */
  scheduleBackedOff() {
    let earliest = Number.POSITIVE_INFINITY;
    for (const record of this.queue) {
      earliest = Math.min(earliest, this.backoff.get(record.sessionId)?.retryAt ?? Date.now());
    }
    if (Number.isFinite(earliest)) this.scheduleAt(earliest);
  }
  /** Up to GIFT_REPORT_BATCH_SIZE records of one session, in queue order. */
  takeBatch(sessionId2) {
    const batch = [];
    const rest = [];
    for (const record of this.queue) {
      if (record.sessionId === sessionId2 && batch.length < GIFT_REPORT_BATCH_SIZE) batch.push(record);
      else rest.push(record);
    }
    this.queue = rest;
    return batch;
  }
  countForSession(sessionId2) {
    let n = 0;
    for (const record of this.queue) if (record.sessionId === sessionId2) n++;
    return n;
  }
  trimQueue() {
    const excess = this.queue.length - GIFT_REPORT_MAX_QUEUE;
    if (excess <= 0) return;
    this.queue.splice(0, excess);
    log("warn", "GiftEvents: queue full, dropped oldest records", { dropped: excess, max: GIFT_REPORT_MAX_QUEUE });
  }
  /** Arm the wake-up timer for `dueAt`, unless one already fires no later. */
  scheduleAt(dueAt) {
    if (this.timer && this.timerDueAt <= dueAt) return;
    this.cancelTimer();
    this.timerDueAt = dueAt;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        void this.drain(false);
      },
      Math.max(0, dueAt - Date.now()),
    );
    this.timer.unref?.();
  }
  cancelTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
function toWire(record) {
  const { sessionId: _sessionId, ...wire } = record;
  return wire;
}
const reporter = new GiftEventReporter();

export function reportGiftEvent(record) {
  try {
    reporter.enqueue(record);
  } catch {}
}

export function flushGiftEvents() {
  return reporter.flush().catch(() => {});
}
