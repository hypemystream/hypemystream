import { post } from "../api-client";
import { log } from "../log-collector";

const FLUSH_INTERVAL_MS = 30000;
const FLUSH_AT_COUNT = 20;
const MAX_QUEUE_LENGTH = 500;
const MAX_BATCH_SIZE = 100;
class BatchReporter {
  constructor(endpoint, label) {
    this.endpoint = endpoint;
    this.label = label;
  }
  queue = [];
  timer = null;
  flushing = false;
  enqueue(event) {
    this.queue.push(event);
    if (this.queue.length > MAX_QUEUE_LENGTH) {
      this.queue.splice(0, this.queue.length - MAX_QUEUE_LENGTH);
    }
    this.ensureTimer();
    if (this.queue.length >= FLUSH_AT_COUNT) void this.flush();
  }
  ensureTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    this.timer.unref?.();
  }
  async flush() {
    if (this.flushing || this.queue.length === 0) return;
    this.flushing = true;
    let batch = [];
    try {
      while (this.queue.length > 0) {
        batch = this.queue.splice(0, MAX_BATCH_SIZE);
        const result = await post(this.endpoint, batch);
        if (result.ok) {
          batch = [];
          continue;
        }
        if (result.code === "UNAUTHORIZED" || result.code === "FORBIDDEN" || result.code === "VALIDATION_ERROR") {
          log("warn", `${this.label}: dropped batch`, { count: batch.length, code: result.code });
        } else {
          this.queue.unshift(...batch);
          log("warn", `${this.label}: flush failed, will retry`, { count: batch.length, code: result.code });
        }
        return;
      }
    } catch (err) {
      this.queue.unshift(...batch);
      log("warn", `${this.label}: unexpected flush error, batch requeued`, {
        count: batch.length,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      this.flushing = false;
    }
  }
}
const commandReporter = new BatchReporter("/api/command-executions", "CommandTelemetry");
const domainEventReporter = new BatchReporter("/api/command-executions", "DomainEventTelemetry");
const ttsReporter = new BatchReporter("/api/tts-usage", "TtsTelemetry");
const liveConnectionReporter = new BatchReporter("/api/live-connection-events", "LiveConnectionTelemetry");
const desktopEventReporter = new BatchReporter("/api/desktop/events", "DesktopEventTelemetry");

export async function flushTelemetry() {
  await Promise.all([
    commandReporter.flush(),
    domainEventReporter.flush(),
    ttsReporter.flush(),
    liveConnectionReporter.flush(),
    desktopEventReporter.flush(),
  ]);
}

export function reportCommandExecution(event) {
  try {
    commandReporter.enqueue(event);
  } catch {}
}

export function reportDomainEvent(event) {
  try {
    domainEventReporter.enqueue(event);
  } catch {}
}

export function reportTtsGeneration(event) {
  try {
    ttsReporter.enqueue(event);
  } catch {}
}

export function reportLiveConnectionEvent(event) {
  try {
    liveConnectionReporter.enqueue(event);
  } catch {}
}

export function reportDesktopEvent(event) {
  try {
    desktopEventReporter.enqueue(event);
  } catch {}
}

export function reportModDownload(gameId, modVersion, distributor) {
  const body =
    modVersion || distributor ? { modVersion: modVersion ?? null, distributor: distributor ?? null } : undefined;
  post(`/api/games/${encodeURIComponent(gameId)}/mod-download`, body).catch(() => {});
}

export function toTelemetryTriggerType(trigger) {
  switch (trigger) {
    case "follower":
      return "follow";
    case "chat_command":
      return "chat";
    case "gift":
    case "like":
    case "share":
    case "subscribe":
      return trigger;
    default:
      return "manual";
  }
}
