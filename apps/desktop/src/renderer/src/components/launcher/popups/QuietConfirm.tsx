import { useId, useRef } from "react";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter, Spinner } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function QuietConfirm({
  icon,
  tone = "neutral",
  title,
  lede,
  children,
  confirmLabel,
  pendingLabel,
  onConfirm,
  onCancel,
  cancelLabel,
  danger = false,
  pending: pending2 = false,
  confirmDisabled = false,
  error: error2,
  size: size2 = "s",
  footerStart,
  extra,
  noCancel = false,
  hideConfirm = false,
  alert = true,
}) {
  const t2 = useT();
  const titleId = useId();
  const bodyId = useId();
  const cancelRef = useRef(null);
  return (
    <QuietSheet
      size={size2}
      role={alert ? "alertdialog" : "dialog"}
      labelledBy={titleId}
      describedBy={children ? bodyId : undefined}
      onEscape={pending2 ? undefined : onCancel}
      initialFocus={noCancel ? undefined : cancelRef}
      className="qp-confirm"
    >
      <SheetHeader lead={<SheetBadge icon={icon} tone={tone} />} title={title} titleId={titleId} lede={lede} />
      {(children || error2) && (
        <SheetBody id={bodyId}>
          {children}
          {error2 && (
            <p className="qp-error" role="alert">
              <PopIcon name="warn" />
              <span>{error2}</span>
            </p>
          )}
        </SheetBody>
      )}
      <SheetFooter className={footerStart ? undefined : "qp-sf--end"}>
        {footerStart}
        {footerStart && <span className="qp-sp" />}
        {extra}
        {!noCancel && (
          <button ref={cancelRef} type="button" className="qp-btn qp-sec" onClick={onCancel} disabled={pending2}>
            {cancelLabel ?? t2("Cancel")}
          </button>
        )}
        {!hideConfirm && (
          <button
            type="button"
            className={`qp-btn ${danger ? "qp-dng" : "qp-pri"}`}
            onClick={onConfirm}
            disabled={pending2 || confirmDisabled}
          >
            {pending2 && <Spinner />}
            {pending2 && pendingLabel ? pendingLabel : confirmLabel}
          </button>
        )}
      </SheetFooter>
    </QuietSheet>
  );
}

export function QuietDone({ title, children, onDone, doneLabel, icon = "check", tone = "success", size: size2 = "s" }) {
  const t2 = useT();
  const titleId = useId();
  const doneRef = useRef(null);
  return (
    <QuietSheet size={size2} labelledBy={titleId} onEscape={onDone} initialFocus={doneRef} className="qp-confirm">
      <SheetHeader lead={<SheetBadge icon={icon} tone={tone} />} title={title} titleId={titleId} />
      {children && <SheetBody>{children}</SheetBody>}
      <SheetFooter className="qp-sf--end">
        <button ref={doneRef} type="button" className="qp-btn qp-pri" onClick={onDone}>
          {doneLabel ?? t2("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
