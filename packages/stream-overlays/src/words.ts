import { likeGoalFill, likeGoalLeft } from "./ladder";
import type { LikeGoalLiveState } from "./types";

/**
 * The bar's words: the template with its tags filled in. Numbers use the streamer's locale (1,240, not 1240).
 * `{target}` is read as `{goal}` (the classic like bar's tag). Unknown tags stay as typed.
 */

const formatters = new Map<string, Intl.NumberFormat>();

export function formatLikeCount(value: number, locale?: string): string {
  const key = locale ?? "";
  let formatter = formatters.get(key);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale || undefined, { maximumFractionDigits: 0 });
    } catch {
      formatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
    }
    formatters.set(key, formatter);
  }
  return formatter.format(Math.max(0, Math.round(value)));
}

export function likeGoalPercent(state: Pick<LikeGoalLiveState, "current" | "goal" | "from" | "reached">): number {
  return Math.round(likeGoalFill(state) * 100);
}

export function renderLikeGoalWords(template: string, state: LikeGoalLiveState, locale?: string): string {
  const values: Record<string, string> = {
    current: formatLikeCount(state.current, locale),
    goal: formatLikeCount(state.goal, locale),
    target: formatLikeCount(state.goal, locale),
    label: state.label,
    left: formatLikeCount(likeGoalLeft(state), locale),
    percent: `${likeGoalPercent(state)}%`,
  };
  return template.replace(/\{(\w+)\}/g, (match, name: string) => values[name.toLowerCase()] ?? match);
}

/** Split a template into text and tag parts (the editor's chips). */
export type LikeGoalTemplatePart = { kind: "text"; text: string } | { kind: "token"; token: string };

export function splitLikeGoalTemplate(template: string): LikeGoalTemplatePart[] {
  const parts: LikeGoalTemplatePart[] = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  for (let m = re.exec(template); m; m = re.exec(template)) {
    if (m.index > last) parts.push({ kind: "text", text: template.slice(last, m.index) });
    const token = (m[1] as string).toLowerCase();
    parts.push({ kind: "token", token: token === "target" ? "goal" : token });
    last = m.index + m[0].length;
  }
  if (last < template.length) parts.push({ kind: "text", text: template.slice(last) });
  return parts;
}
