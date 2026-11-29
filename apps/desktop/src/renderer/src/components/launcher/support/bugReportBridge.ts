import { useSyncExternalStore } from "react";

let state = { fabHidden: 0, openSeq: 0, sheetOpen: false };
let messageTeamHandler = null;
const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const bugReportBridge = {
  subscribe: subscribe,
  /** Hide the floating button while the caller is mounted; returns the undo. */
  hideFab: () => {
    set({ fabHidden: state.fabHidden + 1 });
    return () => set({ fabHidden: Math.max(0, state.fabHidden - 1) });
  },
  /** Ask the bug report to open its sheet. */
  open: () => set({ openSeq: state.openSeq + 1 }),
  setSheetOpen: (open) => {
    if (state.sheetOpen !== open) set({ sheetOpen: open });
  },
  /** Help registers how to open its new-ticket form; returns the undo. */
  setMessageTeam: (handler2) => {
    messageTeamHandler = handler2;
    return () => {
      if (messageTeamHandler === handler2) messageTeamHandler = null;
    };
  },
  /** Opens Help's new-ticket form when Help is showing; false when it isn't. */
  messageTeam: () => {
    if (!messageTeamHandler) return false;
    messageTeamHandler();
    return true;
  },
  hasMessageTeam: () => messageTeamHandler !== null,
  snapshot: () => state,
  /** Tests only. */
  reset: () => {
    messageTeamHandler = null;
    set({ fabHidden: 0, openSeq: 0, sheetOpen: false });
  },
};

export function useBugReportBridge() {
  return useSyncExternalStore(bugReportBridge.subscribe, bugReportBridge.snapshot);
}
