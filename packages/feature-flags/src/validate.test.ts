import { describe, expect, it } from "vitest";
import type { FlagDefinition } from "./registry";
import type { FlagState } from "./types";
import { validateFlagState } from "./validate";

const base = { description: "d", owner: "o", removeBy: "2099-01-01" };
const upstream: FlagDefinition = { ...base, kind: "variant", variants: ["env", "euler", "hms"], default: "env" };
const toggle: FlagDefinition = { ...base, kind: "boolean", default: false };

type Serve = FlagState["rules"][number]["serve"];

function state(rules: FlagState["rules"], enabled = true): FlagState {
  return { enabled, rules };
}

describe("validateFlagState", () => {
  it("accepts a well-formed state", () => {
    const ok = state([
      { roles: ["beta"], users: ["u1"], minAppVersion: "0.3.85", serve: { value: "hms" } },
      { serve: { split: { env: 80, hms: 20 } } },
    ]);
    expect(validateFlagState(upstream, ok)).toEqual([]);
    expect(validateFlagState(toggle, state([{ serve: { split: { true: 10, false: 90 } } }]))).toEqual([]);
    expect(validateFlagState(toggle, state([], false))).toEqual([]);
  });

  it("rejects a split that does not sum to 100", () => {
    const problems = validateFlagState(upstream, state([{ serve: { split: { env: 70, hms: 20 } } }]));
    expect(problems).toEqual(["rule 1: split weights must sum to 100 (currently 90)"]);
  });

  it("rejects unknown split keys", () => {
    const problems = validateFlagState(upstream, state([{ serve: { split: { env: 50, nope: 50 } } }]));
    expect(problems.some((p) => p.includes('split key "nope"'))).toBe(true);
  });

  it("rejects non-integer or out-of-range weights", () => {
    expect(validateFlagState(upstream, state([{ serve: { split: { env: 99.5, hms: 0.5 } } }]))).not.toEqual([]);
    expect(validateFlagState(upstream, state([{ serve: { split: { env: 150, hms: -50 } } }]))).not.toEqual([]);
  });

  it("rejects a value that is not a variant, or the wrong type for a boolean flag", () => {
    expect(validateFlagState(upstream, state([{ serve: { value: "nope" } }]))).toEqual([
      'rule 1: value "nope" is not legal for this flag (expected env, euler, hms)',
    ]);
    expect(validateFlagState(toggle, state([{ serve: { value: "true" } }]))).toEqual([
      'rule 1: value "true" is not legal for this flag (expected true or false)',
    ]);
  });

  it("rejects a bad minAppVersion", () => {
    const problems = validateFlagState(upstream, state([{ minAppVersion: "v1", serve: { value: "hms" } }]));
    expect(problems).toEqual(["rule 1: minAppVersion must look like 0.3.85"]);
  });

  it("rejects serve with both value and split, or neither", () => {
    const both = { value: "hms", split: { env: 100 } } as unknown as Serve;
    expect(validateFlagState(upstream, state([{ serve: both }]))).toEqual([
      "rule 1: serve must have exactly one of value or split",
    ]);
    const neither = {} as Serve;
    expect(validateFlagState(upstream, state([{ serve: neither }]))).toEqual([
      "rule 1: serve must have exactly one of value or split",
    ]);
  });

  it("rejects malformed role/user lists and numbers rules from 1", () => {
    const problems = validateFlagState(
      upstream,
      state([
        { serve: { value: "hms" } },
        { roles: [""], users: ["u1", 2 as unknown as string], serve: { value: "hms" } },
      ]),
    );
    expect(problems).toEqual([
      "rule 2: roles must be a list of non-empty strings",
      "rule 2: users must be a list of non-empty strings",
    ]);
  });

  it("rejects non-object state or non-array rules", () => {
    expect(validateFlagState(upstream, null as unknown as FlagState)).toEqual(["state must be an object"]);
    expect(validateFlagState(upstream, { enabled: true, rules: {} as unknown as FlagState["rules"] })).toEqual([
      "rules must be an array",
    ]);
  });
});
