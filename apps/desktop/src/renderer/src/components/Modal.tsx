import { useId, useRef, useEffect, useCallback } from "react";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody } from "./launcher/popups/QuietSheet";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";

const TITLE_ID = "modal-title";

export function Modal(props) {
  const quietLauncher = useQuietPopups();
  return quietLauncher ? <QuietModal {...props} /> : <ClassicModal {...props} />;
}

function QuietModal({ title, onClose, children, quiet }) {
  const titleId = useId();
  return (
    <QuietSheet size={quiet?.size ?? "m"} labelledBy={titleId} onEscape={onClose} className="qp-legacy">
      <SheetHeader
        lead={quiet?.icon ? <SheetBadge icon={quiet.icon} tone={quiet.tone} /> : undefined}
        title={title}
        titleId={titleId}
        onClose={onClose}
      />
      <SheetBody>{children}</SheetBody>
    </QuietSheet>
  );
}
function ClassicModal({ title, onClose, children }) {
  const overlayRef = useRef(null);
  const containerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);
  const handleKeyDownTrap = useCallback((e) => {
    if (e.key !== "Tab") return;
    const container = containerRef.current;
    if (!container) return;
    const focusable = container.querySelectorAll(
      'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }, []);
  useEffect(() => {
    containerRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };
  const handleOverlayKeyDown = (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === overlayRef.current) onClose();
  };
  return (
    <div
      className="modal-overlay"
      ref={overlayRef}
      onClick={handleOverlayClick}
      onKeyDown={handleOverlayKeyDown}
      aria-modal="true"
      aria-labelledby={TITLE_ID}
    >
      <div className="modal-container" ref={containerRef} tabIndex={-1} onKeyDown={handleKeyDownTrap}>
        <div className="modal-header">
          <h2 id={TITLE_ID} className="modal-title">
            {title}
          </h2>
          <button type="button" className="modal-close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
