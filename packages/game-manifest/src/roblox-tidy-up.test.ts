import { describe, expect, it } from "vitest";
import { getManifest } from "./registry";

describe("HMS - Tidy Up manifest", () => {
  const manifest = getManifest("roblox-tidy-up");

  it("uses bounded number inputs the Roblox dispatcher accepts", () => {
    for (const command of manifest?.commands ?? []) {
      for (const field of command.fields ?? []) {
        expect(["count", "duration"]).toContain(field.name);
        expect(field.ui?.control).toBe("input");
        expect(field.minimum).toBeGreaterThanOrEqual(1);
        expect(field.maximum).toBeLessThanOrEqual(10000);
      }
    }
  });
});
