import { useId, useRef, useState } from "react";
import { Rich } from "../banner-editor/text";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter } from "../popups/QuietSheet";
import { PopIcon } from "../popups/icons";
import { QsCopyFailed } from "../system/InlineStates";
import { useMuteGuideHidden } from "./mute-model";
import { MUTE_WHEEL_SOURCE_SIZE } from "@hms/api-contract";
import { useT } from "@hms/i18n/react";

export function MwCopyGuide({ url, copied, onCopy, onRegenerate, onClose }) {
  const t = useT();
  const titleId = useId();
  const doneRef = useRef(null);
  const [hidden, setHidden] = useMuteGuideHidden();
  const [status, setStatus] = useState(copied === true ? "copied" : copied === false ? "error" : "idle");
  const { width, height } = MUTE_WHEEL_SOURCE_SIZE;
  const size = `${width} × ${height}`;
  const copy = async () => {
    setStatus("busy");
    setStatus((await onCopy()) ? "copied" : "error");
  };
  return (
    <QuietSheet size="m" labelledBy={titleId} onEscape={onClose} initialFocus={doneRef} className="qmu-guide">
      <SheetHeader
        lead={<SheetBadge icon="link" tone={status === "copied" ? "success" : "accent"} />}
        title={t("Add Mute Wheel to your stream")}
        titleId={titleId}
        lede={
          status === "copied"
            ? t("Link copied. Paste it into your streaming app.")
            : t("Copy the link, then paste it into your streaming app.")
        }
        onClose={onClose}
      />
      <SheetBody className="qmu-guide-body">
        <div className="qmu-guide-link">
          <span className="qmu-guide-url">{url ?? t("Your link appears after the first copy.")}</span>
          <button type="button" className="qp-btn qp-sec" disabled={status === "busy"} onClick={() => void copy()}>
            <PopIcon name={status === "copied" ? "check" : "copy"} className="qp-i" />
            <span aria-live="polite">{status === "copied" ? t("Copied") : t("Copy link")}</span>
          </button>
        </div>
        {status === "error" && <QsCopyFailed />}
        <div className="qmu-guide-size">
          <span className="qmu-lab">{t("Recommended size")}</span>
          <span className="qmu-guide-sizev ql-num">{size}</span>
          <span className="qmu-hint">{t("LIVE Studio uses this size by default. OBS asks you to enter it.")}</span>
        </div>
        <div className="qmu-guide-apps">
          <section className="qmu-guide-app">
            <h3>OBS Studio</h3>
            <ol>
              <li>
                <Rich text={t("Under **Sources**, click **+** and add a **Browser source**.")} />
              </li>
              <li>
                <Rich text={t("Paste the link into **URL**.")} />
              </li>
              <li>
                <Rich text={t("Set **Width** to {width} and **Height** to {height}.", { width, height })} />
              </li>
              <li>
                <Rich
                  text={t("Tick **Control audio via OBS** to hear the spin sounds on stream, then click **OK**.")}
                />
              </li>
            </ol>
          </section>
          <section className="qmu-guide-app">
            <h3>TikTok LIVE Studio</h3>
            <ol>
              <li>
                <Rich text={t("Add a source and choose **Link**.")} />
              </li>
              <li>{t("Paste the link.")}</li>
            </ol>
            <p className="qmu-hint">{t("Menu names can differ between LIVE Studio versions.")}</p>
          </section>
        </div>
        <p className="qmu-guide-tip">
          <PopIcon name="shield" className="qp-i" />
          <span>{t("Keep the link private: anyone with it can show your Mute Wheel.")}</span>
          <button type="button" className="qp-linkbtn" onClick={onRegenerate}>
            {t("Regenerate link")}
          </button>
        </p>
      </SheetBody>
      <SheetFooter>
        <label className="qp-chk">
          <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
          <span>{t("Don't show again")}</span>
        </label>
        <span className="qp-sp" />
        <button type="button" ref={doneRef} className="qp-btn qp-pri" onClick={onClose}>
          {t("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
