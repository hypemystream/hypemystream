/**
 * The stage's styles, scoped under `.mws-root` and injected with the component (the OBS page and the desktop preview
 * have no shared stylesheet pipeline). The Lucky-look designs read the `--lk-*` theme variables (see `luckyVars`);
 * the others read `--mws-*`. The background is always transparent. Glows are constant brightness and nothing
 * flashes; under `prefers-reduced-motion` (`.mws-reduced`) every transition and animation is off.
 */
export const MUTE_WHEEL_STAGE_CSS = `
.mws-root { position: relative; overflow: hidden; background: transparent; }
.mws-root.mws-obs { position: fixed; inset: 0; }
.mws-root.mws-preview { width: 100%; height: 100%; }
.mws-root *, .mws-root *::before, .mws-root *::after { box-sizing: border-box; }
.mws-canvas { position: absolute; left: 50%; top: 50%; transform-origin: 50% 50%; opacity: 0; transition: opacity 420ms ease; }
.mws-canvas.is-visible { opacity: 1; }
.mws-layer { position: absolute; inset: 0; opacity: 0; transform: scale(.9); transition: opacity 400ms ease, transform 450ms cubic-bezier(.2, 1.2, .4, 1); pointer-events: none; }
.mws-layer.is-on { opacity: 1; transform: none; }
.mws-timer-layer { display: flex; align-items: center; justify-content: center; }

/* ══ Lucky kit ══ */
.mws-root { font-family: var(--lk-body, var(--mws-font)); color: var(--lk-text, var(--mws-text)); }
.mws-root .lk-frame { border: 3px solid transparent; border-radius: var(--lk-r); background: linear-gradient(160deg, var(--lk-s1), var(--lk-s2)) padding-box, linear-gradient(135deg, var(--lk-fh) 0%, var(--lk-fb) 28%, var(--lk-fs) 58%, var(--lk-fh) 82%, var(--lk-fb) 100%) border-box; box-shadow: 0 0 0 2px var(--lk-ink), 0 10px 26px rgba(0, 0, 0, .45); }
.mws-root[data-finish="neon"] .lk-frame { box-shadow: 0 0 0 2px var(--lk-ink), 0 0 14px var(--lk-glow), 0 10px 26px rgba(0, 0, 0, .5); }
.mws-root[data-finish="chrome"] .lk-frame { box-shadow: 0 0 0 1.5px rgba(15, 23, 42, .35), 0 10px 26px rgba(15, 23, 42, .28); }
.mws-root .lk-pips { position: relative; }
.mws-root .lk-pips::after { content: ""; position: absolute; inset: 5px; pointer-events: none; border-radius: inherit; background: radial-gradient(circle at 5px 5px, var(--lk-pip) 2.4px, transparent 3px), radial-gradient(circle at calc(100% - 5px) 5px, var(--lk-pip) 2.4px, transparent 3px), radial-gradient(circle at 5px calc(100% - 5px), var(--lk-pip) 2.4px, transparent 3px), radial-gradient(circle at calc(100% - 5px) calc(100% - 5px), var(--lk-pip) 2.4px, transparent 3px); }
.mws-root .lk-plate { display: inline-flex; align-items: center; gap: 14px; max-width: 100%; padding: 9px 22px 7px; font-family: var(--lk-display); line-height: 1.1; color: var(--lk-text); white-space: nowrap; overflow: hidden; }
.mws-root .lk-plate::before, .mws-root .lk-plate::after { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--lk-pip); flex: none; }
.mws-root .lk-plate small { font: .5em/1 var(--lk-body); color: var(--lk-muted); letter-spacing: .08em; text-transform: uppercase; margin-left: -4px; }
.mws-root .lk-chip { display: inline-flex; align-items: center; gap: 7px; max-width: 90%; padding: 3px 12px 3px 3px; border-radius: 99px; background: linear-gradient(var(--lk-s1), var(--lk-s2)); border: 2px solid var(--lk-pip); font: 15px/1 var(--lk-body); color: var(--lk-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: 0 0 0 2px var(--lk-ink); }
.mws-root .lk-chip i { font-style: normal; flex: none; width: 22px; height: 22px; border-radius: 50%; background: var(--lk-win); color: var(--lk-ink); display: grid; place-items: center; font: 13px/1 var(--lk-display); }
.mws-root .lk-med { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 40% 35%, var(--lk-d0), var(--lk-d1)); border: 2px solid var(--lk-fb); color: var(--lk-eink); box-shadow: 0 0 0 1.5px var(--lk-ink); }
.mws-root .lk-med svg { width: 56%; height: 56%; }
.mws-root .lk-pop { animation: mwsPop 450ms cubic-bezier(.2, 1.6, .4, 1) both; }
@keyframes mwsPop { from { opacity: 0; transform: scale(.6); } }
.mws-root .lk-hot { box-shadow: 0 0 0 3px var(--lk-win), 0 0 22px var(--lk-winglow) !important; }
.mws-root .lk-raysbox { position: absolute; left: 50%; top: 50%; width: 360px; height: 360px; margin: -180px 0 0 -180px; opacity: 0; transition: opacity 400ms; pointer-events: none; }
.mws-root .landed .lk-raysbox { opacity: 1; }
.mws-root .lk-rays { position: absolute; inset: 0; border-radius: 50%; background: repeating-conic-gradient(var(--lk-winglow) 0 8deg, transparent 8deg 16deg); -webkit-mask-image: radial-gradient(circle, #000 22%, transparent 68%); mask-image: radial-gradient(circle, #000 22%, transparent 68%); animation: mwsSpin 16s linear infinite; }
@keyframes mwsSpin { to { transform: rotate(360deg); } }

/* cards: identical low-contrast backs (Lucky's photosafe rule), faces, and the flip */
.mws-root[data-pattern="sunburst"] { --lk-backimg: repeating-conic-gradient(from 0deg at 50% 50%, var(--lk-bink) 0 7deg, transparent 7deg 14deg), linear-gradient(160deg, var(--lk-b0), var(--lk-b1)); }
.mws-root[data-pattern="grid"] { --lk-backimg: repeating-linear-gradient(0deg, var(--lk-bink) 0 2px, transparent 2px 14px), repeating-linear-gradient(90deg, var(--lk-bink) 0 2px, transparent 2px 14px), linear-gradient(160deg, var(--lk-b0), var(--lk-b1)); }
.mws-root[data-pattern="frost"] { --lk-backimg: radial-gradient(circle at 30% 18%, rgba(255, 255, 255, .95), transparent 55%), repeating-linear-gradient(135deg, var(--lk-bink) 0 3px, transparent 3px 12px), linear-gradient(160deg, var(--lk-b0), var(--lk-b1)); }
.mws-root .lk-cardback { border: 3px solid transparent; border-radius: var(--lk-r); background: var(--lk-backimg) padding-box, linear-gradient(135deg, var(--lk-fh) 0%, var(--lk-fb) 28%, var(--lk-fs) 58%, var(--lk-fh) 82%, var(--lk-fb) 100%) border-box; box-shadow: 0 0 0 2px var(--lk-ink), 0 10px 22px rgba(0, 0, 0, .4); display: grid; place-items: center; }
.mws-root[data-finish="neon"] .lk-cardback { box-shadow: 0 0 0 2px var(--lk-ink), 0 0 12px var(--lk-glow); }
.mws-root .lk-cardback .lk-med { width: 42%; height: auto; aspect-ratio: 1; }
.mws-root .lk-face { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; padding: 0 6px; text-align: center; font-size: 34px; }
.mws-root .lk-face b { font-family: var(--lk-display); font-weight: 400; line-height: 1; color: var(--lk-text); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.mws-root .lk-face em { font: 11px/1 var(--lk-body); letter-spacing: .14em; text-transform: uppercase; padding: 4px 9px 3px; border-radius: 99px; border: 2px solid var(--lk-fb); background: rgba(0, 0, 0, .3); color: var(--lk-text); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.mws-root[data-finish="chrome"] .lk-face em { background: rgba(15, 23, 42, .06); }
.mws-root .lk-card { position: absolute; left: 50%; top: 50%; perspective: 900px; transition: opacity 350ms, transform 450ms cubic-bezier(.2, 1.3, .4, 1); }
.mws-root .lk-card-in { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform 600ms cubic-bezier(.3, 1.3, .5, 1); }
.mws-root .lk-card.flip .lk-card-in { transform: rotateY(180deg); }
.mws-root .lk-card-in > * { position: absolute; inset: 0; -webkit-backface-visibility: hidden; backface-visibility: hidden; }
.mws-root .lk-card-in > .lk-face { transform: rotateY(180deg); }

/* the Lucky time box */
.mws-root .lk-timer { display: grid; grid-template-columns: auto 1fr; grid-template-areas: "med tx" "bar bar"; align-items: center; gap: 10px 16px; padding: 16px 24px 18px 18px; min-width: 320px; max-width: 92%; }
.mws-root .lk-timer .lk-med { grid-area: med; width: 64px; height: 64px; }
.mws-root .lk-tx { grid-area: tx; display: flex; flex-direction: column; min-width: 0; }
.mws-root .lk-tlb { font: 15px/1 var(--lk-body); letter-spacing: .2em; text-transform: uppercase; color: var(--lk-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mws-root .lk-ttm { font: 58px/1 var(--lk-display); color: var(--lk-text); font-variant-numeric: tabular-nums; margin-top: 4px; white-space: nowrap; }
.mws-root .lk-ttm.is-word { margin-top: 0; }
.mws-root .lk-tbar { grid-area: bar; height: 12px; border-radius: 99px; background: rgba(0, 0, 0, .35); box-shadow: inset 0 0 0 2px var(--lk-ink); overflow: hidden; }
.mws-root[data-finish="chrome"] .lk-tbar { background: rgba(15, 23, 42, .12); }
.mws-root .lk-tbar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--lk-fs), var(--lk-fh) 50%, var(--lk-fb)); transform-origin: left center; transition: transform 150ms linear; }
.mws-root[data-finish="chrome"] .lk-tbar i { background: linear-gradient(90deg, #0284c7, #38bdf8); }
.mws-root .lk-timer.is-back .lk-med { background: radial-gradient(circle at 40% 35%, #34d399, #047857); color: #fff; }

/* Classic Wheel */
.mws-root .cw { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
.mws-root .cw-wheel { width: 440px; height: 440px; }
.mws-root .cw-svg { width: 100%; height: 100%; overflow: visible; display: block; filter: drop-shadow(0 14px 26px rgba(0, 0, 0, .45)); }
.mws-root[data-finish="neon"] .cw-svg { filter: drop-shadow(0 0 10px var(--lk-glow)) drop-shadow(0 14px 26px rgba(0, 0, 0, .5)); }
.mws-root .cw-ink { stroke: var(--lk-ink); }
.mws-root .cw-rim { fill: var(--lk-rim); stroke: var(--lk-ink); }
.mws-root .cw-slice { stroke: var(--lk-ink); stroke-opacity: .55; stroke-width: 2; }
.mws-root .cw-label { font-family: var(--lk-display); fill: var(--lk-segtext); stroke: var(--lk-segout); stroke-width: 5px; stroke-linejoin: round; paint-order: stroke; }
.mws-root .cw-win { fill: none; stroke: var(--lk-win); stroke-width: 6; stroke-linejoin: round; opacity: 0; transition: opacity 300ms; }
.mws-root .cw.landed .cw-win { opacity: 1; }
.mws-root .cw-stud { fill: var(--lk-pip); stroke: var(--lk-ink); stroke-width: 1.5; }
.mws-root .cw-hub { fill: var(--lk-hub); stroke: var(--lk-ink); }
.mws-root .cw-glyph { fill: var(--lk-eink); }
.mws-root .cw-pin { stroke: var(--lk-ink); stroke-linejoin: round; }
.mws-root .cw-gem { fill: var(--lk-accent); stroke: var(--lk-ink); }
.mws-root .cw-under { display: flex; flex-direction: column; align-items: center; gap: 8px; margin-top: -26px; position: relative; z-index: 2; max-width: 100%; }

/* Time Reel */
.mws-root .tr { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; }
.mws-root .tr-band { position: relative; width: 660px; height: 160px; }
.mws-root .tr-band::before, .mws-root .tr-band::after { content: ""; position: absolute; left: 0; right: 0; height: 5px; z-index: 2; background: linear-gradient(90deg, transparent, var(--lk-fb) 12%, var(--lk-fh) 50%, var(--lk-fb) 88%, transparent); box-shadow: 0 0 0 1.5px var(--lk-ink); }
.mws-root .tr-band::before { top: 0; }
.mws-root .tr-band::after { bottom: 0; }
.mws-root[data-finish="neon"] .tr-band::before, .mws-root[data-finish="neon"] .tr-band::after { box-shadow: 0 0 10px var(--lk-glow); }
.mws-root .tr-win { position: absolute; inset: 0; overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); }
.mws-root .tr-strip { position: absolute; top: 16px; left: 0; display: flex; gap: 14px; will-change: transform; }
.mws-root .tr-tile { flex: none; width: 116px; height: 128px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 0 6px; transition: opacity 300ms, transform 350ms cubic-bezier(.2, 1.6, .4, 1); }
.mws-root .tr-tile .lk-med { width: 40px; height: 40px; }
.mws-root .tr-tile b { font-family: var(--lk-display); font-weight: 400; line-height: 1; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.mws-root .tr.landed .tr-tile { opacity: .45; }
.mws-root .tr.landed .tr-tile.is-win { opacity: 1; transform: scale(1.08); }
.mws-root .tr-mk { position: absolute; left: 50%; width: 0; height: 0; margin-left: -13px; border: 13px solid transparent; z-index: 3; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .4)); }
.mws-root .tr-mk.top { top: -6px; border-top: 18px solid var(--lk-fb); }
.mws-root .tr-mk.bot { bottom: -6px; border-bottom: 18px solid var(--lk-fb); }

/* Time Stack */
.mws-root .ts { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; }
.mws-root .ts-col { position: relative; width: 380px; height: 340px; }
.mws-root .ts-col::before, .mws-root .ts-col::after { content: ""; position: absolute; top: 0; bottom: 0; width: 5px; z-index: 2; background: linear-gradient(180deg, transparent, var(--lk-fb) 12%, var(--lk-fh) 50%, var(--lk-fb) 88%, transparent); box-shadow: 0 0 0 1.5px var(--lk-ink); }
.mws-root .ts-col::before { left: 0; }
.mws-root .ts-col::after { right: 0; }
.mws-root[data-finish="neon"] .ts-col::before, .mws-root[data-finish="neon"] .ts-col::after { box-shadow: 0 0 10px var(--lk-glow); }
.mws-root .ts-win { position: absolute; inset: 0 14px; overflow: hidden; -webkit-mask-image: linear-gradient(180deg, transparent, #000 18%, #000 82%, transparent); mask-image: linear-gradient(180deg, transparent, #000 18%, #000 82%, transparent); }
.mws-root .ts-strip { position: absolute; left: 4px; right: 4px; top: 0; will-change: transform; }
.mws-root .ts-row { height: 58px; margin-bottom: 10px; display: flex; align-items: center; gap: 14px; padding: 0 14px; transition: opacity 300ms; }
.mws-root .ts-row .lk-med { width: 36px; height: 36px; }
.mws-root .ts-row b { font-family: var(--lk-display); font-weight: 400; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mws-root .ts.landed .ts-row { opacity: .4; }
.mws-root .ts.landed .ts-row.is-win { opacity: 1; }
.mws-root .ts-sel { position: absolute; left: 8px; right: 8px; top: 137px; height: 66px; border-radius: calc(var(--lk-r) + 4px); box-shadow: 0 0 0 3px var(--lk-win), 0 0 22px var(--lk-winglow); pointer-events: none; z-index: 3; }
.mws-root .ts-sel::before, .mws-root .ts-sel::after { content: ""; position: absolute; top: 50%; margin-top: -12px; border: 12px solid transparent; }
.mws-root .ts-sel::before { left: -16px; border-left: 16px solid var(--lk-win); }
.mws-root .ts-sel::after { right: -16px; border-right: 16px solid var(--lk-win); }

/* Orbit */
.mws-root .ob { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }
.mws-root .ob-ring { position: relative; width: 480px; height: 480px; flex: none; }
.mws-root .ob-ring::before { content: ""; position: absolute; inset: 40px; border-radius: 50%; background: radial-gradient(circle, var(--lk-glow), transparent 70%); opacity: .5; }
.mws-root .ob-b { position: absolute; border-radius: 50% !important; display: grid; place-items: center; padding: 0 6px; text-align: center; font-family: var(--lk-display); line-height: 1; transform: translate(-50%, -50%); transition: opacity 300ms, transform 350ms cubic-bezier(.2, 1.6, .4, 1); }
.mws-root .ob-b span { white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.mws-root .ob-b.on { transform: translate(-50%, -50%) scale(1.12); }
.mws-root .ob.landed .ob-b { opacity: .45; }
.mws-root .ob.landed .ob-b.on { opacity: 1; transform: translate(-50%, -50%) scale(1.18); }
.mws-root .ob-c { position: absolute; left: 50%; top: 50%; width: 170px; height: 170px; transform: translate(-50%, -50%); border-radius: 50% !important; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 0 12px; }
.mws-root .ob-c b { font-family: var(--lk-display); font-weight: 400; line-height: 1; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.mws-root .ob-c i { font: 12px/1 var(--lk-body); font-style: normal; letter-spacing: .16em; text-transform: uppercase; color: var(--lk-muted); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }

/* Card Pick / Mystery Tiles / Card Fan */
.mws-root .cp, .mws-root .mt, .mws-root .cf { position: absolute; inset: 0; }
.mws-root .cp-table { position: absolute; left: 0; right: 0; top: 70px; height: 320px; }
.mws-root .cp-card { width: 132px; height: 186px; margin: -93px 0 0 -66px; }
.mws-root .cp-under, .mws-root .mt-under, .mws-root .cf-under { position: absolute; left: 0; right: 0; bottom: 30px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.mws-root .mt-grid { position: absolute; left: 0; right: 0; top: 50px; height: 440px; }
.mws-root .mt-tile { transition: opacity 350ms, transform 300ms cubic-bezier(.2, 1.6, .4, 1); }
.mws-root .mt-tile .lk-face { font-size: 28px; }
.mws-root .mt-tile .lk-face .lk-med { width: 36px; height: 36px; }
.mws-root .mt .lk-raysbox { width: 300px; height: 300px; margin: -150px 0 0 -150px; }
.mws-root .cf-hand { position: absolute; left: 0; right: 0; top: 110px; height: 300px; }
.mws-root .cf-card { width: 118px; height: 168px; margin: -84px 0 0 -59px; transform-origin: 50% 130%; }
.mws-root .cf-card .lk-face { font-size: 30px; }
.mws-root .cf-card.flip .lk-card-in { transition-delay: 180ms; }
.mws-root .cf .lk-raysbox { top: calc(50% - 34px); }
.mws-root .cf-gem { position: absolute; left: 50%; top: 50%; width: 20px; height: 20px; margin: -10px 0 0 -10px; background: linear-gradient(135deg, var(--lk-fh), var(--lk-accent)); border: 2px solid var(--lk-ink); box-shadow: 0 0 12px var(--lk-glow); z-index: 40; transition: transform 70ms linear, opacity 300ms; }
.mws-root .cf.landed .cf-gem { opacity: 0; }

/* ══ Prime Time ══ */
.mws-root .pt { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
.mws-root .pt-wheel { position: relative; width: 340px; height: 340px; }
.mws-root .pt-svg { width: 100%; height: 100%; display: block; overflow: visible; filter: drop-shadow(0 16px 30px rgba(0, 0, 0, .55)); }
.mws-root .pt-label { font-family: var(--mws-show); fill: #fff; stroke: #2b1600; stroke-width: 5px; paint-order: stroke; letter-spacing: .02em; }
.mws-root .pt-peg { fill: #ffe9a8; stroke: #7a4b00; stroke-width: 1.5; }
.mws-root .pt-bulb { fill: #fff4cf; animation: mwsChase 1.2s ease-in-out infinite; }
.mws-root .pt-bulb.even { animation-delay: -.6s; }
@keyframes mwsChase { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
.mws-root .pt.landed .pt-bulb { animation: none; opacity: 1; }
.mws-root .pt-win { fill: rgba(255, 255, 255, .22); stroke: #fff; stroke-width: 6; stroke-linejoin: round; opacity: 0; transition: opacity 300ms; }
.mws-root .pt.landed .pt-win { opacity: 1; }
.mws-root .pt-hubicon { fill: none; stroke: #ffd966; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.mws-root .pt-burst { position: absolute; left: 50%; top: 50%; width: 320px; height: 320px; transform: translate(-50%, -50%) scale(.2); opacity: 0; pointer-events: none; transition: transform 450ms cubic-bezier(.2, 1.6, .4, 1), opacity 250ms; }
.mws-root .pt-burst.on { transform: translate(-50%, -50%) scale(1); opacity: 1; }
.mws-root .pt-rays { position: absolute; inset: 0; border-radius: 50%; background: repeating-conic-gradient(rgba(255, 214, 90, .9) 0 10deg, transparent 10deg 20deg); -webkit-mask-image: radial-gradient(circle, #000 30%, transparent 70%); mask-image: radial-gradient(circle, #000 30%, transparent 70%); animation: mwsSpin 8s linear infinite; }
.mws-root .pt-burst.cool .pt-rays { background: repeating-conic-gradient(rgba(120, 255, 214, .85) 0 10deg, transparent 10deg 20deg); }
.mws-root .pt-res { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.mws-root .pt-res b { font-family: var(--mws-show); font-weight: 400; line-height: .9; color: #fff; -webkit-text-stroke: 5px #c1121f; paint-order: stroke fill; text-shadow: 0 6px 0 #7a0710, 0 10px 24px rgba(0, 0, 0, .6); white-space: nowrap; }
.mws-root .pt-burst.cool .pt-res b { -webkit-text-stroke-color: #0b7a5a; text-shadow: 0 6px 0 #064e3b, 0 10px 24px rgba(0, 0, 0, .6); }
.mws-root .pt-res span { font: 30px/1 var(--mws-show); color: #ffd23f; -webkit-text-stroke: 3px #2b1600; paint-order: stroke fill; transform: rotate(-4deg); margin-top: 4px; white-space: nowrap; text-transform: uppercase; }
.mws-root .pt-ribbon { position: relative; max-width: 96%; overflow: hidden; text-overflow: ellipsis; background: linear-gradient(#ff4d5e, #c1121f); border: 3px solid #ffd966; border-radius: 8px; padding: 6px 26px 3px; font: 27px/1 var(--mws-show); color: #fff; letter-spacing: .04em; text-transform: uppercase; text-shadow: 0 3px 0 #7a0710; box-shadow: 0 8px 20px rgba(0, 0, 0, .45); margin-top: -14px; z-index: 2; white-space: nowrap; }
.mws-root .pt-ribbon.demute { background: linear-gradient(#2ec4b6, #0b7a5a); text-shadow: 0 3px 0 #064e3b; }
.mws-root .pt-viewer { font: 600 14px/1.3 Inter, "Segoe UI", system-ui, sans-serif; color: #f0e6ff; text-shadow: 0 1px 4px rgba(0, 0, 0, .8); min-height: 18px; max-width: 90%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mws-root .pt-tbox { position: relative; min-width: 320px; max-width: 92%; padding: 22px 36px 24px; border-radius: 20px; background: linear-gradient(#ff4d5e, #a50f1c); border: 7px solid #f2b705; box-shadow: 0 0 0 3px #2b1600, 0 14px 30px rgba(0, 0, 0, .5); text-align: center; }
.mws-root .pt-tbox::before, .mws-root .pt-tbox::after { content: ""; position: absolute; left: 14px; right: 14px; height: 8px; background: radial-gradient(circle, #fff4cf 3.2px, transparent 3.8px) 0 50% / 22px 8px repeat-x; }
.mws-root .pt-tbox::before { top: -8px; }
.mws-root .pt-tbox::after { bottom: -8px; }
.mws-root .pt-tlb { display: block; font: 24px/1 var(--mws-show); color: #ffd23f; -webkit-text-stroke: 2.5px #2b1600; paint-order: stroke fill; letter-spacing: .08em; text-transform: uppercase; }
.mws-root .pt-ttm { display: block; font: 84px/1 var(--mws-show); color: #fff; -webkit-text-stroke: 6px #7a0710; paint-order: stroke fill; text-shadow: 0 6px 0 #5a0510; margin-top: 8px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.mws-root .pt-tbar { display: block; height: 14px; border-radius: 99px; background: rgba(0, 0, 0, .35); margin-top: 12px; overflow: hidden; box-shadow: inset 0 0 0 2px #2b1600; }
.mws-root .pt-tbar i { display: block; height: 100%; background: linear-gradient(90deg, #fff1b8, #f2b705); transform-origin: left; transition: transform 150ms linear; }
.mws-root .pt-tbox.ok { background: linear-gradient(#3ddc84, #15803d); }
.mws-root .pt-tbox.ok .pt-tlb { display: none; }
.mws-root .pt-tbox.ok .pt-ttm { -webkit-text-stroke-color: #0b5a2a; text-shadow: 0 6px 0 #064e3b; margin-top: 0; }

/* ══ Sticker Bomb ══ */
.mws-root .sb { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; font-family: var(--mws-show); }
.mws-root .sb-head { display: flex; align-items: center; gap: 10px; max-width: 96%; }
.mws-root .sb-stk { border: 4px solid #111; box-shadow: 5px 5px 0 #111; border-radius: 16px; }
.mws-root .sb-title { background: #ffd23f; padding: 6px 16px 2px; font-size: 34px; line-height: 1; color: #111; transform: rotate(-3deg); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mws-root .sb-title.demute { background: #3bceac; }
.mws-root .sb-who { background: #fff; padding: 5px 11px; font: 700 15px/1.2 Inter, "Segoe UI", system-ui, sans-serif; color: #111; transform: rotate(2deg); border-radius: 99px; white-space: nowrap; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
.mws-root .sb-rail { position: relative; width: 500px; height: 156px; }
.mws-root .sb-win { position: absolute; inset: 0; overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); }
.mws-root .sb-strip { position: absolute; top: 24px; left: 0; display: flex; gap: 16px; will-change: transform; }
.mws-root .sb-card { flex: none; width: 106px; height: 106px; display: flex; align-items: center; justify-content: center; padding: 0 6px; line-height: 1; white-space: nowrap; overflow: hidden; transition: transform 350ms cubic-bezier(.2, 1.8, .4, 1); }
.mws-root .sb-card:nth-child(odd) { transform: rotate(-3deg); }
.mws-root .sb-card:nth-child(even) { transform: rotate(3deg); }
.mws-root .sb-card.win { transform: scale(1.28) rotate(-6deg); z-index: 3; position: relative; }
.mws-root .sb-arrow { position: absolute; left: 50%; top: -12px; margin-left: -20px; width: 40px; height: 36px; z-index: 4; filter: drop-shadow(3px 3px 0 #111); }
.mws-root .sb-stamp { position: absolute; left: 50%; top: 50%; z-index: 6; max-width: 110%; line-height: 1; color: #ff2d55; border: 6px solid #ff2d55; border-radius: 12px; padding: 8px 14px 2px; background: rgba(255, 255, 255, .92); transform: translate(-50%, -50%) rotate(-12deg) scale(2.4); opacity: 0; pointer-events: none; white-space: nowrap; text-transform: uppercase; transition: transform 280ms cubic-bezier(.5, 0, .6, 1.6), opacity 150ms; }
.mws-root .sb-stamp.on { transform: translate(-50%, -50%) rotate(-12deg) scale(1); opacity: 1; }
.mws-root .sb-stamp.ok { color: #16a34a; border-color: #16a34a; }
.mws-root .sb-stamp.safe { color: #2563eb; border-color: #2563eb; }
.mws-root .sb-count { display: flex; align-items: center; gap: 12px; background: #fff; padding: 10px 16px; width: 420px; max-width: 94%; transform: rotate(-2deg) scale(1.2); font-family: var(--mws-show); }
.mws-root .sb-count.ok { background: #b9f5c9; }
.mws-root .sb-ic { flex: none; width: 34px; height: 34px; color: #111; }
.mws-root .sb-ic svg { width: 100%; height: 100%; }
.mws-root .sb-tm { font-size: 36px; line-height: 1; color: #111; min-width: 90px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-transform: uppercase; }
.mws-root .sb-bar { flex: 1; height: 22px; border: 3px solid #111; border-radius: 99px; overflow: hidden; background: #eee; }
.mws-root .sb-bar i { display: block; height: 100%; background: repeating-linear-gradient(-45deg, #ff2d55 0 10px, #ff5d7a 10px 20px); transform-origin: left; transition: transform 150ms linear; }

/* ══ Mini Pill ══ */
.mws-root .mp { position: absolute; left: 0; right: 0; top: 50%; height: 84px; margin-top: -42px; border-radius: var(--mws-radius); background: var(--mws-panel); border: 1px solid var(--mws-panel-edge); display: flex; align-items: center; gap: 14px; padding: 0 12px; box-shadow: 0 8px 24px rgba(0, 0, 0, .35); font-family: var(--mws-font); color: var(--mws-text); --mp-ring: var(--mws-accent); }
.mws-root .mp.demute { --mp-ring: #2dd4bf; }
.mws-root .mp.ok { --mp-ring: #22c55e; }
.mws-root .mp-ic { position: relative; width: 62px; height: 62px; flex: none; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--mp-ring) calc(var(--mp-p, 1) * 360deg), var(--mws-track) 0); }
.mws-root .mp-ic::before { content: ""; position: absolute; inset: 5px; border-radius: 50%; background: #16161f; }
.mws-root .mp-ic svg { position: relative; width: 30px; height: 30px; color: var(--mp-ring); }
.mws-root .mp-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; }
.mws-root .mp-lb { font-size: 12px; font-weight: 800; line-height: 1.1; min-height: 13px; letter-spacing: .2em; text-transform: uppercase; color: var(--mp-ring); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mws-root .mp-tk { position: relative; display: block; height: 40px; overflow: hidden; margin-top: 3px; }
.mws-root .mp-strip { position: absolute; left: 0; right: 0; top: 0; will-change: transform; }
.mws-root .mp-row { display: block; height: 40px; font-size: 36px; font-weight: 800; line-height: 40px; font-variant-numeric: tabular-nums; letter-spacing: -.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mws-root .mp-who { flex: none; max-width: 130px; padding-right: 12px; font-size: 15px; font-weight: 700; color: var(--mws-text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* reduced motion: the result just appears */
.mws-root .is-choosing .tr-strip, .mws-root .is-choosing .ts-strip, .mws-root .is-choosing .sb-strip, .mws-root .is-choosing .mp-strip { opacity: .4; }
.mws-reduced .mws-canvas, .mws-reduced .mws-canvas * { transition: none !important; animation: none !important; }
@media (prefers-reduced-motion: reduce) { .mws-canvas, .mws-canvas * { transition: none !important; animation: none !important; } }
`;
