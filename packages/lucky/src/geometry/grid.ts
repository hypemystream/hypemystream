import { LUCKY_DECK_MAX_CARDS, LUCKY_MIN_TEXT_PX, type LuckyCardDesign } from "../constants";
import { LUCKY_LABEL_SIDE_PAD_EM, type LuckyLabelBox, type LuckyLabelFit, fitLuckyLabel } from "./text";

/**
 * Card geometry on the 1080 stage. Cards keep the owner's 5:7 ratio. The Card-Game's 4-column rule for N > 6
 * is dropped: at phone scale 12 cards cannot hold 32 px labels, so the Spotlight grid is at most 3 × 3.
 *
 * `padX` / `padY` / `border` are the face's CSS box: LUCKY_STAGE_CSS writes them into the .lucky-face rules,
 * so the label fit measures the same box the stage renders.
 */

export const LUCKY_CARD_GEOMETRY = {
  spotlight: {
    width: 228,
    height: 320,
    gapX: 24,
    gapY: 20,
    padX: 16,
    padY: 20,
    border: 4,
    labelMaxPx: 40,
    labelMinPx: LUCKY_MIN_TEXT_PX,
    labelMaxLines: 3,
  },
  topcard: {
    width: 300,
    height: 420,
    padX: 22,
    padY: 28,
    border: 5,
    labelMaxPx: 56,
    labelMinPx: 40,
    labelMaxLines: 3,
  },
  /** The square face of the `tiles` design (CardFace variant "tile"). */
  tile: {
    width: 200,
    height: 200,
    padX: 12,
    padY: 14,
    border: 4,
    labelMaxPx: 38,
    labelMinPx: LUCKY_MIN_TEXT_PX,
    labelMaxLines: 3,
  },
  /** The Spotlight winner moves to the stage centre at this scale during the reveal. */
  winnerScale: 1.3,
  stageCenterX: 540,
  stageCenterY: 540,
} as const;

export type LuckyGridSlot = { slot: number; row: number; col: number; x: number; y: number };

export type LuckyGrid = {
  count: number;
  cols: number;
  rows: number;
  /** Card centres on the stage, in slot order (row-major; a short last row is centred). */
  slots: LuckyGridSlot[];
  width: number;
  height: number;
};

/** N ≤ 4 → 2 columns (1 for a single card), else 3; at most 3 rows and 9 cards. */
export function gridFor(count: number): LuckyGrid {
  const g = LUCKY_CARD_GEOMETRY.spotlight;
  const n = Math.max(0, Math.min(LUCKY_DECK_MAX_CARDS.spotlight, Math.floor(count)));
  if (n === 0) return { count: 0, cols: 0, rows: 0, slots: [], width: 0, height: 0 };
  const cols = Math.min(n, n <= 4 ? 2 : 3);
  const rows = Math.ceil(n / cols);
  const width = cols * g.width + (cols - 1) * g.gapX;
  const height = rows * g.height + (rows - 1) * g.gapY;
  const left = LUCKY_CARD_GEOMETRY.stageCenterX - width / 2;
  const top = LUCKY_CARD_GEOMETRY.stageCenterY - height / 2;
  const slots: LuckyGridSlot[] = [];
  for (let slot = 0; slot < n; slot++) {
    const row = Math.floor(slot / cols);
    const col = slot % cols;
    const inRow = Math.min(cols, n - row * cols);
    const rowOffset = ((cols - inRow) * (g.width + g.gapX)) / 2;
    slots.push({
      slot,
      row,
      col,
      x: left + rowOffset + col * (g.width + g.gapX) + g.width / 2,
      y: top + row * (g.height + g.gapY) + g.height / 2,
    });
  }
  return { count: n, cols, rows, slots, width, height };
}

/**
 * The Spotlight selector's closed loop. Every slot appears exactly once, so laps never ping-pong on the end
 * cards, and every glide (the closing one included) moves to a neighbouring card, so the selector keeps an
 * even speed:
 * - up to 2 rows: a boustrophedon (row 0 left → right, row 1 right → left), closed by the short glide from
 *   the last slot back up to slot 0;
 * - 3 rows (7-9 cards): top row left → right, down the right end of the full middle row, bottom row
 *   right → left, then the rest of the middle row left → right, closed by one diagonal glide to slot 0. A
 *   plain boustrophedon would end in the far bottom corner and close with a glide across the whole grid.
 */
export function loopPath(grid: Pick<LuckyGrid, "count" | "cols" | "rows">): number[] {
  const rowSlots = (row: number): number[] => {
    const slots: number[] = [];
    for (let col = 0; col < grid.cols; col++) {
      const slot = row * grid.cols + col;
      if (slot < grid.count) slots.push(slot);
    }
    return slots;
  };
  if (grid.rows === 3 && grid.cols >= 2) {
    const middle = rowSlots(1);
    return [...rowSlots(0), ...middle.slice(-1), ...rowSlots(2).reverse(), ...middle.slice(0, -1)];
  }
  const order: number[] = [];
  for (let row = 0; row < grid.rows; row++) {
    const slots = rowSlots(row);
    if (row % 2 === 1) slots.reverse();
    order.push(...slots);
  }
  return order;
}

/**
 * A framed face's label box: the width inside its border and side padding, less the label's own 0.12em side
 * padding (.lucky-face__label). `heightPx` defaults to 55% of the face.
 */
export function luckyFaceLabelBox(
  face: {
    width: number;
    height: number;
    padX: number;
    border: number;
    labelMaxPx: number;
    labelMinPx: number;
    labelMaxLines: number;
  },
  heightPx: number = face.height * 0.55,
): LuckyLabelBox {
  return {
    widthPx: face.width - 2 * (face.padX + face.border),
    insetEm: 2 * LUCKY_LABEL_SIDE_PAD_EM,
    maxLines: face.labelMaxLines,
    maxPx: face.labelMaxPx,
    minPx: face.labelMinPx,
    heightPx,
  };
}

/** The card faces with a geometry of their own (the Fan uses the Spotlight card). */
export type LuckyCardFaceKind = "spotlight" | "topcard" | "tile";

/** The face a card design draws its cards with. */
export function luckyCardFaceKind(design: LuckyCardDesign): LuckyCardFaceKind {
  if (design === "topcard") return "topcard";
  if (design === "tiles") return "tile";
  return "spotlight";
}

/** Card label fit: Spotlight (and Fan) 40 → 32 px over 3 lines; Top Card 56 → 40 px; tiles 38 → 32 px. */
export function fitCardLabel(label: string, design: LuckyCardDesign | LuckyCardFaceKind): LuckyLabelFit {
  const face = design === "tile" ? "tile" : luckyCardFaceKind(design as LuckyCardDesign);
  return fitLuckyLabel(label, luckyFaceLabelBox(LUCKY_CARD_GEOMETRY[face]));
}
