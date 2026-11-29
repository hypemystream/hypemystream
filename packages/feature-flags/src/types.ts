/** What a flag resolves to. Boolean flags resolve to booleans, variant flags to one of their variant names. */
export type FlagValue = boolean | string;

/**
 * What a matching rule hands out: a fixed value, or a weighted split (the percentage rollout). Split keys
 * are variant names (`"true"` / `"false"` for boolean flags) and weights are whole percents summing to 100.
 */
export type FlagServe = { value: FlagValue } | { split: Record<string, number> };

/**
 * One rollout rule. Every present condition must hold (AND): `roles` matches when the user holds ANY of the
 * listed role keys, `users` when the user id is listed, `minAppVersion` when the request carried an app
 * version at or above it (a request without a version never satisfies it). No conditions = matches everyone.
 */
export type FlagRule = {
  roles?: string[];
  users?: string[];
  minAppVersion?: string;
  serve: FlagServe;
};

/** The admin-edited state of one flag: the master switch (kill switch when false) and its ordered rules. */
export type FlagState = { enabled: boolean; rules: FlagRule[] };

/** Everything the evaluator knows about the caller. `roles` should already include the implicit `everyone`. */
export type EvalContext = { userId: string; roles: readonly string[]; appVersion?: string | null };

/** Where a resolved value came from: the registry default, a disabled flag, or the 0-based index of the rule that matched. */
export type FlagSource = "default" | "disabled" | { rule: number };

export type FlagEvaluation = { value: FlagValue; source: FlagSource };

/** Wire shape of `GET /api/feature-flags`: resolved values for every registry key plus the rules revision. */
export type FlagSnapshot = { flags: Record<string, FlagValue>; revision: string };
