/**
 * Cosmetic randomness only (Decision (b)). The OUTCOME is picked in desktop main with `crypto.randomInt`;
 * slice jitter, laps, deck slots, reel fillers and the selector start come from `mulberry32(play.seed)`, so
 * every OBS instance and the desktop preview render the same play from the same message.
 */

export type LuckyRng = () => number;
/** `(maxExclusive) => integer in [0, maxExclusive)`, the shape of Node's `crypto.randomInt(max)`. */
export type LuckyRandomInt = (maxExclusive: number) => number;

/** Normalizes any number to a uint32 seed (non-finite → 0). */
export function toLuckySeed(value: number): number {
  return Number.isFinite(value) ? Math.trunc(value) >>> 0 : 0;
}

/** mulberry32: a tiny seeded PRNG returning floats in [0, 1). Deterministic per seed. */
export function mulberry32(seed: number): LuckyRng {
  let state = toLuckySeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit: a stable seed from a string (fixtures, previews keyed by id). */
export function hashLuckySeed(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Adapts a float RNG to the `randomInt` shape `pickWeighted` takes (previews and tests only). */
export function randomIntFrom(rng: LuckyRng): LuckyRandomInt {
  return (maxExclusive) => {
    if (!(maxExclusive > 0)) return 0;
    return Math.min(maxExclusive - 1, Math.floor(rng() * maxExclusive));
  };
}

/** Seeded Fisher–Yates; returns a new array. */
export function seededShuffle<T>(list: readonly T[], rng: LuckyRng): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const held = out[i] as T;
    out[i] = out[j] as T;
    out[j] = held;
  }
  return out;
}
