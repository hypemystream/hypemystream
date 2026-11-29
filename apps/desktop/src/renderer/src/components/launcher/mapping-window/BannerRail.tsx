import { useState } from "react";
import { useReducedMotion, BannerPreview } from "./BannerPreview";
import { MwIcon } from "./MwIcons";
import { useStableId, Switch } from "./controls";
import { designIndexOf, BANNER_DESIGNS, LAYOUT_NAMES, BOX_DESIGN_NAMES, previewItems, stepDesign } from "./designs";
import { isBannerTrigger, BANNER_NAME_MAX } from "./draft";
import { useT } from "@hms/i18n/react";

const NO_CARD_ICON = {
  share: "share",
  chat_command: "chat",
  subscribe: "star",
};

export function BannerRail({
  state: state2,
  trigger: trigger2,
  enabled,
  name: name2,
  onName,
  show: show2,
  onShow,
  defaultLabel,
  giftIconUrl,
  preview,
  backdropUrl,
  error: error2,
  onMoreOptions,
  nameRef,
  customOrder = false,
}) {
  const t2 = useT();
  const nameId = useStableId("qmw-bname");
  const helpId = useStableId("qmw-bhelp");
  const reducedMotion = useReducedMotion();
  const [picked, setPicked] = useState(null);
  const ready = state2.status === "ready";
  const onBanner = isBannerTrigger(trigger2);
  const more = (
    <div className="qmw-rfoot">
      {onBanner && (
        <p className="qmw-help qmw-rnote">
          <MwIcon name="sort" size={15} />
          <span>
            {customOrder
              ? t2("Your banner has its own order. Change it in banner options.")
              : t2("Cards follow the order of your gift events.")}
          </span>
        </p>
      )}
      <button type="button" className="qmw-rlink" onClick={onMoreOptions}>
        <MwIcon name="out" size={15} />
        {t2("More banner options")}
      </button>
    </div>
  );
  if (!onBanner) {
    return (
      <aside className="qmw-rail" aria-label={t2("On your banner")}>
        <div className="qmw-rhd">
          <h2>{t2("On your banner")}</h2>
        </div>
        <div className="qmw-stage is-nocard">
          <div className="qmw-card is-ghost">
            <span className="qmw-card-fr" />
            <span className="qmw-card-bd">
              <MwIcon name={NO_CARD_ICON[trigger2] ?? "bannerOff"} size={16} />
            </span>
          </div>
        </div>
        <p className="qmw-offnote">
          <b>
            {trigger2 === "share"
              ? t2("Shares don't get a banner card.")
              : trigger2 === "chat_command"
                ? t2("Chat commands don't appear on the banner.")
                : t2("Subscriptions don't get a banner card.")}
          </b>{" "}
          {t2("Only gifts, likes and new followers get a card.")}
        </p>
        {more}
      </aside>
    );
  }
  const label2 = name2.trim() || defaultLabel || "";
  const live = show2 && enabled;
  const note = !ready
    ? null
    : !enabled
      ? t2("This gift event is off, so its card isn't on your banner until you turn it on.")
      : !show2
        ? t2("Hidden: this card won't show on your banner.")
        : state2.off
          ? t2("Your banner is off for this game. Changes still save.")
          : null;
  const disabled = !ready;
  const own = preview ? designIndexOf(preview.style) : 0;
  const at = picked ?? own;
  const design = BANNER_DESIGNS[at];
  const isOwn = at === own;
  const designName = design.boxDesign
    ? `${t2(LAYOUT_NAMES[design.layout])} · ${t2(BOX_DESIGN_NAMES[design.boxDesign])}`
    : t2(LAYOUT_NAMES[design.layout]);
  const shown = preview && label2 ? previewItems(preview.list, preview.index, design, preview.style) : null;
  const step = (dir) => {
    const next = stepDesign(at, dir);
    setPicked(next === own ? null : next);
  };
  return (
    <aside
      className={`qmw-rail${show2 && ready ? " is-on" : ""}`}
      aria-label={t2("On your banner")}
      aria-busy={state2.status === "loading"}
    >
      <div className="qmw-rhd">
        <h2>{t2("On your banner")}</h2>
        <span className="qmw-rtgl">
          <span>{t2("Show")}</span>
          <Switch checked={show2} onChange={onShow} label={t2("Show on banner")} disabled={disabled} />
        </span>
      </div>
      <div className={`qmw-stage${state2.status === "loading" ? " is-loading" : ""}${shown ? " is-live" : ""}`}>
        {backdropUrl && state2.status !== "loading" && (
          <img className="qmw-sbg" src={backdropUrl} alt="" draggable={false} />
        )}
        {shown && preview ? (
          <div className={`qmw-bwrap${live ? "" : " is-dim"}`}>
            <BannerPreview
              style={preview.style}
              design={design}
              items={shown.items}
              focus={shown.focus}
              reducedMotion={reducedMotion}
            />
          </div>
        ) : (
          state2.status !== "loading" && (
            <div className={`qmw-card${label2 ? "" : " is-ghost"}${live ? "" : " is-dim"}`}>
              <span className="qmw-card-fr" />
              <span className={`qmw-card-bd${giftIconUrl ? "" : " is-badge"}`}>
                {giftIconUrl ? (
                  <img src={giftIconUrl} alt="" draggable={false} />
                ) : (
                  <MwIcon name={trigger2 === "like" ? "like" : trigger2 === "follower" ? "follow" : "gift"} size={16} />
                )}
              </span>
              {label2 && <span className="qmw-card-lb">{label2}</span>}
            </div>
          )
        )}
        {state2.status === "unavailable" && <span className="qmw-msg">{t2("Banner unavailable right now")}</span>}
        {ready && !label2 && <span className="qmw-msg">{t2("Your card shows here once you pick an event.")}</span>}
      </div>
      {note && label2 ? (
        <p className="qmw-stage-note">{note}</p>
      ) : (
        shown &&
        !isOwn && <p className="qmw-stage-note">{t2("Preview only — change your design in banner options.")}</p>
      )}
      {shown && (
        <div className="qmw-dsw">
          <button
            type="button"
            className="qmw-dsw-b"
            aria-label={t2("Previous banner design")}
            onClick={() => step(-1)}
          >
            <MwIcon name="left" size={16} />
          </button>
          <div className="qmw-dsw-t" aria-live="polite">
            <b className="ql-ellip">{designName}</b>
            {isOwn ? (
              <span className="qmw-dsw-own">
                <i />
                {t2("Your design")}
              </span>
            ) : (
              <button type="button" className="qmw-lnk" onClick={() => setPicked(null)}>
                {t2("Back to your design")}
              </button>
            )}
          </div>
          <button type="button" className="qmw-dsw-b" aria-label={t2("Next banner design")} onClick={() => step(1)}>
            <MwIcon name="right" size={16} />
          </button>
        </div>
      )}
      <div className={`qmw-nf${disabled || !defaultLabel ? " is-muted" : ""}`}>
        <div className="qmw-nf-hd">
          <label className="qmw-nf-lt" htmlFor={nameId}>
            {t2("Name on banner")}
          </label>
          {shown && preview && live && (
            <span className="qmw-nf-pos ql-num">
              {preview.isNew
                ? t2("New card")
                : t2("Card {n} of {total}", { n: preview.index + 1, total: preview.list.length })}
            </span>
          )}
        </div>
        <span className="qmw-inp qmw-nf-inp">
          <input
            ref={nameRef}
            id={nameId}
            value={name2}
            maxLength={BANNER_NAME_MAX}
            placeholder={defaultLabel ?? t2("Event name")}
            disabled={disabled}
            aria-describedby={helpId}
            onChange={(e) => onName(e.target.value)}
          />
          <span className="qmw-cnt ql-num" aria-hidden="true">
            {name2.length}
            {" / "}
            {BANNER_NAME_MAX}
          </span>
        </span>
        <p id={helpId} className={`qmw-help${defaultLabel && name2.trim() ? " is-one" : ""}`}>
          {state2.status === "unavailable" ? (
            <span>{t2("The gift event still saves.")}</span>
          ) : !defaultLabel ? (
            <span>{t2("Pick an event first. Empty shows the event's own name.")}</span>
          ) : name2.trim() ? (
            <>
              <span className="ql-ellip">{t2("Instead of “{name}”", { name: defaultLabel })}</span>
              <span className="qmw-sep">·</span>
              <button type="button" className="qmw-lnk" onClick={() => onName("")} disabled={disabled}>
                {t2("Reset")}
              </button>
            </>
          ) : (
            <span>{t2("Empty shows “{name}”.", { name: defaultLabel })}</span>
          )}
        </p>
        {error2 && (
          <p className="qmw-err" role="alert">
            {error2}
          </p>
        )}
      </div>
      {more}
    </aside>
  );
}
