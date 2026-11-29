import { useState, useRef } from "react";
import { setCopyGuideHidden } from "../../../lib/copy-guide-pref";
import { Rich } from "../banner-editor/text";
import { QuietSheet, SheetHeader, SheetBody, SheetFooter } from "../popups/QuietSheet";
import { OvlIcon } from "./icons";
import { copyGuideHidden } from "./model";
import { useT } from "@hms/i18n/react";

export function CopyGuide({ name, size, copied, onCopy, onClose }) {
  const t = useT();
  const [hide, setHide] = useState(() => copyGuideHidden());
  const doneRef = useRef(null);
  const w = size.width;
  const h = size.height;
  return (
    <QuietSheet size="l" labelledBy="ovl-guide-t" onEscape={onClose} initialFocus={doneRef} className="ovl-guide">
      <SheetHeader
        titleId="ovl-guide-t"
        title={t("Add {name} to your stream", { name })}
        lede={t("Do this once. After that, change the overlay here any time and your stream updates by itself.")}
        onClose={onClose}
      />
      <SheetBody>
        {copied && (
          <output className="ovl-g-copied">
            <OvlIcon name="check" size={16} />
            {t("Link copied. Paste it into your streaming app.")}
          </output>
        )}
        <div className="ovl-g-size">
          <OvlIcon name="monitor" size={20} />
          <b>
            {w}
            {" × "}
            {h}
          </b>
          <span>{t("LIVE Studio uses this size by default. OBS asks you to enter it.")}</span>
        </div>
        <div className="ovl-g-apps">
          <section className="ovl-g-app">
            <h3>
              <OvlIcon name="cast" size={16} />
              OBS Studio
            </h3>
            <ol>
              <li>
                <Rich text={t("Under **Sources**, click **+** and pick **Browser**.")} />
              </li>
              <li>
                <Rich text={t("Paste the link into **URL**.")} />
              </li>
              <li>
                <Rich text={t("Set **Width** to {w} and **Height** to {h}, then click **OK**.", { w, h })} />
              </li>
              <li>{t("Drag it to where you want it on your stream.")}</li>
            </ol>
          </section>
          <section className="ovl-g-app">
            <h3>
              <OvlIcon name="cast" size={16} />
              TikTok LIVE Studio
            </h3>
            <ol>
              <li>
                <Rich text={t("Add a source and choose **Link** (a web or browser source).")} />
              </li>
              <li>{t("Paste the link.")}</li>
              <li>{t("Drag it to where you want it on your stream.")}</li>
            </ol>
            <p className="ovl-g-note">{t("Menu names can differ between LIVE Studio versions.")}</p>
          </section>
        </div>
        <p className="ovl-g-private">
          <OvlIcon name="shield" size={14} />{" "}
          {t(
            "Keep the link private: anyone with it can show this overlay. Get a new link from the ⋯ menu if it leaks.",
          )}
        </p>
      </SheetBody>
      <SheetFooter>
        <label className="ovl-g-check">
          <input
            type="checkbox"
            checked={hide}
            onChange={(e) => {
              const next = e.currentTarget.checked;
              setHide(next);
              setCopyGuideHidden(next);
            }}
          />
          {t("Don't show again when I copy a link")}
        </label>
        {!copied && (
          <button type="button" className="ovl-btn ovl-btn-sec" onClick={onCopy}>
            {t("Copy link")}
          </button>
        )}
        <button ref={doneRef} type="button" className="ovl-btn ovl-btn-pri" onClick={onClose}>
          {t("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
