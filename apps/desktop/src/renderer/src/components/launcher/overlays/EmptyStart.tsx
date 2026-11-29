import { READY_TYPES } from "./catalog";
import { OvlIcon } from "./icons";
import { LikeGoalDraw } from "./parts";
import { useT } from "@hms/i18n/react";
import { DEFAULT_LIKE_GOAL_STYLE } from "@hms/stream-overlays";

const FEATURED = ["like_goal", "follower_alert", "top_gifters", "top_gift"];

export function EmptyStart({ art, onCreate, onBrowse, creating }) {
  const t = useT();
  const sample = { current: 1240, goal: 2000, from: 0, label: t("Like goal"), reached: false, visible: true };
  return (
    <section className="ovl-pnl ovl-editor ovl-start" aria-label={t("Make your first overlay")}>
      <div className="ovl-hero">
        {art && <img src={art} alt="" draggable={false} />}
        <div className="ovl-hcopy">
          <span className="ovl-wip">
            <OvlIcon name="wand" />
            {t("New · work in progress")}
          </span>
          <h2>{t("Make your first overlay")}</h2>
          <p>
            {t(
              "Start with a like goal: a bar that fills with your LIVE's likes and can run a game event when it's full. Every overlay gets its own link.",
            )}
          </p>
          <ol className="ovl-steps">
            <li>
              <i>1</i>
              {t("Pick a design")}
            </li>
            <li>
              <i>2</i>
              {t("Set the goal")}
            </li>
            <li>
              <i>3</i>
              {t("Copy the link into OBS")}
            </li>
          </ol>
        </div>
        <div className="ovl-hbar" aria-hidden="true">
          <LikeGoalDraw
            style={{ ...DEFAULT_LIKE_GOAL_STYLE, design: "glow", font: "luckiest" }}
            state={sample}
            fontSizePx={Math.round(Math.min(24, Math.max(14, window.innerWidth * 0.013)))}
          />
        </div>
      </div>
      <div className="ovl-types">
        <div className="ovl-tyh">
          <h3>{t("Choose a type")}</h3>
          <span className="ovl-cnt">{t("{n} ready", { n: READY_TYPES.length })}</span>
          <button type="button" className="ovl-fr ovl-tyall" onClick={onBrowse}>
            {t("See all {n} types", { n: READY_TYPES.length })}
            <OvlIcon name="right" size={13} />
          </button>
        </div>
        <div className="ovl-tgrid">
          {READY_TYPES.filter((entry) => FEATURED.includes(entry.id)).map((entry) => (
            <div key={entry.id} className="ovl-tcard is-ready">
              <span className="ovl-tag">{t("Ready")}</span>
              <span className="ovl-tic">
                <OvlIcon name={entry.meta.icon} size={20} />
              </span>
              <h4>{t(entry.meta.name)}</h4>
              <p>{t(entry.meta.long)}</p>
              <div className="ovl-tb">
                <button
                  type="button"
                  className="ovl-btn ovl-btn-pri ovl-btn-lg"
                  disabled={creating}
                  onClick={() => onCreate(entry.id)}
                >
                  <OvlIcon name="plus" size={16} />
                  {t("Add")}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
