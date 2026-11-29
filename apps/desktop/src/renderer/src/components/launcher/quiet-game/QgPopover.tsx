import { useRef, useState, useLayoutEffect, useEffect } from "react";
import { createPortal } from "react-dom";
import { QgIcon } from "./QgIcons";
import { useT } from "@hms/i18n/react";

const ITEM_SELECTOR = '[role="menuitem"]:not(:disabled), [role="menuitemradio"]:not(:disabled)';

export function QgPopover({ anchor, onClose, align = "left", label: label2, className, children }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const placed = pos !== null;
  useLayoutEffect(() => {
    const pop = ref.current;
    if (!pop) return;
    const r = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const below = r.bottom + 6;
    const top = below + h > window.innerHeight - 8 && r.top - h - 6 > 8 ? r.top - h - 6 : below;
    const wanted = align === "right" ? r.right - w : r.left;
    setPos({ top, left: Math.max(8, Math.min(window.innerWidth - w - 8, wanted)) });
  }, [anchor, align]);
  useEffect(() => {
    if (!placed) return;
    const pop = ref.current;
    const first = pop?.querySelector(ITEM_SELECTOR) ?? pop;
    first?.focus({ preventScroll: true });
  }, [placed]);
  useLayoutEffect(() => {
    const pop = ref.current;
    return () => {
      if (pop?.contains(document.activeElement) && anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);
  useEffect(() => {
    const onPointer = (e) => {
      const target = e.target;
      if (ref.current?.contains(target) || anchor.contains(target)) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    const onScroll = (e) => {
      if (ref.current?.contains(e.target)) return;
      onClose();
    };
    window.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [anchor, onClose]);
  const onMenuKey = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    const items2 = Array.from(ref.current?.querySelectorAll(ITEM_SELECTOR) ?? []);
    if (items2.length === 0) return;
    const at = items2.indexOf(document.activeElement);
    let next;
    switch (e.key) {
      case "ArrowDown":
        next = items2[(at + 1) % items2.length];
        break;
      case "ArrowUp":
        next = items2[at <= 0 ? items2.length - 1 : at - 1];
        break;
      case "Home":
        next = items2[0];
        break;
      case "End":
        next = items2[items2.length - 1];
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
    next?.focus({ preventScroll: true });
  };
  return createPortal(
    <div
      ref={ref}
      className={`qg-pop${className ? ` ${className}` : ""}`}
      role="menu"
      aria-label={label2}
      tabIndex={-1}
      onKeyDown={onMenuKey}
      style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden", top: 0, left: 0 }}
    >
      {children}
    </div>,
    document.body,
  );
}

export function QgMenuHead({ children }) {
  return <div className="qg-pop-head">{children}</div>;
}

export function QgMenuRule() {
  return <hr className="qg-pop-rule" />;
}

export function QgMenuItem({ icon, onClick, disabled, danger, checked, note, title, children }) {
  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={checked}
      tabIndex={-1}
      className={`qg-pop-item${danger ? " is-danger" : ""}${checked ? " is-on" : ""}`}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {typeof icon === "string" ? <QgIcon name={icon} size={16} /> : icon}
      <span className="qg-pop-label">{children}</span>
      {note != null && <em className="qg-pop-note">{note}</em>}
    </button>
  );
}

const DIALOG_FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function QgDialog({ title, onClose, role = "dialog", initialFocus, className, children, footer }) {
  const dlgRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  const initialRef = useRef(initialFocus);
  useLayoutEffect(() => {
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body ? active : null;
    const dlg = dlgRef.current;
    const first = initialRef.current?.current ?? dlg?.querySelector(DIALOG_FOCUSABLE) ?? null;
    first?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dlg) return;
      const focusable = Array.from(dlg.querySelectorAll(DIALOG_FOCUSABLE));
      if (focusable.length === 0) return;
      const head = focusable[0];
      const last = focusable[focusable.length - 1];
      const now = document.activeElement;
      if (!dlg.contains(now)) {
        e.preventDefault();
        (e.shiftKey ? last : head).focus();
      } else if (e.shiftKey && now === head) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && now === last) {
        e.preventDefault();
        head.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const now = document.activeElement;
      const inside = !now || now === document.body || dlg?.contains(now);
      if (inside && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div
      className="qg-veil qg-veil-fixed"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dlgRef}
        className={`qg-dlg${className ? ` ${className}` : ""}`}
        role={role}
        aria-modal="true"
        aria-label={title}
      >
        <h3 className="qg-dlg-title">{title}</h3>
        <div className="qg-dlg-body">{children}</div>
        <div className="qg-dlg-foot">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

export function QgConfirm({ title, body, confirmLabel, onConfirm, onCancel, primary }) {
  const t2 = useT();
  const cancelRef = useRef(null);
  return (
    <QgDialog
      title={title}
      role="alertdialog"
      onClose={onCancel}
      initialFocus={cancelRef}
      footer={
        <>
          <button ref={cancelRef} type="button" className="ql-btn ql-btn-secondary ql-btn-sm" onClick={onCancel}>
            {t2("Cancel")}
          </button>
          <button type="button" className="ql-btn ql-btn-sm qg-btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
          {primary && (
            <button type="button" className="ql-btn ql-btn-sm ql-btn-primary" onClick={primary.onClick}>
              {primary.label}
            </button>
          )}
        </>
      }
    >
      {body}
    </QgDialog>
  );
}
