import { describe, expect, it } from "vitest";
import { bucketOf } from "./bucket";
import { coerceFlagValue, evaluateAll, evaluateFlag, ruleMatches, serveFromSplit, splitOrder } from "./evaluate";
import { FLAGS, type FlagDefinition, type FlagKey } from "./registry";
import type { EvalContext, FlagState } from "./types";

const base = { description: "d", owner: "o", removeBy: "2099-01-01" };
const upstream: FlagDefinition = {
  ...base,
  kind: "variant",
  variants: ["env", "euler", "hms"],
  default: "env",
};
const toggle: FlagDefinition = { ...base, kind: "boolean", default: false };
const KEY = "live.tiktok-upstream";

function ctx(userId: string, roles: string[] = ["everyone"], appVersion?: string | null): EvalContext {
  return { userId, roles, appVersion };
}

function on(rules: FlagState["rules"]): FlagState {
  return { enabled: true, rules };
}

describe("coerceFlagValue / splitOrder", () => {
  it("accepts only legal values", () => {
    expect(coerceFlagValue(upstream, "hms")).toBe("hms");
    expect(coerceFlagValue(upstream, "nope")).toBeNull();
    expect(coerceFlagValue(upstream, true)).toBeNull();
    expect(coerceFlagValue(toggle, true)).toBe(true);
    expect(coerceFlagValue(toggle, "true")).toBeNull();
  });

  it("walks variants in registry order, and true then false for booleans", () => {
    expect(splitOrder(upstream)).toEqual(["env", "euler", "hms"]);
    expect(splitOrder(toggle)).toEqual(["true", "false"]);
  });
});

describe("ruleMatches", () => {
  it("matches everyone when there are no conditions", () => {
    expect(ruleMatches({ serve: { value: "hms" } }, ctx("u1", []))).toBe(true);
  });

  it("roles is any-of, users is membership, and conditions AND together", () => {
    const rule = { roles: ["beta", "staff"], users: ["u1", "u2"], serve: { value: "hms" } };
    expect(ruleMatches(rule, ctx("u1", ["everyone", "staff"]))).toBe(true);
    expect(ruleMatches(rule, ctx("u1", ["everyone"]))).toBe(false);
    expect(ruleMatches(rule, ctx("u9", ["beta"]))).toBe(false);
  });

  it("minAppVersion needs a valid version at or above it; a missing version never matches", () => {
    const rule = { minAppVersion: "0.3.85", serve: { value: "hms" } };
    expect(ruleMatches(rule, ctx("u1", [], "0.3.85"))).toBe(true);
    expect(ruleMatches(rule, ctx("u1", [], "0.3.85-staging.1"))).toBe(true);
    expect(ruleMatches(rule, ctx("u1", [], "0.3.90"))).toBe(true);
    expect(ruleMatches(rule, ctx("u1", [], "0.3.84"))).toBe(false);
    expect(ruleMatches(rule, ctx("u1", [], undefined))).toBe(false);
    expect(ruleMatches(rule, ctx("u1", [], null))).toBe(false);
    expect(ruleMatches(rule, ctx("u1", [], "garbage"))).toBe(false);
  });
});

describe("evaluateFlag", () => {
  it("serves the default without a state row, and reports the source", () => {
    expect(evaluateFlag(KEY, upstream, null, ctx("u1"))).toEqual({ value: "env", source: "default" });
    expect(evaluateFlag(KEY, upstream, undefined, ctx("u1"))).toEqual({ value: "env", source: "default" });
  });

  it("serves the default when disabled, even with matching rules (kill switch)", () => {
    const state: FlagState = { enabled: false, rules: [{ serve: { value: "hms" } }] };
    expect(evaluateFlag(KEY, upstream, state, ctx("u1"))).toEqual({ value: "env", source: "disabled" });
  });

  it("first matching rule wins, in order", () => {
    const state = on([
      { users: ["u1"], serve: { value: "euler" } },
      { roles: ["beta"], serve: { value: "hms" } },
      { serve: { value: "euler" } },
    ]);
    expect(evaluateFlag(KEY, upstream, state, ctx("u1", ["beta"]))).toEqual({
      value: "euler",
      source: { rule: 0 },
    });
    expect(evaluateFlag(KEY, upstream, state, ctx("u2", ["beta"]))).toEqual({ value: "hms", source: { rule: 1 } });
    expect(evaluateFlag(KEY, upstream, state, ctx("u3"))).toEqual({ value: "euler", source: { rule: 2 } });
  });

  it("falls through to the default when no rule matches", () => {
    const state = on([{ roles: ["beta"], serve: { value: "hms" } }]);
    expect(evaluateFlag(KEY, upstream, state, ctx("u1"))).toEqual({ value: "env", source: "default" });
  });

  it("falls back to the default when a matched rule serves an illegal value", () => {
    const state = on([{ serve: { value: "not-a-variant" } }]);
    expect(evaluateFlag(KEY, upstream, state, ctx("u1"))).toEqual({ value: "env", source: "default" });
    const bad = on([{ serve: { value: "true" } }]);
    expect(evaluateFlag("t", toggle, bad, ctx("u1"))).toEqual({ value: false, source: "default" });
  });

  it("tolerates malformed rows (rules not an array, serve missing)", () => {
    const state = { enabled: true, rules: "nope" } as unknown as FlagState;
    expect(evaluateFlag(KEY, upstream, state, ctx("u1"))).toEqual({ value: "env", source: "default" });
    const noServe = on([{} as unknown as FlagState["rules"][number]]);
    expect(evaluateFlag(KEY, upstream, noServe, ctx("u1"))).toEqual({ value: "env", source: "default" });
  });

  it("serves splits deterministically and by registry-order ranges", () => {
    const state = on([{ serve: { split: { env: 80, hms: 20 } } }]);
    for (let i = 0; i < 300; i++) {
      const userId = `user-${i}`;
      const first = evaluateFlag(KEY, upstream, state, ctx(userId));
      expect(evaluateFlag(KEY, upstream, state, ctx(userId))).toEqual(first);
      expect(first.value).toBe(bucketOf(KEY, userId) >= 8000 ? "hms" : "env");
      expect(first.source).toEqual({ rule: 0 });
    }
  });

  it("boolean splits map true/false back to booleans", () => {
    const state = on([{ serve: { split: { true: 50, false: 50 } } }]);
    const values = new Set<boolean | string>();
    for (let i = 0; i < 100; i++) values.add(evaluateFlag("t", toggle, state, ctx(`user-${i}`)).value);
    expect(values).toEqual(new Set([true, false]));
  });

  it("a split that does not cover the user's bucket falls back to the default", () => {
    const uncovered = Array.from({ length: 50 }, (_, i) => `user-${i}`).find((id) => bucketOf(KEY, id) >= 1000);
    expect(uncovered).toBeDefined();
    expect(serveFromSplit(KEY, upstream, { hms: 10 }, uncovered ?? "")).toBeNull();
    const partial = on([{ serve: { split: { hms: 100 } } }]);
    expect(evaluateFlag(KEY, upstream, partial, ctx("user-1")).value).toBe("hms");
    const none = on([{ serve: { split: {} } }]);
    expect(evaluateFlag(KEY, upstream, none, ctx("user-1"))).toEqual({ value: "env", source: "default" });
  });
});

describe("split stickiness across a ramp", () => {
  function servedHms(split: Record<string, number>): Set<string> {
    const state = on([{ serve: { split } }]);
    const set = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const userId = `user-${i}`;
      if (evaluateFlag(KEY, upstream, state, ctx(userId)).value === "hms") set.add(userId);
    }
    return set;
  }

  it("20% → 15% → 20%: the 15% set is a strict subset, and restoring 20% restores the exact same users", () => {
    const at20 = servedHms({ env: 80, hms: 20 });
    const at15 = servedHms({ env: 85, hms: 15 });
    const restored = servedHms({ env: 80, hms: 20 });

    expect(at20.size).toBeGreaterThan(60);
    expect(at20.size).toBeLessThan(140);
    expect(at15.size).toBeGreaterThan(0);
    expect(at15.size).toBeLessThan(at20.size);
    for (const userId of at15) expect(at20.has(userId), userId).toBe(true);
    expect([...restored].sort()).toEqual([...at20].sort());
  });

  it("ramping up keeps every existing member", () => {
    const at20 = servedHms({ env: 80, hms: 20 });
    const at50 = servedHms({ env: 50, hms: 50 });
    for (const userId of at20) expect(at50.has(userId), userId).toBe(true);
    expect(at50.size).toBeGreaterThan(at20.size);
  });
});

describe("evaluateAll", () => {
  it("resolves every registry key, defaults for keys without state", () => {
    const states = new Map<string, FlagState>([[KEY, on([{ serve: { value: "hms" } }])]]);
    const all = evaluateAll(states, ctx("u1"));
    expect(Object.keys(all).sort()).toEqual((Object.keys(FLAGS) as FlagKey[]).sort());
    expect(all["live.tiktok-upstream"]).toBe("hms");
    expect(all["live.tiktok-transport"]).toBe("relay");
  });
});
