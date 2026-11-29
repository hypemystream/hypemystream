import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { platformLabel } from "../../../data/live";
import { CxIcon, PlatformGlyph, StopGlyph } from "./icons";
import { formatDuration, giftUnitKey, MEASURED_KINDS } from "./model";
import { useT } from "@hms/i18n/react";

const whole = new Intl.NumberFormat();
const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
function formatGiftValue(value) {
  return value < 100000 ? whole.format(value) : compact.format(value);
}
function useNow(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
function Spin({ tone }) {
  return <span className={`qlc-spin${tone ? ` is-${tone}` : ""}`} aria-hidden="true" />;
}
function useCapsuleText(kind, platform, handle2, error2) {
  const t2 = useT();
  const p = platformLabel(platform);
  const at = handle2 ? `@${handle2}` : "";
  switch (kind) {
    case "nohandle":
      return { t1: t2("Not live"), t2: t2("Add your {platform} first", { platform: p }), call: null };
    case "connecting":
      return {
        t1: t2("Finding your LIVE"),
        t2: handle2
          ? t2("On {platform} as {handle}", { platform: p, handle: at })
          : t2("On {platform}", { platform: p }),
        call: null,
      };
    case "err-offline":
      return {
        t1: t2("You're not LIVE on {platform}", { platform: p }),
        t2: t2("Start your LIVE, then try again"),
        call: t2("Start your LIVE in the {platform} app, then press Try again.", { platform: p }),
      };
    case "err-notfound":
      return {
        t1: handle2 ? t2("Can't find {handle}", { handle: at }) : t2("Couldn't connect"),
        t2: t2("Check the username is right"),
        call: t2("Check it matches your {platform} profile, then press Fix username.", { platform: p }),
      };
    case "err-generic":
      return {
        t1: t2("Couldn't connect"),
        t2: error2 ?? t2("Failed to connect"),
        call: error2 ?? t2("Failed to connect"),
      };
    case "reconnecting":
      return { t1: t2("Reconnecting…"), t2: t2("Your LIVE is still going"), call: null };
    default:
      return { t1: t2("Not live"), t2: t2("Start your {platform} LIVE first", { platform: p }), call: null };
  }
}
function capClass(kind) {
  if (kind === "live") return " is-on";
  if (kind === "connecting" || kind === "reconnecting") return " is-am";
  if (kind.startsWith("err-")) return " is-er";
  return "";
}

export function LiveCapsule({ model, actions }) {
  const t2 = useT();
  const { kind, platform, handle: handle2, error: error2, isEnding } = model;
  const text2 = useCapsuleText(kind, platform, handle2, error2);
  const p = platformLabel(platform);
  const isError = kind.startsWith("err-");
  const now = useNow(kind === "live" && model.startedAt != null);
  const capRef = useRef(null);
  const t2Ref = useRef(null);
  const [clip, setClip] = useState(false);
  const callKey = isError ? `${kind}:${error2 ?? ""}` : null;
  const [closedCall, setClosedCall] = useState(null);
  useLayoutEffect(() => {
    if (!isError) return;
    const place = () => {
      const cap = capRef.current;
      const t22 = t2Ref.current;
      if (!cap) return;
      setClip(Boolean(t22?.offsetParent && t22.scrollWidth > t22.clientWidth + 1));
      const call = cap.querySelector(".qlc-ecall");
      const btn = cap.querySelector(".qlc-golive");
      if (!call || !btn || getComputedStyle(call).display === "none") return;
      const c = cap.getBoundingClientRect();
      const b = btn.getBoundingClientRect();
      const maxLeft = window.innerWidth - 16 - call.offsetWidth;
      const left = c.left > maxLeft ? maxLeft - c.left : 0;
      call.style.setProperty("--eleft", `${left}px`);
      call.style.setProperty(
        "--arrow",
        `${Math.max(16, Math.min(call.offsetWidth - 28, b.left + b.width / 2 - c.left - left - 6))}px`,
      );
    };
    place();
    const ro = new ResizeObserver(place);
    const bar = capRef.current?.closest(".ql-topbar");
    if (bar) ro.observe(bar);
    return () => ro.disconnect();
  });
  if (kind === "live") {
    const time = model.startedAt != null ? formatDuration(now - model.startedAt) : null;
    return (
      <div ref={capRef} className="qlc-cap is-on" data-st="live">
        <div className="qlc-lst is-on">
          <output className="qlc-lbadge" aria-live="polite" title={time ? t2("LIVE for {time}", { time }) : undefined}>
            <span className="qlc-dot is-live" aria-hidden="true" />
            <span className="qlc-lw2">{t2("LIVE")}</span>
            {time && (
              <span className="qlc-lt2 ql-num" aria-hidden="true">
                {time}
              </span>
            )}
          </output>
          {time && (
            <span className="qlc-ltime ql-num" aria-hidden="true">
              {time}
            </span>
          )}
          {model.giftValue != null && (
            <>
              <span className="qlc-cdiv" aria-hidden="true" />
              <span className="qlc-cdia ql-num" title={t2(giftUnitKey(model.giftUnit))}>
                <CxIcon name="diamond" size={17} />
                {formatGiftValue(model.giftValue)}
              </span>
            </>
          )}
        </div>
        <EndLiveButton platform={p} isEnding={isEnding} onEnd={actions.onEndLive} />
      </div>
    );
  }
  return (
    <div
      ref={capRef}
      className={`qlc-cap${capClass(kind)}${clip ? " is-clip" : ""}${callKey && closedCall === callKey ? " is-dis" : ""}`}
      data-st={kind === "nohandle" ? "off" : kind}
    >
      <output className="qlc-lst" aria-live="polite">
        <Orb kind={kind} />
        <span className="qlc-two">
          <span className="qlc-t1">{text2.t1}</span>
          <span ref={t2Ref} className="qlc-t2" title={kind === "err-generic" ? (error2 ?? undefined) : undefined}>
            {text2.t2}
          </span>
        </span>
      </output>
      {kind === "reconnecting" ? (
        <EndLiveButton platform={p} isEnding={isEnding} onEnd={actions.onEndLive} />
      ) : kind === "connecting" ? (
        <button
          type="button"
          className="qlc-golive is-busy"
          disabled
          title={t2("Connecting to your {platform} LIVE", { platform: p })}
        >
          <Spin />
          {t2("Connecting…")}
        </button>
      ) : kind === "nohandle" || kind === "err-notfound" ? (
        <button type="button" className="qlc-golive" onClick={(e) => actions.onEditHandle(e.currentTarget)}>
          <span className="qlc-gi">
            {kind === "nohandle" ? <PlatformGlyph platform={platform} size={15} /> : <CxIcon name="edit" size={16} />}
          </span>
          {kind === "nohandle" ? t2("Add username") : t2("Fix username")}
        </button>
      ) : (
        <button
          type="button"
          className="qlc-golive"
          onClick={actions.onGoLive}
          title={
            isError
              ? undefined
              : t2("Go LIVE: connect to your {platform} LIVE. Start your {platform} LIVE first.", { platform: p })
          }
        >
          <span className="qlc-gi">
            <CxIcon name={isError ? "restart" : "air"} size={16} />
          </span>
          {isError ? t2("Try again") : t2("Go LIVE")}
        </button>
      )}
      {isError && text2.call && (
        <div className="qlc-ecall" role="alert">
          <span className="qlc-eic">
            <CxIcon name="alert" size={16} />
          </span>
          <span className="qlc-etx">
            <b>{text2.t1}</b>
            <span>{text2.call}</span>
          </span>
          <button type="button" className="qlc-ex" aria-label={t2("Close")} onClick={() => setClosedCall(callKey)}>
            <CxIcon name="x" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function Orb({ kind }) {
  if (kind === "connecting")
    return (
      <span className="qlc-orb is-am" aria-hidden="true">
        <span className="qlc-still" />
      </span>
    );
  if (kind === "reconnecting")
    return (
      <span className="qlc-orb is-am" aria-hidden="true">
        <Spin tone="am" />
      </span>
    );
  if (kind.startsWith("err-"))
    return (
      <span className="qlc-orb is-er" aria-hidden="true">
        <CxIcon name="alert" size={15} />
      </span>
    );
  return (
    <span className="qlc-orb" aria-hidden="true">
      <span className="qlc-rg" />
    </span>
  );
}
function EndLiveButton({ platform, isEnding, onEnd }) {
  const t2 = useT();
  if (isEnding) {
    return (
      <button type="button" className="qlc-endlive" disabled>
        <Spin tone="lt" />
        {t2("Stopping...")}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="qlc-endlive"
      aria-label={t2("End LIVE")}
      title={t2("Stops gifts reaching your game. Your {platform} LIVE keeps going.", { platform })}
      onClick={onEnd}
    >
      <StopGlyph />
      <span className="qlc-endw-l">{t2("End LIVE")}</span>
      <span className="qlc-endw-s">{t2("End")}</span>
    </button>
  );
}

export function CapsuleGhosts({ platform, handle: handle2, giftUnit }) {
  return (
    <>
      {MEASURED_KINDS.map((kind) => (
        <Ghost
          key={kind}
          kind={kind === "off" && !handle2 ? "nohandle" : kind}
          measured={kind}
          platform={platform}
          handle={handle2}
          giftUnit={giftUnit}
        />
      ))}
    </>
  );
}

function Ghost({ kind, measured, platform, handle: handle2, giftUnit }) {
  const t2 = useT();
  const text2 = useCapsuleText(kind, platform, handle2, null);
  if (kind === "live") {
    return (
      <span className="qlc-cap is-on is-ghost" data-st={measured} aria-hidden="true">
        <span className="qlc-lst is-on">
          <span className="qlc-lbadge">
            <span className="qlc-dot is-live" />
            <span className="qlc-lw2">{t2("LIVE")}</span>
            <span className="qlc-lt2 ql-num">0:00:00</span>
          </span>
          <span className="qlc-ltime ql-num">0:00:00</span>
          {giftUnit !== "none" && (
            <>
              <span className="qlc-cdiv" />
              <span className="qlc-cdia ql-num">
                <CxIcon name="diamond" size={17} />
                99,999
              </span>
            </>
          )}
        </span>
        <span className="qlc-endlive">
          <StopGlyph />
          <span className="qlc-endw-l">{t2("End LIVE")}</span>
          <span className="qlc-endw-s">{t2("End")}</span>
        </span>
      </span>
    );
  }
  const button =
    kind === "reconnecting" ? (
      <span className="qlc-endlive">
        <StopGlyph />
        <span className="qlc-endw-l">{t2("End LIVE")}</span>
        <span className="qlc-endw-s">{t2("End")}</span>
      </span>
    ) : kind === "connecting" ? (
      <span className="qlc-golive is-busy">
        <Spin />
        {t2("Connecting…")}
      </span>
    ) : (
      <span className="qlc-golive">
        <span className="qlc-gi">
          <CxIcon name="air" size={16} />
        </span>
        {kind === "nohandle"
          ? t2("Add username")
          : kind === "err-notfound"
            ? t2("Fix username")
            : kind.startsWith("err-")
              ? t2("Try again")
              : t2("Go LIVE")}
      </span>
    );
  return (
    <span className={`qlc-cap is-ghost${capClass(kind)}`} data-st={measured} aria-hidden="true">
      <span className="qlc-lst">
        <Orb kind={kind} />
        <span className="qlc-two">
          <span className="qlc-t1">{text2.t1}</span>
          <span className="qlc-t2">{kind === "err-generic" ? "" : text2.t2}</span>
        </span>
      </span>
      {button}
    </span>
  );
}
