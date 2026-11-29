/**
 * The coin jar's styles. House rules as the other overlays: no color-mix() (OBS's older Chromium), no flashing,
 * reduced motion respected, and `.is-still` for thumbnails.
 */
export const COIN_JAR_CSS = `
.hmscj {
  position: relative;
  overflow: hidden;
  font-family: var(--hmscj-font, "Baloo 2", "Nunito", "Segoe UI", system-ui, sans-serif);
  user-select: none;
}
.hmscj-body,
.hmscj-art,
.hmscj-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.hmscj-body { transform-origin: 50% 92%; }
.hmscj-fx { pointer-events: none; }

/* The glass's slow sheen, and its sweep when the jar fills. */
.hmscj-sheen rect { transform-box: fill-box; animation: hmscj-sheen 7s ease-in-out infinite; }
@keyframes hmscj-sheen {
  0%, 70% { transform: translateX(-120px) skewX(-14deg); opacity: 0; }
  78% { opacity: 1; }
  100% { transform: translateX(560px) skewX(-14deg); opacity: 0; }
}
.hmscj.is-full .hmscj-sheen rect { animation: hmscj-sheen-full 900ms ease-out 1; }
@keyframes hmscj-sheen-full {
  from { transform: translateX(-120px) skewX(-14deg); opacity: 1; }
  to { transform: translateX(560px) skewX(-14deg); opacity: 0; }
}


.hmscj.is-still *,
.hmscj.is-still .hmscj-body { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  .hmscj *, .hmscj .hmscj-body { animation: none !important; transition: none !important; }
}
`;
