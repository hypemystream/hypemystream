import { useRef, useLayoutEffect } from "react";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function QuietSheet({
  size: size2,
  role,
  labelledBy,
  describedBy,
  label: label2,
  onEscape,
  initialFocus,
  className,
  children,
}) {
  const ref = useRef(null);
  const escRef = useRef(onEscape);
  useLayoutEffect(() => {
    escRef.current = onEscape;
  });
  const focusRef = useRef(initialFocus);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body ? active : null;
    const onCancel = (event2) => {
      event2.preventDefault();
      escRef.current?.();
    };
    const onClose = () => {
      if (dialog.open || !dialog.isConnected) return;
      escRef.current?.();
      queueMicrotask(() => {
        if (dialog.isConnected && !dialog.open) openDialog(dialog);
      });
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onClose);
    if (!dialog.open) openDialog(dialog);
    const first = focusRef.current?.current;
    (first ?? dialog).focus({ preventScroll: true });
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onClose);
      if (dialog.open) closeDialog(dialog);
      const now = document.activeElement;
      const inside = !now || now === document.body || dialog.contains(now);
      if (inside && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`qp-sheet qp-${size2}${className ? ` ${className}` : ""}`}
      role={role === "alertdialog" ? "alertdialog" : undefined}
      aria-modal="true"
      tabIndex={-1}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-label={labelledBy ? undefined : label2}
    >
      {children}
    </dialog>
  );
}

export function closeDialog(dialog) {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") {
    try {
      dialog.showModal();
      return;
    } catch {}
  }
  dialog.setAttribute("open", "");
}

export function SheetBadge({ icon, tone = "neutral" }) {
  return (
    <span className={`qp-badge qp-badge--${tone}`} aria-hidden="true">
      <PopIcon name={icon} />
    </span>
  );
}

export function CloseButton({ onClick, label: label2 }) {
  const t2 = useT();
  return (
    <button type="button" className="qp-iconbtn qp-close" aria-label={label2 ?? t2("Close")} onClick={onClick}>
      <PopIcon name="x" />
    </button>
  );
}

export function SheetHeader({ variant = "plain", lead, title, titleId, lede, ledeId, tools, onClose, closeLabel }) {
  const cls =
    variant === "plain"
      ? "qp-sh"
      : `qp-sh qp-sh--welcome${variant === "calm" ? " qp-sh--calm" : ""}${lede ? "" : " qp-sh--bare"}`;
  return (
    <>
      <header className={`${cls}${lede ? "" : " qp-sh--nolede"}`}>
        {lead}
        <div className="qp-sh-tx">
          <h2 id={titleId}>{title}</h2>
          {lede && <p id={ledeId}>{lede}</p>}
        </div>
        {tools && <div className="qp-sh-tools">{tools}</div>}
        {onClose && <CloseButton onClick={onClose} label={closeLabel} />}
      </header>
      {variant !== "plain" && <div className="qp-rule" />}
    </>
  );
}

export function SheetBody({ className, children, id: id2 }) {
  return (
    <div id={id2} className={`qp-sb${className ? ` ${className}` : ""}`}>
      {children}
    </div>
  );
}

export function SheetFooter({ className, children }) {
  return <footer className={`qp-sf${className ? ` ${className}` : ""}`}>{children}</footer>;
}

export function QueueStatus({ position, total, text: text2 }) {
  return (
    <div className="qp-queue">
      <span className="qp-dots" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
          <i key={n} className={n < position ? "qp-done" : n === position ? "qp-on" : undefined} />
        ))}
      </span>
      <span className="qp-queue-tx">{text2}</span>
    </div>
  );
}

export function Spinner() {
  return <span className="qp-spin" aria-hidden="true" />;
}
