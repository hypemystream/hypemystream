import { createContext, useId, useContext } from "react";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter } from "../launcher/popups/QuietSheet";

export function useLuckyQuiet() {
  return true;
}

const SheetContext = createContext(false);

export function LuckyModalFrame(props) {
  return <QuietFrame {...props} />;
}

function QuietFrame({ title, size = "m", icon = "edit", sheetClassName, onClose, footer, children }) {
  const titleId = useId();
  return (
    <SheetContext.Provider value>
      <QuietSheet
        size={size}
        labelledBy={titleId}
        onEscape={onClose}
        className={`lkq-sheet${sheetClassName ? ` ${sheetClassName}` : ""}`}
      >
        <SheetHeader
          lead={<SheetBadge icon={icon} tone="accent" />}
          title={title}
          titleId={titleId}
          onClose={onClose}
        />
        <SheetBody className="lkq-sheet-body">{children}</SheetBody>
        <SheetFooter className="lkq-sheet-foot">{footer}</SheetFooter>
      </QuietSheet>
    </SheetContext.Provider>
  );
}

export function LuckyModalButton({ variant, onClick, disabled, children }) {
  const quiet = useContext(SheetContext);
  const className = quiet
    ? `qp-btn ${variant === "save" ? "qp-pri" : "qp-sec"}`
    : variant === "save"
      ? "mapping-modal-save"
      : "mapping-modal-cancel";
  return (
    <button type="button" className={className} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function LuckyModalError({ children }) {
  const quiet = useContext(SheetContext);
  return <span className={quiet ? "mapping-modal-error lkq-sheet-error" : "mapping-modal-error"}>{children}</span>;
}
