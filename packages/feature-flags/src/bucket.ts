// Deterministic bucketing for weighted splits. Stores nothing: the bucket is a pure function of the flag
// key (the salt, so different flags cut the audience differently) and the user id.

export const BUCKET_COUNT = 10_000;

/** 32-bit FNV-1a over the string's UTF-16 code units (ids are ASCII). Unsigned result. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** The user's bucket for one flag, 0..9999 (basis points of the audience). */
export function bucketOf(flagKey: string, userId: string): number {
  return fnv1a32(`${flagKey}:${userId}`) % BUCKET_COUNT;
}
