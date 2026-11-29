import { useState } from "react";
import { QgIcon } from "./QgIcons";
import { QgDialog } from "./QgPopover";
import { useT } from "@hms/i18n/react";

export function KeyTimingButton({ ctl }) {
  const t2 = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="ql-btn ql-btn-secondary ql-btn-sm"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t2("Key timing")}
        title={t2("Key timing")}
      >
        <QgIcon name="keyboard" size={16} />
        <span className="qg-share-l">{t2("Key timing")}</span>
      </button>
      {open && <KeyTimingDialog ctl={ctl} onClose={() => setOpen(false)} />}
    </>
  );
}

function KeyTimingDialog({ ctl, onClose }) {
  const t2 = useT();
  const { game: game2, platform } = ctl.page;
  const {
    keyboardGapMs,
    setKeyboardGapMs,
    savingKeyboardGap,
    handleSaveKeyboardGap,
    cloningDefaults,
    cloneDefaultsMsg,
    handleCopyKeyboardDefaults,
  } = ctl.keyboard;
  return (
    <QgDialog
      title={t2("Key timing")}
      onClose={onClose}
      className="qg-keys"
      footer={
        <button type="button" className="ql-btn ql-btn-secondary ql-btn-sm" onClick={onClose}>
          {t2("Done")}
        </button>
      }
    >
      <p>
        <b>{t2("Keyboard games use keys, not events.")}</b>{" "}
        {t2("Each gift event presses a key in the focused game window.")}
      </p>
      <div className="qg-kset">
        <label htmlFor="qg-kgap">{t2("Gap between queued presses (ms):")}</label>
        <div className="qg-krow">
          <input
            id="qg-kgap"
            className="qg-inp"
            type="number"
            min={0}
            max={10000}
            value={keyboardGapMs}
            onChange={(e) => setKeyboardGapMs(Number.parseInt(e.target.value, 10) || 0)}
            title={t2(
              "When streak gifts fire this mapping multiple times in a row, how long to wait between each press. 250ms is a safe default.",
            )}
          />
          <button
            type="button"
            className="ql-btn ql-btn-secondary ql-btn-sm"
            onClick={handleSaveKeyboardGap}
            disabled={savingKeyboardGap}
          >
            {savingKeyboardGap ? t2("Saving…") : t2("Save")}
          </button>
        </div>
        <span>{t2("Admin default: {value}ms", { value: game2.keyboardGapMs ?? 250 })}</span>
      </div>
      <div className="qg-kset">
        <span className="qg-klabel">{t2("Suggested keys")}</span>
        <button
          type="button"
          className="ql-btn ql-btn-secondary ql-btn-sm qg-kbtn"
          onClick={handleCopyKeyboardDefaults}
          disabled={cloningDefaults}
        >
          <QgIcon name="keyboard" size={16} />
          {cloningDefaults ? t2("Copying…") : t2("Copy Defaults")}
        </button>
        <span>
          {platform === "youtube"
            ? t2("Create one mapping per admin default keybind (trigger defaults to subscribe — edit per row)")
            : t2("Create one mapping per admin default keybind (trigger defaults to follower — edit per row)")}
        </span>
        {cloneDefaultsMsg && <output className="qg-kmsg">{cloneDefaultsMsg}</output>}
      </div>
    </QgDialog>
  );
}
