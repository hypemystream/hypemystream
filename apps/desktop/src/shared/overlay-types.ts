const CELEBRATE_STYLES = ["pulse", "flash", "glow", "shake", "bounce", "confetti"];
const LIKES_GOAL_TRIGGER_DEFAULT = {
  enabled: false,
  gameId: null,
  commandId: null,
  commandParams: {},
  recurrence: 1,
  delayMs: 0,
};
const LIKES_GOAL_DEFAULTS = {
  label: "{current} / {target} likes",
  labelAlign: "left",
  labelPosition: "below",
  barWidth: 600,
  barHeight: 48,
  fillColor: "#ff0050",
  trackColor: "#222222",
  textColor: "#ffffff",
  fontFamily: "system",
  fontSize: 28,
  bold: true,
  showNumbers: true,
  showPercent: false,
  celebrateOnGoal: true,
  celebrateStyle: "pulse",
  background: { kind: "transparent" },
  cornerRadius: 9999,
  borderWidth: 0,
  borderColor: "#ffffff",
  baseTarget: 1000,
  incrementMode: "add",
  incrementValue: 1000,
  trigger: { ...LIKES_GOAL_TRIGGER_DEFAULT },
};
const HEX_COLOR_SHARED = /^#[0-9a-f]{6}$/i;

export function parseLikesGoalConfig(raw) {
  if (!raw) return { ...LIKES_GOAL_DEFAULTS, trigger: { ...LIKES_GOAL_TRIGGER_DEFAULT } };
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ...LIKES_GOAL_DEFAULTS, trigger: { ...LIKES_GOAL_TRIGGER_DEFAULT } };
  }
  if (typeof json !== "object" || json === null) {
    return { ...LIKES_GOAL_DEFAULTS, trigger: { ...LIKES_GOAL_TRIGGER_DEFAULT } };
  }
  const partial = json;
  const merged = {
    ...LIKES_GOAL_DEFAULTS,
    ...partial,
    trigger: { ...LIKES_GOAL_TRIGGER_DEFAULT, ...(partial.trigger ?? {}) },
  };
  if (!CELEBRATE_STYLES.includes(merged.celebrateStyle)) {
    merged.celebrateStyle = LIKES_GOAL_DEFAULTS.celebrateStyle;
  }
  let background = LIKES_GOAL_DEFAULTS.background;
  if (typeof partial.background === "object" && partial.background !== null) {
    const bg = partial.background;
    if (bg.kind === "gradient") background = { kind: "gradient" };
    else if (bg.kind === "transparent") background = { kind: "transparent" };
    else if (bg.kind === "solid" && typeof bg.color === "string" && HEX_COLOR_SHARED.test(bg.color)) {
      background = { kind: "solid", color: bg.color };
    }
  }
  return { ...merged, background };
}
