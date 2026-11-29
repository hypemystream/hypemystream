import { useRef, useId, useState } from "react";
import { QgDialog } from "../quiet-game/QgPopover";
import { useT } from "@hms/i18n/react";

export function WhPrompt({ title, label, initial, placeholder, maxLength, confirmLabel, onConfirm, onCancel }) {
  const t = useT();
  const inputRef = useRef(null);
  const inputId = useId();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm(value);
    } finally {
      setBusy(false);
    }
  };
  return (
    <QgDialog
      title={title}
      className="qwh-dlg qwh-prompt"
      initialFocus={inputRef}
      onClose={() => {
        if (!busy) onCancel();
      }}
      footer={
        <>
          <button type="button" className="we-btn we-sec" onClick={onCancel} disabled={busy}>
            {t("Cancel")}
          </button>
          <button type="button" className="we-btn we-pri" disabled={busy} onClick={() => void submit()}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <label className="qwh-fld" htmlFor={inputId}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        className="qwh-in"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
        }}
      />
    </QgDialog>
  );
}
