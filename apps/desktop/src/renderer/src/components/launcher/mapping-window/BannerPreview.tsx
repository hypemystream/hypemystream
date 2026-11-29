import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { verticalGeometry, bannerCanvasSize } from "../../../../../shared/banner-v2/types";
import { BannerOverlayStageV2 } from "../../BannerOverlayStageV2";
import { previewStyle } from "./designs";

const STAGE_W = 1080;
const STAGE_H = 524;
function previewScale(design, style, w, h) {
  if (w <= 0 || h <= 0) return 0.25;
  if (design.layout === "vertical") {
    const { columnWidth, cardHeight } = verticalGeometry({ ...style, layout: "vertical", verticalHeight: 520 }, 2);
    return clamp(Math.min((w * 0.7) / columnWidth, (h * 0.6) / cardHeight), 0.3, 1);
  }
  const cardH = style.carouselGiftSize + 8 + style.carouselTextSize * 2.2;
  const cardW = Math.max(style.carouselGiftSize, Math.min(style.carouselTextCap, 180));
  return clamp(Math.min((h * 0.72) / cardH, (w * 0.62) / cardW), 0.3, 1);
}
function panTo(x2, y, scale, w, h, stageH = STAGE_H) {
  const sw = STAGE_W * scale;
  const sh = stageH * scale;
  const fit = (want, size2, view) => (size2 <= view ? (view - size2) / 2 : clamp(want, view - size2, 0));
  return { x: fit(w / 2 - x2, sw, w), y: fit(h / 2 - y, sh, h) };
}
function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

export function useReducedMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(query);
    const on2 = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on2);
    return () => mq.removeEventListener?.("change", on2);
  }, []);
  return reduced;
}

function cardSelector(design) {
  if (design.layout === "vertical") return ".bv2-obs-vcard";
  if (design.layout === "scenes") return ".bv2-obs-static-scene .bv2-obs-marquee-gift";
  return ".bv2-obs-marquee-set:first-child .bv2-obs-marquee-gift";
}

export function BannerPreview({ style, design, items: items2, focus, reducedMotion }) {
  const viewRef = useRef(null);
  const zoomRef = useRef(null);
  const [size2, setSize] = useState({ w: 0, h: 0 });
  const [pan, setPan] = useState(null);
  const scale = previewScale(design, style, size2.w, size2.h);
  const moving = design.layout === "carousel" && !reducedMotion;
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const read = () => {
      const w = view.clientWidth;
      const h = view.clientHeight;
      setSize((cur) => (cur.w === w && cur.h === h ? cur : { w, h }));
    };
    read();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(read);
    ro.observe(view);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const zoom = zoomRef.current;
    if (!zoom || size2.w === 0) return;
    const el = zoom.querySelectorAll(cardSelector(design))[focus];
    let x2 = (STAGE_W * scale) / 2;
    const stageH = bannerCanvasSize(previewStyle(style, design, reducedMotion)).height;
    let y = (stageH * scale) / 2;
    if (el) {
      const z = zoom.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      y = r.top - z.top + r.height / 2;
      if (!moving) x2 = r.left - z.left + r.width / 2;
    }
    const next = panTo(x2, y, scale, size2.w, size2.h, stageH);
    setPan((cur) => (cur && Math.abs(cur.x - next.x) < 0.5 && Math.abs(cur.y - next.y) < 0.5 ? cur : next));
  });
  return (
    <div ref={viewRef} className="qmw-bview">
      <div
        ref={zoomRef}
        className="qmw-bzoom"
        style={{
          width: STAGE_W * scale,
          transform: pan ? `translate(${pan.x}px, ${pan.y}px)` : undefined,
          visibility: pan ? undefined : "hidden",
        }}
      >
        <BannerOverlayStageV2 style={previewStyle(style, design, reducedMotion)} items={items2} still={reducedMotion} />
      </div>
    </div>
  );
}
