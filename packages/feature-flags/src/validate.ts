import { coerceFlagValue, splitOrder } from "./evaluate";
import type { FlagDefinition } from "./registry";
import type { FlagState } from "./types";
import { isValidAppVersion } from "./version";

function legalValues(definition: FlagDefinition): string {
  return definition.kind === "boolean" ? "true or false" : definition.variants.join(", ");
}

function checkStringList(value: unknown, label: string, problems: string[]): void {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || item.trim() === "")) {
    problems.push(`${label} must be a list of non-empty strings`);
  }
}

function checkSplit(definition: FlagDefinition, split: unknown, at: string, problems: string[]): void {
  if (typeof split !== "object" || split === null || Array.isArray(split)) {
    problems.push(`${at}: split must be an object of variant → percent`);
    return;
  }
  const allowed = splitOrder(definition);
  let sum = 0;
  for (const [name, weight] of Object.entries(split as Record<string, unknown>)) {
    if (!allowed.includes(name)) problems.push(`${at}: split key "${name}" is not one of ${allowed.join(", ")}`);
    if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 0 || weight > 100) {
      problems.push(`${at}: split weight for "${name}" must be a whole number from 0 to 100`);
      continue;
    }
    sum += weight;
  }
  if (sum !== 100) problems.push(`${at}: split weights must sum to 100 (currently ${sum})`);
}

/**
 * Validate an admin-authored state against a flag's definition. Returns human-readable problems (empty =
 * valid); rules are numbered from 1 in the messages. Pure, so the API refines its request schema with it
 * and the admin editor can show the same messages live.
 */
export function validateFlagState(definition: FlagDefinition, state: FlagState): string[] {
  const problems: string[] = [];
  if (typeof state !== "object" || state === null) return ["state must be an object"];
  if (typeof state.enabled !== "boolean") problems.push("enabled must be true or false");
  if (!Array.isArray(state.rules)) {
    problems.push("rules must be an array");
    return problems;
  }
  state.rules.forEach((rule, index) => {
    const at = `rule ${index + 1}`;
    if (typeof rule !== "object" || rule === null) {
      problems.push(`${at}: must be an object`);
      return;
    }
    if (rule.roles !== undefined) checkStringList(rule.roles, `${at}: roles`, problems);
    if (rule.users !== undefined) checkStringList(rule.users, `${at}: users`, problems);
    if (rule.minAppVersion !== undefined && !isValidAppVersion(rule.minAppVersion)) {
      problems.push(`${at}: minAppVersion must look like 0.3.85`);
    }
    const serve: unknown = rule.serve;
    if (typeof serve !== "object" || serve === null) {
      problems.push(`${at}: serve must be an object`);
      return;
    }
    const hasValue = "value" in serve;
    const hasSplit = "split" in serve;
    if (hasValue === hasSplit) {
      problems.push(`${at}: serve must have exactly one of value or split`);
      return;
    }
    if (hasValue) {
      const value = (serve as { value: unknown }).value;
      if (coerceFlagValue(definition, value) === null) {
        problems.push(
          `${at}: value ${JSON.stringify(value)} is not legal for this flag (expected ${legalValues(definition)})`,
        );
      }
      return;
    }
    checkSplit(definition, (serve as { split: unknown }).split, at, problems);
  });
  return problems;
}
