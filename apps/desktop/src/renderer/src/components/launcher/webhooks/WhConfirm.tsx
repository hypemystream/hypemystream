import { useRef, useState } from "react";
import { QgDialog } from "../quiet-game/QgPopover";
import { WhIcon } from "./WhIcons";
import { useT } from "@hms/i18n/react";

export function WhConfirm({ title, body, confirmLabel, cancelLabel, icon = true, onConfirm, onCancel }) {
  const t = useT();
  const cancelRef = useRef(null);
  const [busy, setBusy] = useState(false);
  return (
    <QgDialog
      title={title}
      role="alertdialog"
      className="qwh-dlg"
      initialFocus={cancelRef}
      onClose={() => {
        if (!busy) onCancel();
      }}
      footer={
        <>
          <button ref={cancelRef} type="button" className="we-btn we-sec" onClick={onCancel} disabled={busy}>
            {cancelLabel ?? t("Cancel")}
          </button>
          <button
            type="button"
            className="we-btn we-dng"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {icon && <WhIcon name="trash" size={16} />}
            {confirmLabel}
          </button>
        </>
      }
    >
      {body}
    </QgDialog>
  );
}
