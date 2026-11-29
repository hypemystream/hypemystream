import { DEFAULT_BANNER_STYLE, bannerSceneSize } from "../../../../../shared/banner-v2/state";
import { effectiveBannerLayout } from "../../../../../shared/banner-v2/types";

export const BANNER_DESIGNS = [
  { id: "scenes", layout: "scenes", boxDesign: null },
  { id: "carousel", layout: "carousel", boxDesign: null },
  { id: "vertical", layout: "vertical", boxDesign: null },
];

export const LAYOUT_NAMES = {
  scenes: "Scenes",
  carousel: "Carousel",
  vertical: "Vertical",
};

export const BOX_DESIGN_NAMES = {
  boxes2: "Glossy soft",
  boxes3: "Layered shine",
  boxes4: "Bright rim",
  boxes5: "Deep glass",
  boxes6: "Rounded glow",
};

export function fullStyle(style) {
  return { ...DEFAULT_BANNER_STYLE, ...(style ?? {}) };
}

export function designIndexOf(style) {
  const layout = effectiveBannerLayout(style.layout);
  const i = BANNER_DESIGNS.findIndex((d) => d.layout === layout);
  return i >= 0 ? i : 0;
}

export function stepDesign(index, dir) {
  const n = BANNER_DESIGNS.length;
  return (((index + dir) % n) + n) % n;
}

export function previewStyle(style, design, reducedMotion) {
  return {
    ...style,
    layout: design.layout,
    boxDesign: design.boxDesign ?? style.boxDesign,
    backgroundMotion: reducedMotion ? false : style.backgroundMotion,
    // The rail pans over a short canvas: Vertical is drawn at its short (sides) height there.
    ...(design.layout === "vertical" ? { verticalHeight: 520 } : {}),
  };
}

export function previewContext({ items: items2, draft, ownId, order }) {
  const others = items2.filter((c) => c.id !== ownId && c.showOnBanner);
  const stored = ownId ? items2.findIndex((c) => c.id === ownId) : -1;
  let at;
  if (stored >= 0) {
    at = items2.slice(0, stored).filter((c) => c.id !== ownId && c.showOnBanner).length;
  } else if (ownId && order.includes(ownId)) {
    const above = order.slice(0, order.indexOf(ownId));
    let after = -1;
    for (let i = above.length - 1; i >= 0 && after < 0; i--) after = others.findIndex((c) => c.id === above[i]);
    at = after + 1;
  } else {
    at = others.length;
  }
  return { list: [...others.slice(0, at), draft, ...others.slice(at)], index: at };
}

export function previewItems(list, index, design, style) {
  if (design.layout === "carousel") {
    const from2 = Math.max(0, index - 2);
    return { items: list.slice(from2, index + 3), focus: index - from2 };
  }
  const size2 = Math.max(1, bannerSceneSize({ ...style, layout: design.layout }));
  const from = Math.floor(index / size2) * size2;
  return { items: list.slice(from, from + size2), focus: index - from };
}
