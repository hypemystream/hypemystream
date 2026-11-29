import { bucketOf } from "./bucket";
import { FLAGS, type FlagDefinition, type FlagKey } from "./registry";
import type { EvalContext, FlagEvaluation, FlagRule, FlagState, FlagValue } from "./types";
import { compareAppVersions, isValidAppVersion } from "./version";

const BOOLEAN_SPLIT_ORDER: readonly string[] = ["true", "false"];

/** The value if it is legal for the definition, else null (illegal stored/served values fall back to the default). */
export function coerceFlagValue(definition: FlagDefinition, value: unknown): FlagValue | null {
  if (definition.kind === "boolean") return typeof value === "boolean" ? value : null;
  return typeof value === "string" && definition.variants.includes(value) ? value : null;
}

/** The order a weighted split is walked in: the registry's variant order, or `true` then `false` for booleans. */
export function splitOrder(definition: FlagDefinition): readonly string[] {
  return definition.kind === "boolean" ? BOOLEAN_SPLIT_ORDER : definition.variants;
}

/**
 * Hand out a value from a weighted split. Each variant owns a contiguous range of buckets in `splitOrder`
 * (weight × 100 basis points each), so raising one variant's weight only grows its range and every user
 * already inside it stays. Returns null when the weights do not cover the user's bucket.
 */
export function serveFromSplit(
  flagKey: string,
  definition: FlagDefinition,
  split: Record<string, number>,
  userId: string,
): FlagValue | null {
  const bucket = bucketOf(flagKey, userId);
  let cumulative = 0;
  for (const name of splitOrder(definition)) {
    const weight = Object.prototype.hasOwnProperty.call(split, name) ? split[name] : 0;
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) continue;
    cumulative += weight * 100;
    if (bucket < cumulative) return definition.kind === "boolean" ? name === "true" : name;
  }
  return null;
}

/** All present conditions must hold. A rule with no conditions matches everyone. */
export function ruleMatches(rule: FlagRule, ctx: EvalContext): boolean {
  if (rule.roles && rule.roles.length > 0 && !rule.roles.some((role) => ctx.roles.includes(role))) return false;
  if (rule.users && rule.users.length > 0 && !rule.users.includes(ctx.userId)) return false;
  if (rule.minAppVersion) {
    const appVersion = ctx.appVersion;
    if (!appVersion || !isValidAppVersion(appVersion)) return false;
    if (compareAppVersions(appVersion, rule.minAppVersion) < 0) return false;
  }
  return true;
}

function serveRule(flagKey: string, definition: FlagDefinition, rule: FlagRule, userId: string): FlagValue | null {
  const serve = rule.serve;
  if (!serve || typeof serve !== "object") return null;
  if ("split" in serve && serve.split && typeof serve.split === "object") {
    return serveFromSplit(flagKey, definition, serve.split, userId);
  }
  if ("value" in serve) return coerceFlagValue(definition, serve.value);
  return null;
}

/**
 * Resolve one flag for one caller. No state → default; `enabled: false` → default (the kill switch); else the
 * first matching rule serves. An illegal served value, or a split that does not cover the user, falls back
 * to the default so a bad row can never produce a value the code does not know.
 */
export function evaluateFlag(
  flagKey: string,
  definition: FlagDefinition,
  state: FlagState | null | undefined,
  ctx: EvalContext,
): FlagEvaluation {
  if (!state) return { value: definition.default, source: "default" };
  if (!state.enabled) return { value: definition.default, source: "disabled" };
  const rules = Array.isArray(state.rules) ? state.rules : [];
  for (let index = 0; index < rules.length; index++) {
    const rule = rules[index];
    if (!rule || !ruleMatches(rule, ctx)) continue;
    const served = serveRule(flagKey, definition, rule, ctx.userId);
    if (served === null) return { value: definition.default, source: "default" };
    return { value: served, source: { rule: index } };
  }
  return { value: definition.default, source: "default" };
}

/** Resolve every registry flag for one caller. Keys without a state row resolve to their defaults. */
export function evaluateAll(states: ReadonlyMap<string, FlagState>, ctx: EvalContext): Record<FlagKey, FlagValue> {
  const result = {} as Record<FlagKey, FlagValue>;
  for (const key of Object.keys(FLAGS) as FlagKey[]) {
    result[key] = evaluateFlag(key, FLAGS[key], states.get(key), ctx).value;
  }
  return result;
}
