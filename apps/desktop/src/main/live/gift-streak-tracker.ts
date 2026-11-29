const DEFAULT_TTL_MS = 10 * 60000;
const DEFAULT_MAX_ENTRIES = 5000;

export class GiftStreakTracker {
  constructor(ttlMs = DEFAULT_TTL_MS, maxEntries = DEFAULT_MAX_ENTRIES, now = Date.now) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.now = now;
  }
  progress = new Map();
  seenEvents = new Map();
  nextActivityId = 0;
  consume(frame) {
    const now = this.now();
    this.prune(now);
    const fallbackKey = `fallback:${frame.fallbackKey}`;
    const activityId = frame.activityId?.trim() || null;
    const providerActivityKey = activityId ? `activity:${frame.fallbackKey}:${activityId}` : null;
    const eventId = frame.eventId?.trim() || null;
    const eventKey = eventId ? `event:${frame.fallbackKey}:${eventId}` : null;
    const currentCount = Number.isFinite(frame.repeatCount) ? Math.max(1, Math.floor(frame.repeatCount)) : 1;
    const fallback = this.progress.get(fallbackKey);
    let existing = providerActivityKey ? this.progress.get(providerActivityKey) : fallback;
    if (eventKey && this.seenEvents.has(eventKey)) {
      this.seenEvents.set(eventKey, now);
      return {
        activityKey: existing?.activityKey ?? fallback?.activityKey ?? eventKey,
        previousCount: existing?.count ?? fallback?.count ?? currentCount,
        currentCount,
        newUnits: 0,
        isFirstUnit: false,
        endsStreak: Boolean(frame.repeatEnd),
        duplicate: true,
      };
    }
    if (providerActivityKey && !existing && fallback && !fallback.completed && currentCount > fallback.count) {
      existing = fallback;
    }
    const distinctAtomicFrame = Boolean(eventId) && !frame.repeatEnd && currentCount === 1 && existing?.count === 1;
    if (
      existing &&
      (currentCount < existing.count || (existing.completed && !frame.repeatEnd) || distinctAtomicFrame)
    ) {
      existing = undefined;
    }
    const previousCount = existing?.count ?? 0;
    const newUnits = Math.max(0, currentCount - previousCount);
    const completed = Boolean(frame.repeatEnd) || Boolean(existing?.completed);
    const next = {
      activityKey: existing?.activityKey ?? `gift-streak-${++this.nextActivityId}`,
      count: Math.max(previousCount, currentCount),
      completed,
      lastSeen: now,
    };
    if (providerActivityKey) this.progress.set(providerActivityKey, next);
    this.progress.set(fallbackKey, next);
    if (eventKey) this.seenEvents.set(eventKey, now);
    this.enforceLimit();
    return {
      activityKey: next.activityKey,
      previousCount,
      currentCount,
      newUnits,
      isFirstUnit: previousCount === 0 && newUnits > 0,
      endsStreak: Boolean(frame.repeatEnd),
      duplicate: newUnits === 0,
    };
  }
  clear() {
    this.progress.clear();
    this.seenEvents.clear();
    this.nextActivityId = 0;
  }
  prune(now) {
    for (const [key, entry] of this.progress) {
      if (now - entry.lastSeen > this.ttlMs) this.progress.delete(key);
    }
    for (const [key, lastSeen] of this.seenEvents) {
      if (now - lastSeen > this.ttlMs) this.seenEvents.delete(key);
    }
  }
  enforceLimit() {
    while (this.progress.size > this.maxEntries) {
      const oldest = [...this.progress.entries()].sort((a, b) => a[1].lastSeen - b[1].lastSeen)[0];
      if (!oldest) return;
      this.progress.delete(oldest[0]);
    }
    while (this.seenEvents.size > this.maxEntries) {
      const oldest = [...this.seenEvents.entries()].sort((a, b) => a[1] - b[1])[0];
      if (!oldest) return;
      this.seenEvents.delete(oldest[0]);
    }
  }
}
