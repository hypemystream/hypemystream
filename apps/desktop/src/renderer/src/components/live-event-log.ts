const MAX_ACTIVITY_ENTRIES = 50;

export function mergeLiveActivityEntry(current2, incoming) {
  const remaining = incoming.coalesceKey
    ? current2.filter((entry) => entry.coalesceKey !== incoming.coalesceKey)
    : current2;
  return [incoming, ...remaining].slice(0, MAX_ACTIVITY_ENTRIES);
}
