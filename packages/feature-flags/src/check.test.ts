import { describe, expect, it } from "vitest";
import { checkRegistry } from "./check";
import { FLAGS, type FlagDefinition } from "./registry";

const base = { description: "What it does", owner: "james", removeBy: "2099-01-01" };

describe("checkRegistry", () => {
  it("passes the real registry", () => {
    expect(checkRegistry(FLAGS)).toEqual([]);
  });

  it("does not care whether removeBy has passed", () => {
    const flags: Record<string, FlagDefinition> = {
      "a.b": { ...base, kind: "boolean", default: false, removeBy: "2000-01-01" },
    };
    expect(checkRegistry(flags)).toEqual([]);
  });

  it("reports malformed keys, dates, owners and descriptions", () => {
    const flags: Record<string, FlagDefinition> = {
      "Bad.Key": { ...base, kind: "boolean", default: true, removeBy: "2026-1-1", owner: " ", description: "" },
    };
    const problems = checkRegistry(flags);
    expect(problems.some((p) => p.includes("key must be"))).toBe(true);
    expect(problems.some((p) => p.includes("removeBy must be"))).toBe(true);
    expect(problems.some((p) => p.includes("owner is required"))).toBe(true);
    expect(problems.some((p) => p.includes("description is required"))).toBe(true);
  });

  it("checks variant flags: count, uniqueness, default membership, names", () => {
    const flags: Record<string, FlagDefinition> = {
      "one.variant": { ...base, kind: "variant", variants: ["only"], default: "only" },
      "dupe.variant": { ...base, kind: "variant", variants: ["a", "a"], default: "a" },
      "bad.default": { ...base, kind: "variant", variants: ["a", "b"], default: "c" },
      "bad.name": { ...base, kind: "variant", variants: ["a", "B c"], default: "a" },
    };
    const problems = checkRegistry(flags);
    expect(problems.some((p) => p.startsWith('"one.variant"') && p.includes("at least 2"))).toBe(true);
    expect(problems.some((p) => p.startsWith('"dupe.variant"') && p.includes("unique"))).toBe(true);
    expect(problems.some((p) => p.startsWith('"bad.default"') && p.includes('default "c"'))).toBe(true);
    expect(problems.some((p) => p.startsWith('"bad.name"') && p.includes('variant "B c"'))).toBe(true);
  });
});
