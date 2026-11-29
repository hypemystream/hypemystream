/**
 * Verify-block evaluators used by tier-4-state-diff and downstream tooling.
 *
 * Assertions are written by manifest authors and live in TypeScript source —
 * never user input. The Function constructor is safe in that context and
 * gives manifests access to full JS expression syntax (including optional
 * chaining, Math.*, etc.) without us shipping a custom parser.
 */

export interface AssertContext {
  params: Record<string, string>;
  before: unknown;
  after: unknown;
}

export type AssertResult = { ok: true; value: boolean } | { ok: false; error: string };

export function evaluateAssert(expression: string, ctx: AssertContext): AssertResult {
  try {
    // signature: (params, before, after, state) — `state` is an alias for `after`
    // so manifest authors can write either `after.x` or `state.x` depending on
    // which reads clearer for that command.
    const fn = new Function("params", "before", "after", "state", `return (${expression});`);
    const raw: unknown = fn(ctx.params, ctx.before, ctx.after, ctx.after);
    return { ok: true, value: Boolean(raw) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export type LogMatchResult = { ok: true; matched: boolean; matchedLine?: string } | { ok: false; error: string };

export function evaluateLogMatch(pattern: string, logs: readonly string[]): LogMatchResult {
  let re: RegExp;
  try {
    re = new RegExp(pattern);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  const matchedLine = logs.find((line) => re.test(line));
  return { ok: true, matched: matchedLine !== undefined, matchedLine };
}
