import { describe, expect, it } from "vitest";
import { getManifest } from "./registry";

// The params the dispatcher reads, and the limits it clamps them to.
const LIMITS: Record<string, { minimum: number; maximum: number }> = {
  platforms: { minimum: 1, maximum: 20 },
  speed: { minimum: 25, maximum: 300 },
  break_time: { minimum: 0.3, maximum: 5 },
  odds: { minimum: 1, maximum: 100 },
};

describe("HMS - Backrooms Parkour manifest", () => {
  const manifest = getManifest("roblox-backrooms");

  it("only sends params the dispatcher reads, within its limits", () => {
    for (const command of manifest?.commands ?? []) {
      for (const field of command.fields ?? []) {
        if (field.name === "strength") {
          expect(field.options?.map((option) => option.value)).toEqual(["light", "medium", "strong", "extreme"]);
          continue;
        }
        if (field.name === "duration") {
          expect(field.minimum).toBeGreaterThanOrEqual(1);
          expect(field.maximum).toBeLessThanOrEqual(600);
        } else {
          expect(LIMITS[field.name]).toBeDefined();
          expect(field.minimum).toBe(LIMITS[field.name].minimum);
          expect(field.maximum).toBe(LIMITS[field.name].maximum);
        }
        expect(Number(field.defaultValue)).toBeGreaterThanOrEqual(field.minimum ?? 0);
        expect(Number(field.defaultValue)).toBeLessThanOrEqual(field.maximum ?? Number.POSITIVE_INFINITY);
      }
    }
  });
});
