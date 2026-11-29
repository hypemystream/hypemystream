import { z } from "zod";

/**
 * A mapping's random event pool ("When a viewer sends Rose → Spawn Zombie or 3 more"): instead of one event,
 * each fire picks `pick` distinct events from `events`, by equal chance or by each event's `weight`.
 *
 * Stored on `user_trigger_mappings.event_pool` (jsonb, null = an ordinary one-event mapping). The mapping's own
 * `commandId` / `commandParams` always mirror `events[0]`, so anything that reads only those columns (older
 * desktops, the classic editor, the banner) still sees a real event. Shared by the API (validation), desktop
 * main (the pick at fire time) and the renderer (the chance shown next to each event).
 */
export const EVENT_POOL_LIMITS = {
  events: { min: 2, max: 25 },
  pick: { min: 1, max: 25 },
  weight: { min: 1, max: 100 },
} as const;

/** The weight every event starts with; with `weighted: false` every event counts as this. */
export const EVENT_POOL_DEFAULT_WEIGHT = 10;

const L = EVENT_POOL_LIMITS;

export const eventPoolEventSchema = z.object({
  commandId: z.string().min(1),
  commandParams: z.string().nullable().default(null),
  weight: z.number().int().min(L.weight.min).max(L.weight.max).default(EVENT_POOL_DEFAULT_WEIGHT),
});

export const eventPoolSchema = z
  .object({
    pick: z.number().int().min(L.pick.min).max(L.pick.max).default(1),
    /** false = every event has the same chance (weights are kept but ignored, so switching back restores them). */
    weighted: z.boolean().default(false),
    events: z.array(eventPoolEventSchema).min(L.events.min).max(L.events.max),
  })
  .refine((p) => p.pick <= p.events.length, { message: "pick cannot exceed the number of events.", path: ["pick"] })
  .refine((p) => new Set(p.events.map((e) => e.commandId)).size === p.events.length, {
    message: "Each event can only be in the pool once.",
    path: ["events"],
  });

export type EventPoolEvent = z.infer<typeof eventPoolEventSchema>;
export type EventPool = z.infer<typeof eventPoolSchema>;

/** The weight an event counts with under the pool's mode. */
export function effectiveWeight(pool: Pick<EventPool, "weighted">, event: Pick<EventPoolEvent, "weight">): number {
  if (!pool.weighted) return 1;
  const w = Number.isFinite(event.weight) ? event.weight : EVENT_POOL_DEFAULT_WEIGHT;
  return Math.max(L.weight.min, Math.min(L.weight.max, Math.round(w)));
}

/**
 * Each event's chance, in whole percent, of being picked by a one-event roll: the shares, rounded so they still
 * add up to exactly 100 (largest remainder), so the editor never shows "33% + 33% + 33%".
 */
export function eventPoolChances(pool: {
  weighted: boolean;
  events: readonly Pick<EventPoolEvent, "weight">[];
}): number[] {
  const weights = pool.events.map((e) => effectiveWeight(pool, e));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || weights.length === 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / total) * 100);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors;
}

/**
 * One roll: `pick` distinct events, each draw weighted among the events not drawn yet. `random` returns [0, 1)
 * (injected so tests are deterministic; main passes a crypto-backed source). Returned in draw order.
 */
export function pickPoolEvents<E extends Pick<EventPoolEvent, "weight">>(
  pool: { pick: number; weighted: boolean; events: readonly E[] },
  random: () => number = Math.random,
): E[] {
  const remaining = pool.events.map((event) => ({ event, weight: effectiveWeight(pool, event) }));
  const count = Math.max(0, Math.min(Math.floor(pool.pick) || 1, remaining.length));
  const picked: E[] = [];
  for (let n = 0; n < count; n++) {
    const total = remaining.reduce((a, r) => a + r.weight, 0);
    let roll = random() * total;
    let index = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      roll -= remaining[i].weight;
      if (roll < 0) {
        index = i;
        break;
      }
    }
    picked.push(remaining[index].event);
    remaining.splice(index, 1);
  }
  return picked;
}

/** A mapping write with a pool: `commandId` / `commandParams` are set from the pool's first event (see top). */
export function withPoolHead<
  T extends { commandId?: string | null; commandParams?: string | null; eventPool?: EventPool | null },
>(input: T): T {
  const head = input.eventPool?.events[0];
  return head ? { ...input, commandId: head.commandId, commandParams: head.commandParams } : input;
}

/** Lenient read of a stored pool: null when it is missing or no longer valid (the mapping then fires as one event). */
export function readEventPool(raw: unknown): EventPool | null {
  if (raw == null) return null;
  const value = typeof raw === "string" ? safeJson(raw) : raw;
  const parsed = eventPoolSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
