import { useRef, useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { BANNER_SOURCE_SIZE } from "../../../../../shared/banner-v2/types";
import { useCopyGuideHidden } from "../../../lib/copy-guide-pref";
import { BneIcon, BannerTarget } from "./icons";
import { Rich } from "./text";
import { useT } from "@hms/i18n/react";

export function AddToStreamSheet({
  link,
  gameId,
  gameName,
  layoutName,
  size = BANNER_SOURCE_SIZE,
  customSize = false,
  onClose,
}) {
  const t = useT();
  const [guideHidden, setGuideHidden] = useCopyGuideHidden("banner");
  const dialogRef = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const [regenerated, setRegenerated] = useState("idle");
  const focusNext = useRef(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector("[data-autofocus]")?.focus();
    return () => opener?.focus();
  }, []);
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target) dialogRef.current?.querySelector(`[data-focus="${target}"]`)?.focus();
  });
  const cancelConfirm = useCallback(() => {
    focusNext.current = "leak";
    setConfirming(false);
  }, []);
  const confirmingRef = useRef(confirming);
  confirmingRef.current = confirming;
  useEffect(() => {
    const onDocKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented || dialogRef.current?.contains(e.target)) return;
      e.preventDefault();
      if (confirmingRef.current) cancelConfirm();
      else onClose();
    };
    document.addEventListener("keydown", onDocKey);
    return () => document.removeEventListener("keydown", onDocKey);
  }, [onClose, cancelConfirm]);
  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      e.preventDefault();
      if (confirming) cancelConfirm();
      else onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const focusable = [...(dialogRef.current?.querySelectorAll("button:not([disabled]), [href], input") ?? [])];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  const copyLabel =
    link.copyStatus === "copied" ? t("Copied") : link.copyStatus === "error" ? t("Copy failed") : t("Copy link");
  return createPortal(
    <div className="bne-sheet-layer">
      <button type="button" className="bne-scrim" tabIndex={-1} aria-hidden="true" onClick={onClose} />
      <dialog
        ref={dialogRef}
        open
        className="bne-sheet"
        aria-modal="true"
        aria-labelledby="bne-sheet-t"
        onKeyDown={onKeyDown}
      >
        <div className="bne-sh">
          <div>
            <h2 id="bne-sheet-t">{t("Add the banner to your stream")}</h2>
            <p>{t("Do this once. The same link works for every game you play.")}</p>
          </div>
          <button type="button" className="bne-iconbtn" aria-label={t("Close")} onClick={onClose}>
            <BneIcon name="x" />
          </button>
        </div>
        <div className="bne-sb">
          <div className="bne-stp">
            <span className="bne-stp-n">1</span>
            <div>
              <h3>{t("Copy your banner link")}</h3>
              <div className="bne-link">
                <BneIcon name="lock" />
                <code aria-label={t("Your private banner link, hidden")}>{link.maskedUrl}</code>
                <button
                  type="button"
                  className="bne-btn bne-btn--pri"
                  data-autofocus
                  disabled={!link.available}
                  onClick={() => void link.copy()}
                >
                  <BneIcon name={link.copyStatus === "copied" ? "check" : "copy"} />
                  <span aria-live="polite">{copyLabel}</span>
                </button>
              </div>
              <div className="bne-facts">
                <div className="bne-fact">
                  <BneIcon name="shield" />
                  <div>
                    <b>{t("Keep it private.")}</b>{" "}
                    {t("Anyone with this link can show your banner, so don't show it on stream.")}
                  </div>
                </div>
                <div className="bne-fact">
                  <BneIcon name="game" />
                  <div>
                    <b>{t("It follows the game you're live with.")}</b>{" "}
                    {t("Copying here also switches it to this game.")}
                    <span className="bne-now">
                      <span className={`bne-dot${link.activeGameId === gameId ? " is-on" : ""}`} aria-hidden="true" />
                      <span>
                        <BannerTarget link={link} gameId={gameId} gameName={gameName} />
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="bne-stp">
            <span className="bne-stp-n">2</span>
            <div>
              <h3>{t("Paste it into your streaming app")}</h3>
              <div className={`bne-sizecall${customSize ? " is-custom" : ""}`}>
                <BneIcon name={customSize ? "warn" : "info"} />
                <div>
                  <b className="ql-num">
                    {customSize
                      ? t("{layout} needs a custom size: {width} × {height}", {
                          layout: layoutName ?? t("Vertical"),
                          width: size.width,
                          height: size.height,
                        })
                      : t("Size: {width} × {height}", { width: size.width, height: size.height })}
                  </b>{" "}
                  {customSize
                    ? t(
                        "Set it in both apps. It's a different size from Scenes and Carousel, so change it again if you switch layouts.",
                      )
                    : t("LIVE Studio uses this size by default. OBS asks you to enter it.")}
                </div>
              </div>
              <div className="bne-apps">
                <div className="bne-app">
                  <h4>
                    <BneIcon name="cast" />
                    OBS Studio
                  </h4>
                  <ol className="bne-ol">
                    <li>
                      <Rich text={t("Under **Sources**, click **+** and add a **Browser** source.")} />
                    </li>
                    <li>
                      <Rich text={t("Paste the link into **URL**.")} />
                    </li>
                    <li>
                      <Rich
                        text={t("Set **Width** to {width} and **Height** to {height}, then click **OK**.", {
                          width: size.width,
                          height: size.height,
                        })}
                      />
                    </li>
                    <li>{t("Drag the banner to where you want it.")}</li>
                  </ol>
                </div>
                <div className="bne-app">
                  <h4>
                    <BneIcon name="cast" />
                    TikTok LIVE Studio
                  </h4>
                  <ol className="bne-ol">
                    <li>
                      <Rich text={t("Add a source and choose **Link**.")} />
                    </li>
                    <li>{t("Paste the link.")}</li>
                    {customSize && (
                      <li>
                        <Rich
                          text={t("Turn on **Custom resolution** and set it to {width} × {height}.", {
                            width: size.width,
                            height: size.height,
                          })}
                        />
                      </li>
                    )}
                    <li>{t("Drag the banner to where you want it.")}</li>
                  </ol>
                  <p className="bne-app-note">{t("Menu names can differ between LIVE Studio versions.")}</p>
                </div>
              </div>
              <div className="bne-tip">
                <BneIcon name="palette" />
                <span>
                  <Rich
                    text={t("Want the cards to float over your game? Pick the **Transparent** background in **Look**.")}
                  />
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="bne-sf">
          {confirming ? (
            <div className="bne-confirm" role="alertdialog" aria-labelledby="bne-confirm-t">
              <BneIcon name="warn" />
              <div>
                <b id="bne-confirm-t">{t("Make a new link?")}</b>
                {t("Your old link stops working right away. Paste the new one into OBS or LIVE Studio.")}
              </div>
              <button
                type="button"
                className="bne-btn bne-btn--sec bne-btn--sm"
                data-focus="cancel"
                onClick={cancelConfirm}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="bne-btn bne-btn--dng bne-btn--sm"
                disabled={link.regenerating}
                onClick={async () => {
                  const ok = await link.regenerate();
                  focusNext.current = "done";
                  setRegenerated(ok ? "done" : "error");
                  setConfirming(false);
                }}
              >
                {t("Make new link")}
              </button>
            </div>
          ) : (
            <>
              <span className="bne-lk" aria-live="polite">
                {regenerated === "done" ? (
                  <span className="bne-ok">{t("New link ready. Copy it into your streaming app.")}</span>
                ) : regenerated === "error" ? (
                  <span className="bne-err">{t("Couldn't make a new link. Please try again.")}</span>
                ) : (
                  <>
                    {t("Link leaked?")}{" "}
                    <button
                      type="button"
                      title={t("Your old link stops working right away")}
                      data-focus="leak"
                      disabled={!link.available}
                      onClick={() => {
                        focusNext.current = "cancel";
                        setConfirming(true);
                      }}
                    >
                      {t("Make a new link…")}
                    </button>
                  </>
                )}
              </span>
              <span className="bne-sp" />
              <label className="bne-dontshow">
                <input type="checkbox" checked={guideHidden} onChange={(e) => setGuideHidden(e.target.checked)} />
                <span>{t("Don't show again")}</span>
              </label>
              <button type="button" className="bne-btn bne-btn--sec" data-focus="done" onClick={onClose}>
                {t("Done")}
              </button>
            </>
          )}
        </div>
      </dialog>
    </div>,
    document.body,
  );
}
