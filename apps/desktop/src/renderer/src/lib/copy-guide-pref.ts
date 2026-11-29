import { useSyncExternalStore, useCallback } from "react";

const HIDDEN = "hidden";
const memory = new Map();
const listeners = new Set();
function emit() {
  for (const listener of listeners) listener();
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function copyGuideStorageKey(key) {
  return `hms:copyGuide:${key}`;
}
function isCopyGuideHidden(key) {
  const remembered = memory.get(key);
  if (remembered !== undefined) return remembered;
  try {
    return window.localStorage.getItem(copyGuideStorageKey(key)) === HIDDEN;
  } catch {
    return false;
  }
}

export function setCopyGuideHidden(key, hidden) {
  memory.set(key, hidden);
  emit();
  try {
    if (hidden) window.localStorage.setItem(copyGuideStorageKey(key), HIDDEN);
    else window.localStorage.removeItem(copyGuideStorageKey(key));
  } catch {}
}

export function useCopyGuideHidden(key) {
  const hidden = useSyncExternalStore(
    subscribe,
    () => isCopyGuideHidden(key),
    () => false,
  );
  const setHidden = useCallback((next) => setCopyGuideHidden(key, next), [key]);
  return [hidden, setHidden];
}
