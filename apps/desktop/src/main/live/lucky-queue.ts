import { LUCKY_QUEUE_ITEM_TTL_MS } from "@hms/lucky";

export function luckyOverflowAction(item, overflow) {
  if (item.manual) return "busy";
  if (item.source === "gift" && overflow === "instant") return "instant";
  return "drop";
}

export class LuckyQueue {
  list = [];
  get size() {
    return this.list.length;
  }
  /** Waiting items, oldest first. */
  items() {
    return this.list;
  }
  /** Append unless the queue already holds `maxQueue` items. Returns false when full. */
  push(item, maxQueue) {
    if (this.list.length >= Math.max(1, maxQueue)) return false;
    this.list.push(item);
    return true;
  }
  /** Put an item back at the head (a play cancelled by a game switch). Ignores the cap: it was already admitted. */
  unshift(item) {
    this.list.unshift(item);
  }
  peek() {
    return this.list[0];
  }
  shift() {
    return this.list.shift();
  }
  remove(item) {
    const index = this.list.indexOf(item);
    if (index === -1) return false;
    this.list.splice(index, 1);
    return true;
  }
  /** Remove every item matching `predicate`; returns the removed items in queue order. */
  removeWhere(predicate) {
    const removed = [];
    this.list = this.list.filter((item) => {
      if (!predicate(item)) return true;
      removed.push(item);
      return false;
    });
    return removed;
  }
  /**
   * Drop live items a pause has held for `ttlMs` or longer. An item's hold starts at the later of its arrival
   * and `heldSince` (when the pause began), so a queue that is still draining never loses items to the TTL:
   * a 100-unit combo takes far longer than 300 s to play out. Manual items pass a pause, so they never expire.
   */
  expireHeld(now, heldSince, ttlMs = LUCKY_QUEUE_ITEM_TTL_MS) {
    return this.removeWhere((item) => !item.manual && now - heldExpiryBase(item, heldSince) >= ttlMs);
  }
  /** When the next held live item expires (see expireHeld), or null when none is waiting. */
  nextHeldExpiry(heldSince, ttlMs = LUCKY_QUEUE_ITEM_TTL_MS) {
    let next = null;
    for (const item of this.list) {
      if (item.manual) continue;
      const at = heldExpiryBase(item, heldSince) + ttlMs;
      if (next === null || at < next) next = at;
    }
    return next;
  }
  /** Any live (non-manual) item is waiting. */
  hasLiveItems() {
    return this.list.some((item) => !item.manual);
  }
  clear() {
    const removed = this.list;
    this.list = [];
    return removed;
  }
}

function heldExpiryBase(item, heldSince) {
  return Math.max(item.enqueuedAt, heldSince);
}
