/**
 * The non-goal types' stylesheet (follower alert, tops, gift spots, last viewer), injected with the like goal's in one
 * inline `<style>`. Every rule is under `.hmso`, em-based (the root's font size is the overlay's S / M / L / XL), and
 * safe for OBS's older Chromium (no `color-mix()`: tints arrive pre-mixed as `--hmso-c1a` / `--hmso-c2a`).
 *
 * Motion is gentle and never flashes: an alert fades and rises in, then fades out; the gift's `float` is a slow 3.6 s
 * bob and `halo` a slow 14 s turn with a soft 3.2 s breathing glow (opacity 0.55 to 0.85, never to full). Everything
 * stops under prefers-reduced-motion, and `.is-still` (thumbnails) stops it too.
 */
export const KINDS_CSS = `
.hmso{position:relative;display:inline-flex;color:var(--hmso-tc,#fff);font-family:var(--hmso-font,system-ui,sans-serif);line-height:1.2;white-space:nowrap;box-sizing:border-box;text-align:left;font-variant-numeric:tabular-nums}
.hmso *,.hmso *::before,.hmso *::after{box-sizing:border-box}
.hmso .hmso-nm{font-weight:800;overflow:hidden;text-overflow:ellipsis;min-width:0}
.hmso.is-display .hmso-nm,.hmso.is-display .hmso-w,.hmso.is-display .hmso-tt{font-weight:400;letter-spacing:.02em}
.hmso .hmso-tt{font-size:.62em;font-weight:800;letter-spacing:.12em;text-transform:uppercase;opacity:.82;overflow:hidden;text-overflow:ellipsis}
.hmso .hmso-val{display:inline-flex;align-items:center;gap:.28em;font-weight:800;flex:none}
.hmso .hmso-val svg{width:.95em;height:.95em;flex:none}
.hmso.hmso-glass,.hmso .hmso-glass{background:rgba(14,14,19,.84);box-shadow:inset 0 0 0 .07em rgba(255,255,255,.14),0 .5em 1.4em -.5em rgba(0,0,0,.7)}
.hmso.hmso-grad,.hmso .hmso-grad{background:linear-gradient(135deg,var(--hmso-c1),var(--hmso-c2))}
.hmso .hmso-ic{display:grid;place-items:center;flex:none;border-radius:.5em;width:1.9em;height:1.9em;background:linear-gradient(145deg,var(--hmso-c1),var(--hmso-c2));color:#fff}
.hmso .hmso-ic svg{width:1.05em;height:1.05em}
.hmso .hmso-outline{-webkit-text-stroke:.09em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}

.hmso-av{position:relative;display:inline-grid;place-items:center;flex:none;width:2.2em;height:2.2em;border-radius:999px;overflow:hidden;background:linear-gradient(145deg,var(--hmso-c1),var(--hmso-c2));color:#fff;font-weight:800;box-shadow:0 0 0 .1em rgba(255,255,255,.85)}
.hmso-av img{width:100%;height:100%;object-fit:cover;display:block}
.hmso-av b{font-size:.95em;line-height:1;text-shadow:0 .05em .15em rgba(0,0,0,.35)}
.hmso-av.is-ring{box-shadow:0 0 0 .12em var(--hmso-c1),0 0 0 .24em rgba(255,255,255,.9),0 0 1.2em var(--hmso-c1a)}
.hmso.is-empty .hmso-av{background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 .08em rgba(255,255,255,.25)}
.hmso.is-empty .hmso-nm,.hmso.is-empty .hmso-val{opacity:.55}

/* ── follower alert ── */
.hmso--fa{align-items:center}
.hmso--fa .hmso-w{font-weight:700;overflow:hidden;text-overflow:ellipsis;min-width:0}
.hmso--fa .hmso-w b{font-weight:900;color:var(--hmso-c2l)}
.hmso--fa.is-display .hmso-w b{font-weight:400}
.hmso--fa-text .hmso-w{font-size:1.4em;font-weight:800;-webkit-text-stroke:.09em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}
.hmso--fa-text .hmso-w b{color:inherit}
.hmso--fa-pop{gap:.6em;padding:.55em 1.2em .55em .7em;border-radius:999px;border:.12em solid transparent;background:linear-gradient(rgba(14,14,19,.88),rgba(14,14,19,.88)) padding-box,linear-gradient(90deg,var(--hmso-c1),var(--hmso-c2)) border-box;box-shadow:0 .5em 1.4em -.5em rgba(0,0,0,.7)}
.hmso--fa-pop .hmso-ic{border-radius:999px}
.hmso--fa-pop .hmso-w{font-size:1.1em}
.hmso--fa-banner{gap:.75em;width:22em;padding:.6em 1.1em .6em .6em;border-radius:1.1em}
.hmso--fa-banner .hmso-av{width:2.8em;height:2.8em}
.hmso--fa-banner .hmso-w{font-size:1.1em}
.hmso--fa-banner .hmso-bar{position:absolute;left:1.1em;right:1.1em;bottom:0;height:.18em;border-radius:1em}
.hmso--fa-card{flex-direction:column;justify-content:center;gap:.7em;width:13em;padding:1.3em 1em 1.1em;border-radius:1.2em;text-align:center;white-space:normal}
.hmso--fa-card .hmso-av{width:4.6em;height:4.6em}
.hmso--fa-card .hmso-av b{font-size:1.8em}
.hmso--fa-card .hmso-w{font-size:1.05em;line-height:1.25;max-height:2.6em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal}
.hmso--fa-glow{gap:.8em;width:22em;padding:.55em 1.2em .55em .55em;border-radius:999px;border:.12em solid transparent;background:linear-gradient(180deg,rgba(28,18,30,.92),rgba(16,12,20,.94)) padding-box,linear-gradient(90deg,var(--hmso-c1),var(--hmso-c2)) border-box;box-shadow:0 0 1.6em -.2em var(--hmso-c1a),0 .5em 1.4em -.5em rgba(0,0,0,.7)}
.hmso--fa-glow .hmso-av{width:3em;height:3em}
.hmso--fa-glow .hmso-w{font-size:1.12em;text-shadow:0 1px .3em rgba(0,0,0,.6)}
.hmso--fa .hmso-sheen{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none}
.hmso--fa .hmso-sheen::after{content:"";position:absolute;top:0;bottom:0;left:0;width:35%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.14),transparent);transform:translateX(-140%);animation:hmso-sheen 4.4s ease-in-out infinite}
@keyframes hmso-sheen{0%{transform:translateX(-140%)}55%,100%{transform:translateX(330%)}}
.hmso-alert{display:inline-block;animation:hmso-in .5s cubic-bezier(.2,.8,.3,1) 1 both}
.hmso-alert.is-out{animation:hmso-out .45s ease-in 1 both}
@keyframes hmso-in{0%{opacity:0;transform:translateY(.6em) scale(.96)}100%{opacity:1;transform:none}}
@keyframes hmso-out{0%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-.3em)}}

/* ── tops (one person) ── */
.hmso--ld-text{align-items:baseline;gap:.45em;font-size:1.2em}
.hmso--ld-text .hmso-tt{font-size:.62em}
.hmso--ld-text .hmso-nm,.hmso--ld-text .hmso-val,.hmso--ld-text .hmso-tt{-webkit-text-stroke:.08em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}
.hmso--ld-badge{align-items:center;gap:.65em;width:17em;padding:.45em 1em .45em .45em;border-radius:999px}
.hmso--ld-badge .hmso-mn{display:flex;flex-direction:column;min-width:0;flex:1}
.hmso--ld-badge .hmso-nm{font-size:1.02em}
.hmso--ld-card{flex-direction:column;gap:.55em;width:17em;padding:.75em .9em;border-radius:.95em}
.hmso--ld-card .hmso-top{display:flex;align-items:center;gap:.45em;min-width:0}
.hmso--ld-card .hmso-top svg{width:1em;height:1em;flex:none;color:var(--hmso-c2l)}
.hmso--ld-card .hmso-who{display:flex;align-items:center;gap:.65em;min-width:0}
.hmso--ld-card .hmso-av{width:2.5em;height:2.5em}
.hmso--ld-card .hmso-nm{flex:1;font-size:1.05em}
.hmso--ld-card .hmso-val{font-size:.95em;padding:.2em .55em;border-radius:999px;background:rgba(255,255,255,.1)}
.hmso--ld-spotlight{flex-direction:column;align-items:center;gap:.45em;width:13em;padding:1em .9em 1em;border-radius:1.2em;text-align:center}
.hmso--ld-spotlight .hmso-crown{width:1.8em;height:1.3em;color:var(--hmso-c2l);filter:drop-shadow(0 0 .4em var(--hmso-c2a));margin-bottom:-.2em}
.hmso--ld-spotlight .hmso-av{width:4.4em;height:4.4em}
.hmso--ld-spotlight .hmso-av b{font-size:1.7em}
.hmso--ld-spotlight .hmso-nm{max-width:100%;font-size:1.1em}
.hmso--ld-spotlight .hmso-val{font-size:.9em;padding:.22em .7em;border-radius:999px;background:linear-gradient(135deg,var(--hmso-c1),var(--hmso-c2));color:#fff}

/* ── tops (lists) ── */
.hmso--ls{flex-direction:column}
.hmso--ls .hmso-rk{display:grid;place-items:center;flex:none;width:1.5em;height:1.5em;border-radius:999px;font-size:.78em;font-weight:900;background:rgba(255,255,255,.14);color:#fff}
.hmso--ls .hmso-rk.is-1{background:linear-gradient(145deg,#FFE27A,#E9A41F);color:#3A2400}
.hmso--ls .hmso-rk.is-2{background:linear-gradient(145deg,#F2F4F8,#AEB6C4);color:#22262E}
.hmso--ls .hmso-rk.is-3{background:linear-gradient(145deg,#F4C49A,#B9733E);color:#2E1606}
.hmso--ls-text{gap:.18em}
.hmso--ls-text .hmso-tt{font-size:.66em;margin-bottom:.15em}
.hmso--ls-text .hmso-ln{display:flex;align-items:baseline;gap:.45em;font-size:1em;font-weight:700}
.hmso--ls-text .hmso-ln,.hmso--ls-text .hmso-tt{-webkit-text-stroke:.08em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}
.hmso--ls-text .hmso-n{opacity:.75;min-width:1.2em}
.hmso--ls-row{gap:.45em}
.hmso--ls-row .hmso-tt{margin-left:.2em}
.hmso--ls-row .hmso-chips{display:grid;grid-template-columns:repeat(var(--hmso-cols,3),8.5em);gap:.45em}
.hmso--ls-row .hmso-chip{display:flex;align-items:center;gap:.45em;padding:.3em .6em .3em .3em;border-radius:999px;min-width:0}
.hmso--ls-row .hmso-chip .hmso-av{width:1.8em;height:1.8em}
.hmso--ls-row .hmso-cm{display:flex;flex-direction:column;min-width:0;line-height:1.1}
.hmso--ls-row .hmso-cm .hmso-nm{font-size:.82em}
.hmso--ls-row .hmso-cm .hmso-val{font-size:.68em;opacity:.85}
.hmso--ls-list{gap:.3em;width:18em;padding:.7em .7em .6em;border-radius:1em}
.hmso--ls-list .hmso-tt{padding:0 .3em .2em}
.hmso--ls-list .hmso-row{display:flex;align-items:center;gap:.55em;padding:.32em .45em;border-radius:.7em;min-width:0}
.hmso--ls-list .hmso-row.is-top{background:linear-gradient(90deg,var(--hmso-c1a),transparent)}
.hmso--ls-list .hmso-row .hmso-av{width:1.75em;height:1.75em;box-shadow:none}
.hmso--ls-list .hmso-row .hmso-nm{flex:1;font-size:.92em}
.hmso--ls-list .hmso-row .hmso-val{font-size:.82em;opacity:.92}
.hmso--ls-podium{align-items:center;gap:.5em;width:21em}
.hmso--ls-podium .hmso-tt{text-shadow:0 1px .3em rgba(0,0,0,.6)}
.hmso--ls-podium .hmso-stage{display:grid;grid-template-columns:repeat(3,1fr);align-items:end;gap:.4em;width:100%}
.hmso--ls-podium .hmso-col{display:flex;flex-direction:column;align-items:center;gap:.3em;min-width:0}
.hmso--ls-podium .hmso-col .hmso-nm{max-width:100%;font-size:.85em;text-shadow:0 1px .3em rgba(0,0,0,.7)}
.hmso--ls-podium .hmso-col .hmso-av{width:2.6em;height:2.6em}
.hmso--ls-podium .hmso-col.is-1 .hmso-av{width:3.3em;height:3.3em}
.hmso--ls-podium .hmso-step{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:.15em;width:100%;padding-top:.4em;border-radius:.6em .6em .2em .2em;background:linear-gradient(180deg,rgba(44,44,54,.94),rgba(16,16,21,.92));box-shadow:inset 0 .08em 0 rgba(255,255,255,.22),0 .4em 1em -.4em rgba(0,0,0,.6)}
.hmso--ls-podium .hmso-col.is-1 .hmso-step{height:3.6em;background:linear-gradient(180deg,var(--hmso-c1),var(--hmso-c2));box-shadow:0 0 1.2em -.2em var(--hmso-c1a)}
.hmso--ls-podium .hmso-col.is-2 .hmso-step{height:2.7em}
.hmso--ls-podium .hmso-col.is-3 .hmso-step{height:2em}
.hmso--ls-podium .hmso-step b{font-size:1.15em;font-weight:900;color:#fff;text-shadow:0 .06em .2em rgba(0,0,0,.4)}
.hmso--ls-podium .hmso-step .hmso-val{font-size:.7em;color:#fff}
.hmso--ls-podium .hmso-rest{display:flex;flex-direction:column;gap:.25em;width:100%;padding:.45em .55em;border-radius:.8em}
.hmso--ls-podium .hmso-rest .hmso-row{display:flex;align-items:center;gap:.5em;font-size:.82em;min-width:0}
.hmso--ls-podium .hmso-rest .hmso-nm{flex:1}

/* ── gift spots ── */
.hmso .hmso-gift{display:grid;place-items:center;flex:none;width:2.2em;height:2.2em}
.hmso .hmso-gift img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 .12em .25em rgba(0,0,0,.45))}
.hmso .hmso-gift i{display:block;width:70%;height:70%;border-radius:.4em;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 .08em rgba(255,255,255,.25)}
.hmso .hmso-x{font-weight:900;color:var(--hmso-c2l);font-size:1.1em}
.hmso--gs-text{align-items:center;gap:.4em;font-size:1.15em}
.hmso--gs-text .hmso-gift{width:1.6em;height:1.6em}
.hmso--gs-text .hmso-nm,.hmso--gs-text .hmso-val,.hmso--gs-text .hmso-tt,.hmso--gs-text .hmso-x{-webkit-text-stroke:.08em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}
.hmso--gs-badge{align-items:center;gap:.6em;width:18em;padding:.35em 1em .35em .4em;border-radius:999px}
.hmso--gs-badge .hmso-gift{width:2.6em;height:2.6em;border-radius:999px;background:radial-gradient(circle,var(--hmso-c1a),transparent 70%)}
.hmso--gs-badge .hmso-mn{display:flex;flex-direction:column;min-width:0;flex:1}
.hmso--gs-card{align-items:center;gap:.8em;width:17em;padding:.75em .9em;border-radius:1em}
.hmso--gs-card .hmso-gift{width:4em;height:4em;border-radius:.8em;background:radial-gradient(circle at 50% 40%,var(--hmso-c1a),rgba(255,255,255,.04) 70%)}
.hmso--gs-card .hmso-mn{display:flex;flex-direction:column;gap:.25em;min-width:0;flex:1}
.hmso--gs-card .hmso-who{display:flex;align-items:center;gap:.4em;min-width:0}
.hmso--gs-card .hmso-who .hmso-av{width:1.5em;height:1.5em;box-shadow:none}
.hmso--gs-card .hmso-who .hmso-nm{font-size:.95em}
.hmso--gs-card .hmso-big{font-size:1.25em}
.hmso--gs-float,.hmso--gs-halo{flex-direction:column;align-items:center;gap:.35em;text-align:center}
.hmso--gs-float{width:12em}
.hmso--gs-halo{width:13em}
.hmso--gs-float .hmso-tt,.hmso--gs-halo .hmso-tt{text-shadow:0 1px .3em rgba(0,0,0,.7)}
.hmso--gs-float .hmso-gift{width:5.6em;height:5.6em;animation:hmso-bob 3.6s ease-in-out infinite}
.hmso--gs-float .hmso-shadow{width:3.4em;height:.5em;margin-top:-.25em;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.45),transparent);animation:hmso-shadow 3.6s ease-in-out infinite}
@keyframes hmso-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-.35em)}}
@keyframes hmso-shadow{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(.82);opacity:.6}}
.hmso--gs-halo .hmso-hw{position:relative;display:grid;place-items:center;width:6.4em;height:6.4em}
.hmso--gs-halo .hmso-ring{position:absolute;inset:0;border-radius:999px;background:conic-gradient(from 0deg,var(--hmso-c1a),transparent 30%,var(--hmso-c2a) 50%,transparent 80%,var(--hmso-c1a));-webkit-mask:radial-gradient(closest-side,transparent 62%,#000 64%,#000 72%,transparent 74%);mask:radial-gradient(closest-side,transparent 62%,#000 64%,#000 72%,transparent 74%);animation:hmso-turn 14s linear infinite}
.hmso--gs-halo .hmso-bloom{position:absolute;inset:12%;border-radius:999px;background:radial-gradient(closest-side,var(--hmso-c1a),transparent);opacity:.7;animation:hmso-breathe 3.2s ease-in-out infinite}
.hmso--gs-halo .hmso-gift{position:relative;width:4.4em;height:4.4em}
@keyframes hmso-turn{to{transform:rotate(360deg)}}
@keyframes hmso-breathe{0%,100%{opacity:.55}50%{opacity:.85}}
.hmso--gs-float .hmso-cap,.hmso--gs-halo .hmso-cap{display:flex;align-items:center;justify-content:center;gap:.4em;max-width:100%;padding:.3em .8em .3em .35em;border-radius:999px}
.hmso--gs-float .hmso-cap .hmso-av,.hmso--gs-halo .hmso-cap .hmso-av{width:1.5em;height:1.5em;box-shadow:none}
.hmso--gs-float .hmso-cap .hmso-nm,.hmso--gs-halo .hmso-cap .hmso-nm{font-size:.92em}

/* ── last viewer ── */
.hmso--lv-text{align-items:baseline;gap:.45em;font-size:1.2em}
.hmso--lv-text .hmso-nm,.hmso--lv-text .hmso-tt{-webkit-text-stroke:.08em rgba(10,10,14,.85);paint-order:stroke fill;text-shadow:0 .08em .3em rgba(0,0,0,.55)}
.hmso--lv-pill{align-items:center;gap:.6em;width:17em;padding:.4em 1.1em .4em .4em;border-radius:999px}
.hmso--lv-pill .hmso-mn{display:flex;flex-direction:column;min-width:0}
.hmso--lv-pill .hmso-av{width:2.3em;height:2.3em}
.hmso--lv-badge{align-items:center;gap:.65em;width:15em;padding:.55em .8em;border-radius:.9em}
.hmso--lv-badge .hmso-mn{display:flex;flex-direction:column;gap:.2em;min-width:0;flex:1}
.hmso--lv-badge .hmso-who{display:flex;align-items:center;gap:.4em;min-width:0}
.hmso--lv-badge .hmso-who .hmso-av{width:1.6em;height:1.6em;box-shadow:none}
.hmso--lv-card{flex-direction:column;gap:.5em;width:14em;padding:.8em .9em;border-radius:1em;border-top:.18em solid transparent;background:linear-gradient(rgba(14,14,19,.86),rgba(14,14,19,.86)) padding-box,linear-gradient(90deg,var(--hmso-c1),var(--hmso-c2)) border-box}
.hmso--lv-card .hmso-who{display:flex;align-items:center;gap:.6em;min-width:0}
.hmso--lv-card .hmso-av{width:2.6em;height:2.6em}
.hmso--lv-card .hmso-nm{font-size:1.08em}

@media (prefers-reduced-motion:reduce){
  .hmso-alert,.hmso-alert.is-out{animation:none}
  .hmso--fa .hmso-sheen::after,.hmso--gs-float .hmso-gift,.hmso--gs-float .hmso-shadow,.hmso--gs-halo .hmso-ring,.hmso--gs-halo .hmso-bloom{animation:none}
}
.hmso.is-still .hmso-sheen::after,.hmso.is-still .hmso-gift,.hmso.is-still .hmso-shadow,.hmso.is-still .hmso-ring,.hmso.is-still .hmso-bloom{animation:none}
`;
