import { isIsoDate } from "./iso-date";
import { FLAG_KEY_PATTERN, type FlagDefinition } from "./registry";

const VARIANT_NAME_PATTERN = /^[a-z0-9_-]+$/;

/**
 * Shape rules for the registry, run against the real registry by this package's unit tests. Returns
 * human-readable problems; empty = well-formed. `removeBy` only has to be a date: it is the owner's
 * rough estimate of when the flag stops being needed, and nothing fails or changes when it passes.
 */
export function checkRegistry(flags: Record<string, FlagDefinition>): string[] {
  const problems: string[] = [];
  for (const [key, definition] of Object.entries(flags)) {
    if (!FLAG_KEY_PATTERN.test(key)) {
      problems.push(`"${key}": key must be lowercase area.name words joined by . or - (e.g. live.tiktok-upstream)`);
    }
    if (typeof definition.description !== "string" || definition.description.trim() === "") {
      problems.push(`"${key}": description is required`);
    }
    if (typeof definition.owner !== "string" || definition.owner.trim() === "") {
      problems.push(`"${key}": owner is required`);
    }
    if (!isIsoDate(definition.removeBy)) {
      problems.push(`"${key}": removeBy must be a YYYY-MM-DD date`);
    }
    if (definition.kind === "variant") {
      const variants = definition.variants;
      if (!Array.isArray(variants) || variants.length < 2) {
        problems.push(`"${key}": a variant flag needs at least 2 variants`);
        continue;
      }
      if (new Set(variants).size !== variants.length) problems.push(`"${key}": variants must be unique`);
      if (!variants.includes(definition.default)) {
        problems.push(`"${key}": default "${definition.default}" is not one of its variants`);
      }
      for (const variant of variants) {
        if (!VARIANT_NAME_PATTERN.test(variant)) {
          problems.push(`"${key}": variant "${variant}" must be lowercase [a-z0-9_-]`);
        }
      }
    } else if (definition.kind === "boolean") {
      if (typeof definition.default !== "boolean") problems.push(`"${key}": default must be true or false`);
    } else {
      problems.push(`"${key}": kind must be "boolean" or "variant"`);
    }
  }
  return problems;
}
