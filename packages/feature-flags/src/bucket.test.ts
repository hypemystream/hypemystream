import { describe, expect, it } from "vitest";
import { BUCKET_COUNT, bucketOf, fnv1a32 } from "./bucket";

describe("fnv1a32", () => {
  it("matches the reference vectors", () => {
    expect(fnv1a32("")).toBe(0x811c9dc5);
    expect(fnv1a32("a")).toBe(0xe40c292c);
  });

  it("is unsigned", () => {
    for (const input of ["a", "hello", "live.tiktok-upstream:user-1"]) {
      expect(fnv1a32(input)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("bucketOf", () => {
  it("is deterministic and within range", () => {
    for (let i = 0; i < 200; i++) {
      const bucket = bucketOf("live.tiktok-upstream", `user-${i}`);
      expect(bucket).toBe(bucketOf("live.tiktok-upstream", `user-${i}`));
      expect(bucket).toBeGreaterThanOrEqual(0);
      expect(bucket).toBeLessThan(BUCKET_COUNT);
    }
  });

  it("salts by flag key so different flags cut the audience differently", () => {
    let differs = 0;
    for (let i = 0; i < 200; i++) {
      if (bucketOf("flag.a", `user-${i}`) !== bucketOf("flag.b", `user-${i}`)) differs++;
    }
    expect(differs).toBeGreaterThan(150);
  });
});
