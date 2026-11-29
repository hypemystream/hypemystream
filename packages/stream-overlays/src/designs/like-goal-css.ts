/**
 * The like goal designs' stylesheet as a string, injected with an inline `<style>` (StreamOverlayStyles): the desktop
 * renderer's CSP allows inline styles and Next needs no global-CSS import for a workspace package (the @hms/lucky
 * stage's pattern). Every rule is under `.hmslg`, so it never touches the page it is drawn in.
 *
 * Em-based: the root's font size (the overlay's S / M / L / XL, or a thumbnail's own size) scales the whole design.
 * OBS's browser (CEF) is an older Chromium, so no `color-mix()`: glow colours arrive pre-mixed as variables
 * (`--hmslg-c1a`, `--hmslg-c2a`). Motion is gentle and never flashes: Glow's sheen is a slow 3.8 s translate, the
 * goal-reached effects are a soft glow, a small bounce or slow confetti, and prefers-reduced-motion turns all of it off.
 */
export const LIKE_GOAL_CSS = `
.hmslg{--hmslg-p:0%;--hmslg-pn:0;position:relative;display:inline-block;color:var(--hmslg-tc,#fff);font-family:var(--hmslg-font,system-ui,sans-serif);line-height:1.15;font-variant-numeric:tabular-nums;white-space:nowrap;box-sizing:border-box;text-align:left}
.hmslg *,.hmslg *::before,.hmslg *::after{box-sizing:border-box}
.hmslg .hmslg-t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700}
.hmslg.is-display .hmslg-t{font-weight:400;letter-spacing:.02em}
.hmslg .hmslg-fl{background:linear-gradient(90deg,var(--hmslg-c1),var(--hmslg-c2));transition:width .6s ease-out}

.hmslg--text .hmslg-t{display:block;font-size:1.3em;font-weight:800;letter-spacing:-.005em;-webkit-text-stroke:.09em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}
.hmslg--text.is-display .hmslg-t{font-weight:400;letter-spacing:.02em}

.hmslg--line{width:calc(17em * var(--hmslg-wx,1))}
.hmslg--line .hmslg-top{display:flex;align-items:baseline;gap:.6em;margin-bottom:.38em}
.hmslg--line .hmslg-t{font-size:1em;text-shadow:0 1px .25em rgba(0,0,0,.8);min-width:0}
.hmslg--line .hmslg-pc{margin-left:auto;font-size:.85em;font-weight:600;opacity:.88;text-shadow:0 1px .25em rgba(0,0,0,.8)}
.hmslg--line .hmslg-tr{height:.3em;border-radius:1em;background:rgba(255,255,255,.24);overflow:hidden;box-shadow:0 1px .4em rgba(0,0,0,.4)}
.hmslg--line .hmslg-fl{height:100%;width:var(--hmslg-p);border-radius:1em}

.hmslg--pill{width:calc(18em * var(--hmslg-wx,1));height:2.35em;border-radius:999px;background:rgba(12,12,16,.78);box-shadow:inset 0 0 0 .09em rgba(255,255,255,.2),0 .3em 1em -.3em rgba(0,0,0,.6)}
.hmslg--pill .hmslg-fl{position:absolute;left:.22em;top:.22em;bottom:.22em;width:calc((100% - .44em) * var(--hmslg-pn));border-radius:999px}
.hmslg--pill .hmslg-t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 .9em;font-size:.95em;text-shadow:0 1px .2em rgba(0,0,0,.6)}

.hmslg--card{width:calc(16.5em * var(--hmslg-wx,1));padding:.8em .9em .75em;border-radius:.85em;background:rgba(15,16,20,.9);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 .6em 1.6em -.6em rgba(0,0,0,.7)}
.hmslg--card .hmslg-top{display:flex;align-items:center;gap:.55em;margin-bottom:.6em;min-width:0}
.hmslg--card .hmslg-hc{width:1.75em;height:1.75em;border-radius:.55em;display:grid;place-items:center;background:linear-gradient(145deg,var(--hmslg-c1),var(--hmslg-c2));flex:none}
.hmslg--card .hmslg-hc svg{width:1em;height:1em;fill:#fff}
.hmslg--card .hmslg-t{font-size:.95em;min-width:0}
.hmslg--card .hmslg-tr{height:.55em;border-radius:1em;background:rgba(255,255,255,.12);overflow:hidden}
.hmslg--card .hmslg-fl{height:100%;width:var(--hmslg-p);border-radius:1em}
.hmslg--card .hmslg-ft{display:flex;justify-content:space-between;gap:1em;margin-top:.5em;font-size:.75em;font-weight:600;opacity:.8}

.hmslg--arcade{width:calc(18em * var(--hmslg-wx,1))}
.hmslg--arcade .hmslg-t{display:block;font-size:1.15em;letter-spacing:.02em;margin-bottom:.32em;-webkit-text-stroke:.12em #140c06;paint-order:stroke fill;text-shadow:0 .1em 0 #140c06}
.hmslg--arcade .hmslg-tr{display:grid;grid-template-columns:repeat(12,1fr);gap:.18em;padding:.22em;border-radius:.5em;background:#140c06;box-shadow:0 .14em 0 rgba(0,0,0,.5)}
.hmslg--arcade .hmslg-tr i{display:block;height:.85em;border-radius:.2em;background:rgba(255,255,255,.12)}
.hmslg--arcade .hmslg-tr i.is-on{background:linear-gradient(180deg,var(--hmslg-c2),var(--hmslg-c1));box-shadow:inset 0 .12em 0 rgba(255,255,255,.4)}

.hmslg--glow{display:inline-flex;align-items:center;gap:.65em;width:calc(19.5em * var(--hmslg-wx,1));padding:.45em .9em .45em .45em;border-radius:999px;border:.1em solid transparent;
  background:linear-gradient(180deg,rgba(28,18,30,.9),rgba(16,12,20,.92)) padding-box,linear-gradient(90deg,var(--hmslg-c1),var(--hmslg-c2)) border-box;
  box-shadow:0 0 1.4em -.2em var(--hmslg-c1a),0 .5em 1.4em -.5em rgba(0,0,0,.7)}
.hmslg--glow .hmslg-orb{position:relative;width:2.5em;height:2.5em;border-radius:999px;display:grid;place-items:center;flex:none;
  background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.5),transparent 45%),linear-gradient(145deg,var(--hmslg-c1),var(--hmslg-c2));
  box-shadow:0 0 1em var(--hmslg-c1a),inset 0 -.15em .3em rgba(0,0,0,.25)}
.hmslg--glow .hmslg-orb svg{width:1.25em;height:1.25em;fill:#fff;filter:drop-shadow(0 .05em .1em rgba(0,0,0,.35))}
.hmslg--glow .hmslg-mn{flex:1;min-width:0}
.hmslg--glow .hmslg-top{display:flex;align-items:baseline;gap:.5em;margin-bottom:.3em;min-width:0}
.hmslg--glow .hmslg-t{font-size:1em;text-shadow:0 1px .3em rgba(0,0,0,.6);min-width:0}
.hmslg--glow.is-display .hmslg-t{-webkit-text-stroke:.07em rgba(10,8,12,.7);paint-order:stroke fill}
.hmslg--glow .hmslg-pc{margin-left:auto;font-size:.8em;font-weight:700;color:var(--hmslg-c2l)}
.hmslg--glow .hmslg-tr{position:relative;height:.62em;border-radius:1em;background:rgba(255,255,255,.12);overflow:hidden}
.hmslg--glow .hmslg-fl{position:relative;height:100%;width:var(--hmslg-p);border-radius:1em;overflow:hidden;box-shadow:0 0 .7em var(--hmslg-c2a)}
.hmslg--glow .hmslg-fl::after{content:"";position:absolute;top:0;bottom:0;left:0;width:45%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);animation:hmslg-sheen 3.8s ease-in-out infinite;transform:translateX(-120%)}
@keyframes hmslg-sheen{0%{transform:translateX(-120%)}60%,100%{transform:translateX(260%)}}

.hmslg.is-mini .hmslg-pc,.hmslg.is-mini .hmslg-ft{display:none}
.hmslg.is-mini.hmslg--line,.hmslg.is-mini.hmslg--pill,.hmslg.is-mini.hmslg--card,.hmslg.is-mini.hmslg--arcade,.hmslg.is-mini.hmslg--glow{width:100%}
.hmslg.is-mini.hmslg--card{padding:.55em .6em}
.hmslg.is-mini.hmslg--card .hmslg-top{margin-bottom:.4em}
.hmslg.is-mini.hmslg--glow{padding:.3em .6em .3em .3em;gap:.45em}
.hmslg.is-mini.hmslg--glow .hmslg-orb{width:1.9em;height:1.9em}
.hmslg.is-notext .hmslg-t{display:none}
.hmslg.is-notext .hmslg-top{margin-bottom:0}
.hmslg.is-notext.hmslg--card .hmslg-tr{margin-top:.4em}
.hmslg.is-notext.hmslg--glow .hmslg-top,.hmslg.is-notext.hmslg--line .hmslg-top{display:none}

/* Width "Fit text" (#208): as wide as the words, never narrower than the design's own width, never cut. */
.hmslg.is-w-fit .hmslg-t{overflow:visible;text-overflow:clip}
.hmslg.is-w-fit.hmslg--line{width:auto;min-width:17em}
.hmslg.is-w-fit.hmslg--card{width:auto;min-width:16.5em}
.hmslg.is-w-fit.hmslg--arcade{width:auto;min-width:18em}
.hmslg.is-w-fit.hmslg--glow{width:auto;min-width:19.5em}
.hmslg.is-w-fit.hmslg--pill{display:inline-flex;align-items:center;justify-content:center;width:auto;min-width:18em;padding:0 .9em}
.hmslg.is-w-fit.hmslg--pill .hmslg-t{position:relative;inset:auto;padding:0}
/* The outline (#208): replaces the design's own; paint-order keeps the letters their full width. */
.hmslg.is-o-thin .hmslg-t{-webkit-text-stroke:.1em var(--hmslg-oc,#000);paint-order:stroke fill}
.hmslg.is-o-thick .hmslg-t{-webkit-text-stroke:.2em var(--hmslg-oc,#000);paint-order:stroke fill}
/* A dark box behind the words (#208). */
.hmslg .hmslg-tb{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom;padding:.06em .4em;border-radius:.35em}
.hmslg.is-bg-soft .hmslg-tb{background:rgba(0,0,0,.45)}
.hmslg.is-bg-solid .hmslg-tb{background:rgba(0,0,0,.85)}

.hmslg.is-celebrate-glow{animation:hmslg-glow 1.8s ease-in-out 1}
@keyframes hmslg-glow{0%,100%{filter:drop-shadow(0 0 0 transparent)}45%{filter:drop-shadow(0 0 .9em var(--hmslg-c1a)) drop-shadow(0 0 .35em var(--hmslg-c2a))}}
.hmslg.is-celebrate-bounce{animation:hmslg-bounce 1.1s cubic-bezier(.3,.7,.4,1) 1}
@keyframes hmslg-bounce{0%,100%{transform:translateY(0) scale(1)}30%{transform:translateY(-.45em) scale(1.04)}55%{transform:translateY(0) scale(1)}75%{transform:translateY(-.15em) scale(1.01)}}
.hmslg-confetti{position:absolute;left:0;right:0;top:-1.5em;height:0;pointer-events:none;overflow:visible}
.hmslg-confetti i{position:absolute;top:0;width:.38em;height:.6em;border-radius:.1em;opacity:0;animation:hmslg-fall 2.4s ease-in 1 forwards}
@keyframes hmslg-fall{0%{opacity:0;transform:translateY(0) rotate(0)}12%{opacity:1}100%{opacity:0;transform:translateY(5em) rotate(260deg)}}

@media (prefers-reduced-motion:reduce){
  .hmslg .hmslg-fl{transition:none}
  .hmslg--glow .hmslg-fl::after{animation:none;display:none}
  .hmslg.is-celebrate-glow,.hmslg.is-celebrate-bounce{animation:none}
  .hmslg-confetti{display:none}
}
.hmslg.is-still .hmslg-fl{transition:none}
.hmslg.is-still .hmslg-fl::after{animation:none;display:none}
`;
