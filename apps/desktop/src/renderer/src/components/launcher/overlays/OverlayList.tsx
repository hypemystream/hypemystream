import { FitBox, OverlayDraw } from "./FitBox";
import { useShownStyle, useOverlayAccess } from "./access";
import { OVERLAY_TYPE_META, OVERLAY_CATALOG, POPULAR_TYPES } from "./catalog";
import { OvlIcon } from "./icons";
import { pickSampleGifts, sampleKindState } from "./kinds-model";
import { isGoalOverlay, previewState, sampleRoomTotal } from "./model";
import { LikeGoalDraw } from "./parts";
import { useT } from "@hms/i18n/react";
import { GOAL_ICON } from "@hms/stream-overlays/designs";

function OverlayThumb({ overlay, art }) {
  return (
    <span className="ovl-othumb" aria-hidden="true">
      {art && <img src={art} alt="" draggable={false} />}
      {isGoalOverlay(overlay) ? <LikeGoalThumb overlay={overlay} /> : <KindThumb overlay={overlay} />}
    </span>
  );
}
const NO_GIFTS = pickSampleGifts([]);
function KindThumb({ overlay }) {
  const count = "count" in overlay.defaultConfig ? overlay.defaultConfig.count : 3;
  const style = useShownStyle(overlay.type, overlay.style);
  return (
    <span className="ovl-kthumb">
      <FitBox>
        <OverlayDraw
          type={overlay.type}
          style={style}
          state={sampleKindState(overlay.type, { count, gifts: NO_GIFTS })}
          fontSizePx={14}
          sampleViewer={overlay.type === "follower_alert" ? { name: "Mia", avatar: null } : undefined}
          still
        />
      </FitBox>
    </span>
  );
}
function LikeGoalThumb({ overlay }) {
  const rule = overlay.defaultConfig;
  const style = useShownStyle(overlay.type, overlay.style);
  return (
    <span className="ovl-mini">
      <LikeGoalDraw
        style={style}
        state={previewState(rule, rule.label, sampleRoomTotal(rule))}
        variant="notext"
        fontSizePx={9}
        still
        icon={GOAL_ICON[overlay.type]}
      />
    </span>
  );
}

export function OverlayList({ overlays, selectedId, onSelect, onCreate, onBrowse, creating, limitReached, art }) {
  const t = useT();
  const { onUpgrade } = useOverlayAccess();
  const empty = overlays.length === 0;
  const sub = (overlay) => {
    const type = t(OVERLAY_TYPE_META[overlay.type].name);
    if (!isGoalOverlay(overlay)) return type;
    const n = overlay.games.length;
    if (n === 0) return t("{type} · every game", { type });
    if (n === 1) return t("{type} · 1 game", { type });
    return t("{type} · {n} games", { type, n });
  };
  return (
    <aside className="ovl-pnl ovl-list" aria-label={t("Your overlays")}>
      <div className="ovl-lhead">
        <h2>{t("Your overlays")}</h2>
        {!empty && <span className="ovl-cnt ovl-num">{overlays.length}</span>}
        <button
          type="button"
          className="ovl-btn ovl-btn-pri ovl-newbtn"
          title={limitReached ? t("You have the most overlays you can make") : t("New overlay")}
          aria-label={t("New overlay")}
          disabled={creating || limitReached}
          onClick={onBrowse}
        >
          <OvlIcon name="plus" size={16} />
          <span className="ovl-w">
            {t("New")}
            <span className="ovl-w2"> {t("overlay")}</span>
          </span>
        </button>
      </div>
      {empty ? (
        <div className="ovl-emptylist">
          <span className="ovl-eico">
            <OvlIcon name="layers" size={24} />
          </span>
          <h3>{t("No overlays yet")}</h3>
          <p>{t("Make one on the right. Each one gets its own link for your stream.")}</p>
        </div>
      ) : (
        <div className="ovl-orows">
          {overlays.map((overlay) => (
            <button
              key={overlay.id}
              type="button"
              className="ovl-orow"
              aria-current={overlay.id === selectedId ? "true" : undefined}
              onClick={() => onSelect(overlay.id)}
            >
              <OverlayThumb overlay={overlay} art={art} />
              <span style={{ minWidth: 0 }}>
                <span className="ovl-oname">{overlay.name}</span>
                <span className="ovl-osub">{sub(overlay)}</span>
              </span>
              {overlay.locked ? (
                // Past the overlay count: the streamer's own overlay, so it cannot be hidden. With an upgrade flow
                // it wears the lock; while pricing is dark (#1714) it is just the neutral greyed state, no glyph.
                onUpgrade ? (
                  <span
                    className="ovl-ost is-locked"
                    title={t("Past your plan's overlay limit, so it's hidden on stream")}
                  >
                    <OvlIcon name="lock" size={12} />
                    {t("Locked")}
                  </span>
                ) : (
                  <span className="ovl-ost" title={t("Past your overlay limit, so it's hidden on stream")}>
                    <span className="ovl-dot" />
                    {t("Locked")}
                  </span>
                )
              ) : (
                <span className={`ovl-ost${overlay.enabled ? " is-on" : ""}`}>
                  <span className={`ovl-dot${overlay.enabled ? " is-ok" : ""}`} />
                  {overlay.enabled ? t("On") : t("Off")}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {!empty && (
        <div className="ovl-addcard">
          <div className="ovl-addcard-h">
            <b>{t("Add an overlay")}</b>
            <span className="ovl-wip is-sm">
              <OvlIcon name="wand" />
              {t("Work in progress")}
            </span>
          </div>
          {OVERLAY_CATALOG.filter((entry) => POPULAR_TYPES.includes(entry.id)).map((entry) => (
            <div key={entry.id} className="ovl-arow is-ready">
              <span className="ovl-atile">
                <OvlIcon name={entry.meta.icon} size={17} />
              </span>
              <span className="ovl-atx">
                <b>{t(entry.meta.name)}</b>
                <small>{t(entry.meta.short)}</small>
              </span>
              <button
                type="button"
                className="ovl-addb"
                aria-label={t("Add a {type}", { type: t(entry.meta.name) })}
                disabled={creating || limitReached}
                onClick={() => onCreate(entry.id)}
              >
                <OvlIcon name="plus" size={14} />
                <span className="ovl-aw">{t("Add")}</span>
              </button>
            </div>
          ))}
          <button type="button" className="ovl-allb" disabled={creating || limitReached} onClick={onBrowse}>
            <OvlIcon name="layers" size={15} />
            {t("See all {n} types", { n: OVERLAY_CATALOG.length })}
            <OvlIcon name="right" size={14} />
          </button>
        </div>
      )}
    </aside>
  );
}
