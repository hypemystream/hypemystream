import { describe, expect, it } from "vitest";
import { computeRevision } from "./revision";

describe("computeRevision", () => {
  const a = { key: "live.tiktok-upstream", updatedAt: "2026-09-11T10:00:00.000Z" };
  const b = { key: "live.tiktok-transport", updatedAt: "2026-09-11T11:00:00.000Z" };

  it("is 'empty' without rows and 8 hex chars otherwise", () => {
    expect(computeRevision([])).toBe("empty");
    expect(computeRevision([a])).toMatch(/^[0-9a-f]{8}$/);
  });

  it("is order-insensitive", () => {
    expect(computeRevision([a, b])).toBe(computeRevision([b, a]));
  });

  it("changes when a row is updated or deleted", () => {
    const before = computeRevision([a, b]);
    expect(computeRevision([{ ...a, updatedAt: "2026-09-11T12:00:00.000Z" }, b])).not.toBe(before);
    expect(computeRevision([a])).not.toBe(before);
  });
});
