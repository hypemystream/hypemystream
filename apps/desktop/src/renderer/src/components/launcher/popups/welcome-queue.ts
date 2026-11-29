import { useId, useEffect, useSyncExternalStore } from "react";

const WELCOME_ORDER = ["account", "country", "gifts", "whatsnew"];
const EMPTY = { registrants: [], done: [], shownId: null };
const rank = (kind) => WELCOME_ORDER.indexOf(kind);
function pendingKinds(state2) {
  const all = state2.registrants.flatMap((r) => r.kinds.map((kind) => ({ kind, id: r.id, seq: r.seq })));
  return all
    .sort((a, b) => rank(a.kind) - rank(b.kind) || a.seq - b.seq)
    .map(({ kind, id: id2 }) => ({ kind, id: id2 }));
}
function frontId(state2) {
  const sticky = state2.shownId ? state2.registrants.find((r) => r.id === state2.shownId) : undefined;
  if (sticky && sticky.kinds.length > 0) return sticky.id;
  return pendingKinds(state2)[0]?.id ?? null;
}
function settle(state2) {
  const registrants = state2.registrants.filter((r) => r.kinds.length > 0);
  if (registrants.length === 0) return EMPTY;
  const shownId = registrants.some((r) => r.id === state2.shownId) ? state2.shownId : null;
  return { ...state2, registrants, shownId };
}
function markShown(state2, id) {
  return frontId(state2) === id && state2.shownId !== id ? { ...state2, shownId: id } : state2;
}
function register(state2, id2, kinds, seq) {
  const others = state2.registrants.filter((r) => r.id !== id2);
  return settle({ ...state2, registrants: [...others, { id: id2, kinds: [...kinds], seq }] });
}
function complete(state2, id2, kind) {
  const registrants = state2.registrants.map((r) =>
    r.id === id2 ? { ...r, kinds: r.kinds.filter((k) => k !== kind) } : r,
  );
  return settle({ ...state2, registrants, done: [...state2.done, kind] });
}
function unregister(state2, id2) {
  const leaving = state2.registrants.find((r) => r.id === id2);
  if (!leaving) return state2;
  const wasFront = frontId(state2) === id2;
  const done = wasFront && leaving.kinds[0] ? [...state2.done, leaving.kinds[0]] : state2.done;
  return settle({ ...state2, registrants: state2.registrants.filter((r) => r.id !== id2), done });
}
function viewFor(state2, id2) {
  const pending = pendingKinds(state2);
  const me = state2.registrants.find((r) => r.id === id2);
  const kind = me?.kinds[0] ?? null;
  const active = frontId(state2) === id2;
  const rest = pending.filter((p) => !(p.id === id2 && p.kind === kind));
  const total = state2.done.length + pending.length;
  const position = state2.done.length + 1;
  return { active, kind, position: active ? position : 0, total, next: active ? (rest[0]?.kind ?? null) : null };
}
let state = EMPTY;
let seqCounter = 0;
const listeners = new Set();
function set(next) {
  if (next === state) return;
  state = next;
  for (const listener of listeners) listener();
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const getState = () => state;

export function useWelcomeStep(kinds, enabled = true) {
  const id = useId();
  const key = kinds.join(",");
  useEffect(() => {
    if (!enabled || !key) return;
    seqCounter += 1;
    set(register(state, id, key.split(","), seqCounter));
    return () => set(unregister(state, id));
  }, [enabled, id, key]);
  const snapshot = useSyncExternalStore(subscribe, getState, getState);
  const view = viewFor(snapshot, id);
  useEffect(() => {
    if (view.active) set(markShown(state, id));
  }, [view.active, id]);
  return { ...view, finish: (kind) => set(complete(state, id, kind)) };
}
