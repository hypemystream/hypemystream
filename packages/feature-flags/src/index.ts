export { BUCKET_COUNT, bucketOf, fnv1a32 } from "./bucket";
export { coerceFlagValue, evaluateAll, evaluateFlag, ruleMatches, serveFromSplit, splitOrder } from "./evaluate";
export {
  type BooleanFlagDefinition,
  FLAG_KEY_PATTERN,
  FLAGS,
  type FlagDefinition,
  type FlagDefinitionBase,
  type FlagKey,
  type FlagValueOf,
  getFlagDefinition,
  isFlagExpired,
  isFlagKey,
  listFlagDefinitions,
  type VariantFlagDefinition,
} from "./registry";
export { computeRevision } from "./revision";
export type {
  EvalContext,
  FlagEvaluation,
  FlagRule,
  FlagServe,
  FlagSnapshot,
  FlagSource,
  FlagState,
  FlagValue,
} from "./types";
export { validateFlagState } from "./validate";
export { compareAppVersions, isValidAppVersion } from "./version";
