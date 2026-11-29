import { getFontCss } from "./follower-alert-styles";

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

const GRADIENT = "linear-gradient(90deg, #ff0050, #ff6b00)";

export function formatGoalLabel(config, current, target) {
  const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  return config.label
    .replace(/\{current\}/g, String(current))
    .replace(/\{target\}/g, String(target))
    .replace(/\{percent\}/g, `${percent}%`);
}

export function getGoalContainerStyle(config) {
  const background =
    config.background.kind === "gradient"
      ? GRADIENT
      : config.background.kind === "solid"
        ? config.background.color
        : "transparent";
  const padding = config.background.kind === "transparent" ? 0 : "16px 32px";
  const borderRadius = config.background.kind === "transparent" ? 0 : 12;
  return {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontFamily: getFontCss(config.fontFamily),
    background,
    padding,
    borderRadius,
  };
}

export function getGoalTrackStyle(config) {
  return {
    width: config.barWidth,
    height: config.barHeight,
    background: config.trackColor,
    borderRadius: Math.min(config.cornerRadius, Math.round(config.barHeight / 2)),
    border: config.borderWidth > 0 ? `${config.borderWidth}px solid ${config.borderColor}` : undefined,
    boxSizing: "border-box",
    overflow: "hidden",
    position: "relative",
  };
}

export function getGoalFillStyle(config, fraction) {
  return {
    width: `${Math.min(100, Math.max(0, fraction * 100))}%`,
    height: "100%",
    background: config.fillColor,
    transition: "width 400ms ease-out",
  };
}

export function getGoalLabelStyle(config) {
  return {
    width: "100%",
    color: config.textColor,
    fontWeight: config.bold ? 700 : 400,
    fontSize: config.fontSize,
    textAlign: config.labelAlign,
  };
}

export function getGoalOverlayLabelStyle(config) {
  const justifyContent =
    config.labelAlign === "left" ? "flex-start" : config.labelAlign === "right" ? "flex-end" : "center";
  return {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent,
    padding: "0 12px",
    boxSizing: "border-box",
    color: config.textColor,
    fontWeight: config.bold ? 700 : 400,
    fontSize: config.fontSize,
    lineHeight: 1,
    pointerEvents: "none",
  };
}
