import { useSyncExternalStore, useCallback } from "react";

const ON = "on";
const memory = new Map();
const listeners = new Set();
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function overlayTestsStorageKey(page) {
  return `hms:overlayTests:${page}`;
}
function isOverlayTestsOn(page) {
  const remembered = memory.get(page);
  if (remembered !== undefined) return remembered;
  try {
    return window.localStorage.getItem(overlayTestsStorageKey(page)) === ON;
  } catch {
    return false;
  }
}
function setOverlayTestsOn(page, on) {
  memory.set(page, on);
  for (const listener of listeners) listener();
  try {
    if (on) window.localStorage.setItem(overlayTestsStorageKey(page), ON);
    else window.localStorage.removeItem(overlayTestsStorageKey(page));
  } catch {}
}

export function useOverlayTests(page) {
  const on = useSyncExternalStore(
    subscribe,
    () => isOverlayTestsOn(page),
    () => false,
  );
  const setOn = useCallback((next) => setOverlayTestsOn(page, next), [page]);
  return [on, setOn];
}
