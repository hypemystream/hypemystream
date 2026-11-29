import * as fs from "node:fs";
import path from "node:path";

function localDay(at) {
  const y = at.getFullYear();
  const m = String(at.getMonth() + 1).padStart(2, "0");
  const d = String(at.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function createDayStateStore(opts) {
  const fs2 = opts.fs ?? fs;
  const now = opts.now ?? Date.now;
  const today = () => localDay(new Date(now()));
  let data = { day: today(), overlays: {} };
  try {
    const parsed = JSON.parse(String(fs2.readFileSync(opts.filePath, "utf8")));
    if (isRecord(parsed) && parsed.day === data.day && isRecord(parsed.overlays)) {
      data = { day: data.day, overlays: { ...parsed.overlays } };
    }
  } catch {}
  const persist = () => {
    const tmp = `${opts.filePath}.tmp`;
    try {
      fs2.mkdirSync(path.dirname(opts.filePath), { recursive: true });
      fs2.writeFileSync(tmp, JSON.stringify(data), "utf8");
      fs2.renameSync(tmp, opts.filePath);
    } catch (err) {
      opts.onError?.(err instanceof Error ? err.message : String(err));
    }
  };
  const roll = () => {
    const day = today();
    if (data.day !== day) data = { day, overlays: {} };
  };
  return {
    get(overlayId) {
      roll();
      return data.overlays[overlayId] ?? null;
    },
    set(overlayId, value) {
      roll();
      data.overlays[overlayId] = value;
      persist();
    },
    delete(overlayId) {
      roll();
      if (!(overlayId in data.overlays)) return;
      delete data.overlays[overlayId];
      persist();
    },
    day() {
      roll();
      return data.day;
    },
  };
}
