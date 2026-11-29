const listeners = new Set();

export const authEvents = {
  on(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  emit(event2) {
    for (const fn of listeners) fn(event2);
  },
};
