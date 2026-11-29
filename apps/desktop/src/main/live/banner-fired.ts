import { post } from "../api-client";

const BANNER_FIRED_BATCH_MS = 150;
const BANNER_FIRED_REPEAT_MS = 700;
const MAX_IDS = 20;
const defaultTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle),
  now: () => Date.now(),
};
function createBannerFiredReporter(
  send = (mappingIds) => post("/api/banner-overlays/fired", { mappingIds }),
  timers = defaultTimers,
) {
  const pending = new Set();
  const lastSent = new Map();
  let timer = null;
  let disabled = false;
  const flush = () => {
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
    if (disabled || pending.size === 0) return;
    const ids = [...pending].slice(0, MAX_IDS);
    pending.clear();
    send(ids)
      .then((result) => {
        if (!result.ok && (result.code === "NOT_FOUND" || /\b404\b/.test(result.message ?? ""))) disabled = true;
      })
      .catch(() => {});
  };
  return {
    note(mappingId) {
      if (disabled || !mappingId || mappingId.includes(":")) return;
      const now = timers.now();
      const previous = lastSent.get(mappingId);
      if (previous !== undefined && now - previous < BANNER_FIRED_REPEAT_MS) return;
      lastSent.set(mappingId, now);
      if (lastSent.size > 500) {
        for (const [id, at] of lastSent) if (now - at >= BANNER_FIRED_REPEAT_MS) lastSent.delete(id);
      }
      pending.add(mappingId);
      if (pending.size >= MAX_IDS) {
        flush();
        return;
      }
      if (timer === null) timer = timers.setTimeout(flush, BANNER_FIRED_BATCH_MS);
    },
    flush,
    dispose() {
      if (timer !== null) timers.clearTimeout(timer);
      timer = null;
      pending.clear();
    },
  };
}
let shared = null;

export function noteBannerCardFired(mappingId) {
  shared ??= createBannerFiredReporter();
  shared.note(mappingId);
}
