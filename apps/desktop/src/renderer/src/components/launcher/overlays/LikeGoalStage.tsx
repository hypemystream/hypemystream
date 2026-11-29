import { useState, useEffect } from "react";
import { formatLikeCount } from "../../../../../shared/banner-v2/types";
import { withSlots } from "../quiet-game/slots";
import { useOverlayAccess, useDesignAllowed, useOverlaysDark, useShownStyle } from "./access";
import { DESIGN_COPY } from "./goal-words";
import { OvlIcon } from "./icons";
import { LikeGoalDraw } from "./parts";
import { useT, useLocale } from "@hms/i18n/react";
import {
  seedLikeGoalTrack,
  likeGoalStepSize,
  LIKE_GOAL_DESIGNS,
  likeGoalPercent,
  likeGoalLeft,
  likeGoalColors,
} from "@hms/stream-overlays";

function nextGoalAfter(rule, state) {
  if (state.reached || rule.onComplete === "stop") return null;
  const track = seedLikeGoalTrack(rule, state.current);
  const step = likeGoalStepSize(rule, track.index + 1);
  return Number.isFinite(step) ? state.goal + step : null;
}
const SIZE_FACTOR = { s: 0.75, m: 1, l: 1.3, xl: 1.65 };

export function stageFontPx(size, viewportWidth) {
  const m = Math.min(25, Math.max(15, viewportWidth * 0.0135));
  return Math.round(m * SIZE_FACTOR[size]);
}

export function useViewportWidth() {
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 1920 : window.innerWidth));
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}

export function LikeGoalStage({
  style,
  state,
  rule,
  live,
  roomTotal,
  art,
  view,
  onView,
  gallery,
  onCloseGallery,
  onPickDesign,
  celebrateKey,
  onCelebrate,
  sourceLabel,
  sourceSize,
  eventName,
  gameName,
  isOther,
  hiddenNote,
  words,
}) {
  const t = useT();
  const locale = useLocale();
  const viewportWidth = useViewportWidth();
  const { onUpgrade } = useOverlayAccess();
  const allowed = useDesignAllowed("like_goal");
  const dark = useOverlaysDark();
  const shownDesign = useShownStyle("like_goal", style).design;
  const designId = dark ? shownDesign : style.design;
  const designs = dark ? LIKE_GOAL_DESIGNS.filter((design) => allowed(design)) : LIKE_GOAL_DESIGNS;
  const n = (value) => formatLikeCount(value, locale);
  const percent = likeGoalPercent(state);
  const left = likeGoalLeft(state);
  const next = nextGoalAfter(rule, state);
  const [c1, c2] = likeGoalColors(style);
  const toGo = t("{left} to go");
  let small;
  const b = (text2) => <b>{text2}</b>;
  if (state.reached) small = t("The bar stays full for the rest of this stream.");
  else if (isOther) small = t("Games without their own goal show this one, with no event.");
  else if (eventName && gameName) {
    small =
      next === null
        ? withSlots(t("Then {event} runs in {game} and the bar stays full."), { event: b(eventName), game: gameName })
        : withSlots(t("Then {event} runs in {game} and the next goal is {next}."), {
            event: b(eventName),
            game: gameName,
            next: b(n(next)),
          });
  } else {
    small =
      next === null
        ? t("Then the bar stays full.")
        : withSlots(t("Then the next goal is {next}."), { next: b(n(next)) });
  }
  return (
    <div className="ovl-stagecol">
      <div className="ovl-shead">
        <h3>{gallery ? t("Pick a design") : t("What viewers see")}</h3>
        {live && roomTotal !== null ? (
          <span className="ovl-livechip">
            <span className="ovl-dot is-live" />
            {withSlots(words.liveCount, { n: <span className="ovl-num">{n(roomTotal)}</span> })}
            <span className="ovl-lw"> {words.liveWhere}</span>
          </span>
        ) : (
          <span className="ovl-livechip is-preview">{t("Preview")}</span>
        )}
        <span className="ovl-sp" />
        {gallery ? (
          <button type="button" className="ovl-btn ovl-btn-sec" onClick={onCloseGallery}>
            <OvlIcon name="check" size={15} />
            {t("Done")}
          </button>
        ) : (
          <fieldset className="ovl-seg" aria-label={t("Background")}>
            <button type="button" aria-pressed={view === "game"} onClick={() => onView("game")}>
              <OvlIcon name="image" size={14} />
              <span className="ovl-sl">{t("On the game")}</span>
            </button>
            <button type="button" aria-pressed={view === "checker"} onClick={() => onView("checker")}>
              <OvlIcon name="grid" size={14} />
              <span className="ovl-sl">{t("See-through")}</span>
            </button>
          </fieldset>
        )}
      </div>
      <div className="ovl-stage" data-ovl-stage>
        {gallery ? (
          <div className="ovl-gallery">
            <div className="ovl-ghead">
              <b>{t("Six designs")}</b>
              <span>{t("All use your words, font and colours. Live numbers.")}</span>
              <span className="ovl-scale" aria-hidden="true">
                {t("Basic")}
                <i />
                {t("Beautiful")}
              </span>
            </div>
            <div className="ovl-ggrid">
              {designs.map((design) => {
                const chosen = design === designId;
                const locked = !allowed(design);
                return (
                  <button
                    key={design}
                    type="button"
                    className={`ovl-gtile${locked ? " is-locked" : ""}`}
                    aria-pressed={chosen}
                    onClick={() => (locked ? onUpgrade?.() : onPickDesign(design))}
                  >
                    <span className="ovl-gart">
                      {art && <img src={art} alt="" draggable={false} />}
                      <span className="ovl-mini">
                        <LikeGoalDraw
                          style={{ ...style, design }}
                          state={state}
                          variant="mini"
                          fontSizePx={Math.round(Math.min(14, Math.max(11, viewportWidth * 74e-4)))}
                          template={viewportWidth < 1700 ? "{current} / {goal}" : undefined}
                          toGo={toGo}
                          icon={words.glyph}
                        />
                      </span>
                    </span>
                    <span className="ovl-gfoot">
                      <b>{t(DESIGN_COPY[design].name)}</b>
                      <span className="ovl-gd">{t(DESIGN_COPY[design].desc)}</span>
                      <span className="ovl-pick">
                        {chosen ? (
                          <>
                            <OvlIcon name="check" size={14} />
                            {t("Chosen")}
                          </>
                        ) : locked ? (
                          <>
                            <OvlIcon name="lock" size={13} />
                            {t("Upgrade")}
                          </>
                        ) : (
                          t(DESIGN_COPY[design].level)
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={`ovl-scene${view === "checker" ? " is-checker" : ""}`}>
            {view === "game" && art && <img src={art} alt="" draggable={false} />}
            <span className="ovl-obsframe" />
            <div className={`ovl-placed${hiddenNote ? " is-hidden" : ""}`}>
              <LikeGoalDraw
                style={style}
                state={state}
                celebrateKey={celebrateKey}
                fontSizePx={stageFontPx(style.size, viewportWidth)}
                toGo={toGo}
                icon={words.glyph}
              />
            </div>
            {hiddenNote && <p className="ovl-scene-note">{hiddenNote}</p>}
            <span className="ovl-scene-tag is-l">
              <OvlIcon name="monitor" size={14} />
              {t("{w} × {h} browser source · you place it in OBS", { w: sourceSize.width, h: sourceSize.height })}
            </span>
            <span className="ovl-scene-tag is-r">{sourceLabel}</span>
          </div>
        )}
      </div>
      <div className="ovl-sumrow">
        <div className="ovl-sum">
          <span className="ovl-ring" style={{ "--p": percent, "--c1": c1, "--c2": c2 }}>
            <span className="ovl-num">{percent}%</span>
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="ovl-sum-big">
              {state.reached
                ? t("Goal reached")
                : withSlots(words.more, {
                    left: <b className="ovl-num">{n(left)}</b>,
                    goal: <span className="ovl-num">{n(state.goal)}</span>,
                  })}
            </div>
            <div className="ovl-sum-small">{small}</div>
          </div>
        </div>
        <div className="ovl-try">
          <span>{t("Try it on the preview")}</span>
          <button
            type="button"
            className="ovl-btn ovl-btn-sec"
            disabled={style.celebrate === "none" && !style.sound}
            title={style.celebrate === "none" && !style.sound ? t("Pick a goal-reached effect first") : undefined}
            onClick={onCelebrate}
          >
            <OvlIcon name="play" size={15} />
            {t("Play goal reached")}
          </button>
        </div>
      </div>
    </div>
  );
}
