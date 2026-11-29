export const BANNER_LAYOUTS = ["scenes", "carousel", "vertical"];
export const DEFAULT_BANNER_LAYOUT = "scenes";

export function effectiveBannerLayout(layout) {
  return BANNER_LAYOUTS.includes(layout) ? layout : DEFAULT_BANNER_LAYOUT;
}

export const BANNER_PAGE_TRANSITIONS = ["none", "fade", "slide", "rise"];
export const BANNER_PAGE_TRANSITION_MS = { quick: 300, smooth: 600, slow: 1200 };
export const BANNER_PAGE_TRANSITION_SPEEDS = Object.keys(BANNER_PAGE_TRANSITION_MS);
export const BANNER_VERTICAL_HEIGHTS = [520, 960, 1920];
const BANNER_CANVAS_WIDTH = 1080;
export const BANNER_SOURCE_SIZE = { width: 800, height: 600 };

export const BANNER_BACKGROUND_PRESETS = [
  "transparent",
  "streamGlow",
  "midnightPop",
  "candyRush",
  "arcadeSunset",
  "electricIce",
  "mint",
  "galaxy",
  "tropical",
  "fire",
  "dream",
  "limePop",
  "roseGold",
];

export const BANNER_BACKGROUND_COLORS = {
  streamGlow: ["#6d28d9", "#2563eb", "#06b6d4"],
  midnightPop: ["#0f172a", "#0369a1", "#22d3ee"],
  candyRush: ["#ec4899", "#8b5cf6", "#38bdf8"],
  arcadeSunset: ["#f97316", "#ec4899", "#7c3aed"],
  electricIce: ["#111827", "#7c3aed", "#22d3ee"],
  mint: ["#0f766e", "#14b8a6", "#67e8f9"],
  galaxy: ["#312e81", "#7e22ce", "#db2777"],
  tropical: ["#059669", "#06b6d4", "#facc15"],
  fire: ["#7f1d1d", "#ea580c", "#facc15"],
  dream: ["#818cf8", "#c084fc", "#f9a8d4"],
  limePop: ["#365314", "#65a30d", "#bef264"],
  roseGold: ["#9f1239", "#e11d48", "#fda4af"],
};

export function colorsForBackgroundPreset(preset) {
  if (preset === "transparent") return BANNER_BACKGROUND_COLORS.streamGlow;
  return BANNER_BACKGROUND_COLORS[preset];
}

function bannerStripHeight(style) {
  const text2 = style.carouselTextSize ?? 22;
  const label2 = 8 + text2 * 2.2;
  const meta = style.showGiftName || style.showCoinValue ? 4 + text2 * 0.66 * 1.05 : 0;
  return Math.ceil((style.carouselGiftSize ?? 96) + label2 + meta + 2 * 34);
}

export function bannerCanvasSize(style) {
  if (effectiveBannerLayout(style.layout) !== "vertical") {
    return { width: BANNER_CANVAS_WIDTH, height: bannerStripHeight(style) };
  }
  const height = BANNER_VERTICAL_HEIGHTS.includes(style.verticalHeight)
    ? style.verticalHeight
    : BANNER_VERTICAL_HEIGHTS[0];
  return { width: BANNER_CANVAS_WIDTH, height };
}

export function bannerNeedsCustomSize(style) {
  return (
    effectiveBannerLayout(style.layout) === "vertical" && bannerCanvasSize(style).height > BANNER_VERTICAL_HEIGHTS[0]
  );
}

export function bannerSourceSize(style) {
  return bannerNeedsCustomSize(style) ? bannerCanvasSize(style) : BANNER_SOURCE_SIZE;
}

export function formatLikeCount(count) {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  if (n < 1000) return String(n);
  const short = (value, unit) => {
    const rounded = value < 10 ? Math.floor(value * 10) / 10 : Math.floor(value);
    return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}${unit}`;
  };
  if (n < 1000000) return short(n / 1000, "K");
  if (n < 1000000000) return short(n / 1000000, "M");
  return short(Math.min(999, n / 1000000000), "B");
}

export function formatCoinValue(coins2) {
  return Math.max(0, Math.round(coins2)).toLocaleString("en-US");
}

export function splitVerticalCards(items2) {
  const leftCount = Math.ceil(items2.length / 2);
  return { left: items2.slice(0, leftCount), right: items2.slice(leftCount) };
}

export function verticalGeometry(style, count) {
  const { width, height } = bannerCanvasSize(style);
  const pad = 16;
  const columnWidth = Math.max(60, (width * Math.min(48, Math.max(15, style.verticalColumnWidth))) / 100);
  const rows = Math.max(1, Math.min(Math.max(1, style.verticalCardsPerSide), Math.ceil(Math.max(1, count) / 2)));
  const gap = Math.max(0, style.verticalGap);
  const cardHeight = Math.max(24, Math.min((height - pad * 2 - gap * (rows - 1)) / rows, columnWidth * 0.42));
  return { columnWidth, cardHeight, rows };
}

export function fitLabelPx(label2, width, base) {
  const text2 = label2.trim();
  if (!text2) return base;
  const em = 0.62;
  const longest = Math.max(...text2.split(/\s+/).map((word) => word.length));
  const byWord = width / Math.max(1, longest * em);
  return Math.max(8, Math.min(base, byWord));
}

export function verticalLabelInset(outlineWidth) {
  return Math.max(0, outlineWidth) * 1.6 + 2;
}
