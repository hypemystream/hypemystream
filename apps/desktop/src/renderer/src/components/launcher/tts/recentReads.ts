import { useSyncExternalStore } from "react";

const PREFIX = "TTS: ";
const MAX = 40;
let reads = [];
let nextId = 1;
let unsubscribe = null;
const listeners = new Set();
function emit() {
  for (const l of listeners) l();
}
function readFromLogEntry(entry) {
  if (entry.trigger !== "chat" || !entry.label.startsWith(PREFIX)) return null;
  const text = entry.label.slice(PREFIX.length).trim();
  return text ? { text, at: entry.timestamp } : null;
}
function addRead(entry) {
  const read = readFromLogEntry(entry);
  if (!read) return;
  reads = [{ id: nextId++, ...read }, ...reads].slice(0, MAX);
  emit();
}

export function startRecentReads(subscribeLog) {
  if (unsubscribe) return;
  unsubscribe = subscribeLog(addRead);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRecentReads() {
  return useSyncExternalStore(subscribe, () => reads);
}
