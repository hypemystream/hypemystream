import { useState, useRef, useEffect, useCallback, useId } from "react";
import { useCopyGuideHidden } from "../../lib/copy-guide-pref";
import { Rich } from "../launcher/banner-editor/text";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter } from "../launcher/popups/QuietSheet";
import { PopIcon } from "../launcher/popups/icons";
import { useT } from "@hms/i18n/react";
import { luckySourceSize } from "@hms/lucky";

function useLuckyCopyUrl(url) {
  const [status, setStatus] = useState("idle");
  const timerRef = useRef(null);
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );
  const copy = useCallback(async () => {
    setStatus("busy");
    let next = "error";
    try {
      const value = typeof url === "function" ? await url() : url;
      if (value) {
        const result = await window.api.copyText(value);
        if (result.ok) next = "copied";
      }
    } catch {
      next = "error";
    }
    setStatus(next);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus("idle"), 1800);
    return next === "copied";
  }, [url]);
  return { status, copy };
}

export function LuckyCopyUrlButton({ url, className, title, onOpenGuide, disabled = false }) {
  const t = useT();
  const [hidden] = useCopyGuideHidden("lucky");
  const { status, copy } = useLuckyCopyUrl(url);
  const label = status === "copied" ? t("Copied") : status === "error" ? t("Copy failed") : t("Copy OBS URL");
  return (
    <button
      type="button"
      className={className}
      title={title}
      disabled={disabled || status === "busy"}
      onClick={async () => {
        const copied = await copy();
        if (!hidden) onOpenGuide(copied);
      }}
    >
      <span aria-live="polite">{label}</span>
    </button>
  );
}

export function LuckyHowToLink({ onOpen, className }) {
  const t = useT();
  return (
    <button
      type="button"
      className={`lkcg-how${className ? ` ${className}` : ""}`}
      title={t("How to add it in OBS or TikTok LIVE Studio")}
      onClick={onOpen}
    >
      {t("How to add it")}
    </button>
  );
}

export function LuckyCopyGuide({ kind, design, url, copied, onClose }) {
  const t = useT();
  const titleId = useId();
  const [hidden, setHidden] = useCopyGuideHidden("lucky");
  const { status, copy } = useLuckyCopyUrl(url);
  const { width, height } = luckySourceSize();
  const name = kind === "wheel" ? t("Lucky Wheel") : t("Lucky Cards");
  const doneRef = useRef(null);
  const shownCopied = status === "copied" || (status === "idle" && copied);
  const copyLabel =
    status === "copied"
      ? t("Copied")
      : status === "error"
        ? t("Copy failed")
        : shownCopied
          ? t("Copy again")
          : t("Copy link");
  const size = `${width} × ${height}`;
  return (
    <QuietSheet size="m" labelledBy={titleId} onEscape={onClose} initialFocus={doneRef} className="lkcg">
      <SheetHeader
        lead={<SheetBadge icon="link" tone={shownCopied ? "success" : "accent"} />}
        title={t("Add {name} to your stream", { name })}
        titleId={titleId}
        lede={
          shownCopied
            ? t("Link copied. Paste it into your streaming app.")
            : t("Copy the link, then paste it into your streaming app.")
        }
        onClose={onClose}
      />
      <SheetBody className="lkcg-body">
        <div className="lkcg-size">
          <span className="lkcg-size-l">{t("Recommended size")}</span>
          <span className="lkcg-size-v ql-num">{size}</span>
          <span className="lkcg-size-h">{t("LIVE Studio uses this size by default. OBS asks you to enter it.")}</span>
        </div>
        <div className="lkcg-apps">
          <section className="lkcg-app">
            <h3>OBS Studio</h3>
            <ol>
              <li>
                <Rich text={t("Under **Sources**, click **+** and add a **Browser** source.")} />
              </li>
              <li>
                <Rich text={t("Paste the link into **URL**.")} />
              </li>
              <li>
                <Rich
                  text={t("Set **Width** to {width} and **Height** to {height}, then click **OK**.", { width, height })}
                />
              </li>
            </ol>
          </section>
          <section className="lkcg-app">
            <h3>TikTok LIVE Studio</h3>
            <ol>
              <li>
                <Rich text={t("Add a source and choose **Link**.")} />
              </li>
              <li>{t("Paste the link.")}</li>
            </ol>
            <p className="lkcg-note">{t("Menu names can differ between LIVE Studio versions.")}</p>
          </section>
        </div>
        <p className="lkcg-tip">
          <PopIcon name="shield" className="qp-i" />
          <span>
            {t(
              "Keep the link private: anyone with it can show your widget. Keep it clear of your banner strip and alerts.",
            )}
          </span>
        </p>
      </SheetBody>
      <SheetFooter className="lkcg-foot">
        <label className="qp-chk lkcg-chk">
          <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
          <span>{t("Don't show again")}</span>
        </label>
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" disabled={status === "busy"} onClick={() => void copy()}>
          <PopIcon name={status === "copied" ? "check" : "copy"} className="qp-i" />
          <span aria-live="polite">{copyLabel}</span>
        </button>
        <button type="button" ref={doneRef} className="qp-btn qp-pri" onClick={onClose}>
          {t("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
