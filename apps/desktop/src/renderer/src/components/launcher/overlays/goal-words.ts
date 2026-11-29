export const DESIGN_COPY = {
  text: { name: "Just text", desc: "Words only, outlined", level: "Basic" },
  line: { name: "Thin line", desc: "Words over a slim line", level: "Simple" },
  pill: { name: "Pill", desc: "Words inside the bar", level: "Simple" },
  card: { name: "Card", desc: "A small card with a heart", level: "Styled" },
  arcade: { name: "Arcade", desc: "Chunky blocks, game font", level: "Styled" },
  glow: { name: "Glow", desc: "Soft glow and a slow shine", level: "Beautiful" },
};

export const EFFECTS = [
  { id: "glow", label: "Glow", icon: "spark" },
  { id: "confetti", label: "Confetti", icon: "gift" },
  { id: "bounce", label: "Bounce", icon: "arrow" },
  { id: "none", label: "None", icon: "ban" },
];

export const TOKENS = [
  { token: "current", label: "current" },
  { token: "goal", label: "goal" },
  { token: "label", label: "label" },
  { token: "left", label: "likes left" },
  { token: "percent", label: "percent" },
];

export const TOKEN_LABEL = Object.fromEntries(TOKENS.map((x) => [x.token, x.label]));
