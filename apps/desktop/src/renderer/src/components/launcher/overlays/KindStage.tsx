import { FitBox, OverlayDraw } from "./FitBox";
import { useViewportWidth, stageFontPx } from "./LikeGoalStage";
import { OvlIcon } from "./icons";
import { useT } from "@hms/i18n/react";
import { FollowerAlertView } from "@hms/stream-overlays/designs";

export function KindStage({
  type,
  style,
  state,
  live,
  art,
  view,
  onView,
  sourceSize,
  sourceLabel,
  hiddenNote,
  summary,
  summarySmall,
  icon,
  action,
  alert,
}) {
  const t = useT();
  const viewportWidth = useViewportWidth();
  const fontSizePx = stageFontPx(style.size, viewportWidth);
  const isAlert = type === "follower_alert";
  const sampleViewer = isAlert ? state.recent.at(-1)?.viewer : undefined;
  return (
    <div className="ovl-stagecol">
      <div className="ovl-shead">
        <h3>{t("What viewers see")}</h3>
        {live ? (
          <span className="ovl-livechip">
            <span className="ovl-dot is-live" />
            {t("Live")}
            <span className="ovl-lw"> {t("this stream")}</span>
          </span>
        ) : (
          <span className="ovl-livechip is-preview">{t("Preview")}</span>
        )}
        <span className="ovl-sp" />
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
      </div>
      <div className="ovl-stage" data-ovl-stage>
        <div className={`ovl-scene${view === "checker" ? " is-checker" : ""}`}>
          {view === "game" && art && <img src={art} alt="" draggable={false} />}
          <span className="ovl-obsframe" />
          <div className={`ovl-placed ovl-kplaced${hiddenNote ? " is-hidden" : ""}`}>
            <FitBox>
              {isAlert && alert ? (
                <FollowerAlertView
                  key={alert.key}
                  style={style}
                  state={{ seq: 1, recent: [{ seq: 1, viewer: alert.viewer }], visible: true }}
                  skipExisting={false}
                  fontSizePx={fontSizePx}
                />
              ) : isAlert && live ? (
                <FollowerAlertView style={style} state={state} fontSizePx={fontSizePx} />
              ) : (
                <OverlayDraw
                  type={type}
                  style={style}
                  state={state}
                  fontSizePx={fontSizePx}
                  sampleViewer={sampleViewer ?? (isAlert ? { name: "Mia", avatar: null } : undefined)}
                />
              )}
            </FitBox>
          </div>
          {hiddenNote && <p className="ovl-scene-note">{hiddenNote}</p>}
          <span className="ovl-scene-tag is-l">
            <OvlIcon name="monitor" size={14} />
            {t("{w} × {h} browser source · you place it in OBS", { w: sourceSize.width, h: sourceSize.height })}
          </span>
          <span className="ovl-scene-tag is-r">{sourceLabel}</span>
        </div>
      </div>
      <div className="ovl-sumrow ovl-ksum">
        <div className="ovl-sum">
          <span className="ovl-ring ovl-kring" aria-hidden="true">
            <OvlIcon name={icon} size={20} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="ovl-sum-big">{summary}</div>
            <div className="ovl-sum-small">{summarySmall}</div>
          </div>
        </div>
        {action && <div className="ovl-try ovl-ktry">{action}</div>}
      </div>
    </div>
  );
}
