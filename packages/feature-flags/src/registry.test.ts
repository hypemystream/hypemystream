import { describe, expect, it } from "vitest";
import {
  FLAGS,
  FLAG_KEY_PATTERN,
  type FlagDefinition,
  getFlagDefinition,
  isFlagExpired,
  isFlagKey,
  listFlagDefinitions,
} from "./registry";

const base = { description: "d", owner: "o" };

describe("registry helpers", () => {
  it("recognises registered keys only", () => {
    expect(isFlagKey("live.tiktok-upstream")).toBe(true);
    expect(isFlagKey("nope")).toBe(false);
    expect(isFlagKey("toString")).toBe(false);
    expect(getFlagDefinition("live.tiktok-transport")).toBe(FLAGS["live.tiktok-transport"]);
    expect(getFlagDefinition("nope")).toBeUndefined();
  });

  it("lists every registry entry", () => {
    const listed = listFlagDefinitions();
    expect(listed.map((entry) => entry.key).sort()).toEqual(Object.keys(FLAGS).sort());
    for (const { key, definition } of listed) expect(definition).toBe(FLAGS[key]);
  });

  it("key pattern is lowercase area.name words joined by . or -", () => {
    for (const key of ["live.tiktok-upstream", "a.b", "a1-b2.c3"]) expect(FLAG_KEY_PATTERN.test(key), key).toBe(true);
    for (const key of ["Live.tiktok", "live..x", "live.", ".live", "live_x", "live x", ""]) {
      expect(FLAG_KEY_PATTERN.test(key), key).toBe(false);
    }
  });
});

describe("isFlagExpired", () => {
  const now = new Date("2026-09-11T23:59:59Z");
  const flag = (removeBy: string): FlagDefinition => ({ ...base, kind: "boolean", default: false, removeBy });

  it("is expired only once removeBy is strictly before today (UTC)", () => {
    expect(isFlagExpired(flag("2026-09-10"), now)).toBe(true);
    expect(isFlagExpired(flag("2026-09-11"), now)).toBe(false);
    expect(isFlagExpired(flag("2026-09-12"), now)).toBe(false);
  });

  it("never reports a malformed date as expired", () => {
    expect(isFlagExpired(flag("2026-1-1"), now)).toBe(false);
    expect(isFlagExpired(flag("2026-02-31"), now)).toBe(false);
    expect(isFlagExpired(flag(""), now)).toBe(false);
  });
});
