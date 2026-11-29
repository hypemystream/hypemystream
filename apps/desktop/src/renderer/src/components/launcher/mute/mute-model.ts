import { useSyncExternalStore, useCallback } from "react";
import { DEFAULT_MUTE_WHEEL_CONFIG } from "@hms/api-contract";

export function segmentOdds(segments) {
  const total = segments.reduce((sum, s2) => sum + (s2.weight > 0 ? s2.weight : 0), 0);
  if (!(total > 0)) return segments.map(() => 0);
  return segments.map((s2) => (s2.weight > 0 ? Math.round((s2.weight / total) * 1000) / 10 : 0));
}

export function formatOdds(percent2) {
  if (percent2 <= 0) return "0%";
  if (percent2 < 1) return "<1%";
  return `${Number.isInteger(percent2) ? percent2 : percent2.toFixed(1)}%`;
}

export function withFirstWriteDefaults(input, exists, current2, localized) {
  if (exists) return input;
  const english = DEFAULT_MUTE_WHEEL_CONFIG.style.text;
  const text2 = {};
  for (const key of Object.keys(english)) {
    const now = input.config?.style?.text?.[key] ?? current2.style.text[key];
    text2[key] = now === english[key] ? localized[key] : now;
  }
  return {
    ...input,
    config: { ...input.config, style: { ...input.config?.style, text: { ...input.config?.style?.text, ...text2 } } },
  };
}

export function platformTriggers(triggers, platform) {
  return triggers.filter((trigger2) => trigger2.platform === platform);
}

export function formatClock(ms2) {
  const s2 = Math.max(0, Math.ceil(ms2 / 1000));
  return `${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, "0")}`;
}

export function newId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1000000).toString(36)}`;
}

export function moveItem(items2, index, delta) {
  const to2 = index + delta;
  if (to2 < 0 || to2 >= items2.length) return [...items2];
  const next = [...items2];
  const [item] = next.splice(index, 1);
  next.splice(to2, 0, item);
  return next;
}

const MUTE_COPY_GUIDE_KEY = "hms:copyGuide:mute";
const HIDDEN = "hidden";
let memory;
const listeners = new Set();

export function isMuteGuideHidden() {
  if (memory !== undefined) return memory;
  try {
    return window.localStorage.getItem(MUTE_COPY_GUIDE_KEY) === HIDDEN;
  } catch {
    return false;
  }
}

function setMuteGuideHidden(hidden) {
  memory = hidden;
  for (const listener of listeners) listener();
  try {
    if (hidden) window.localStorage.setItem(MUTE_COPY_GUIDE_KEY, HIDDEN);
    else window.localStorage.removeItem(MUTE_COPY_GUIDE_KEY);
  } catch {}
}

export function useMuteGuideHidden() {
  const hidden = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isMuteGuideHidden,
    () => false,
  );
  const set = useCallback((next) => setMuteGuideHidden(next), []);
  return [hidden, set];
}
