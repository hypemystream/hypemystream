import { createContext, useContext, useRef, useState, useLayoutEffect, useEffect } from "react";
import { createPortal } from "react-dom";

const ChromePortalContext = createContext(null);
const MENU_ITEMS = '[role="menuitem"]:not(:disabled)';
const FOCUSABLE = 'input:not(:disabled), button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

export function ChromePopover({ anchor, onClose, align, kind, label: label2, className, children }) {
  const target = useContext(ChromePortalContext);
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const placed = pos !== null;
  useLayoutEffect(() => {
    const place = () => {
      const pop = ref.current;
      if (!pop) return;
      const a = anchor.getBoundingClientRect();
      const w = pop.offsetWidth;
      const wanted = align === "left" ? a.left - 8 : a.right + 12 - w;
      const left = Math.max(16, Math.min(wanted, window.innerWidth - 16 - w));
      const arrow = Math.max(18, Math.min(w - 30, a.left + a.width / 2 - left - 6));
      setPos({ top: a.bottom + 12, left, arrow });
    };
    place();
  }, [anchor, align]);
  useEffect(() => {
    if (!placed) return;
    const pop = ref.current;
    const first =
      pop?.querySelector("[data-autofocus]") ?? pop?.querySelector(kind === "menu" ? MENU_ITEMS : FOCUSABLE) ?? pop;
    first?.focus({ preventScroll: true });
    if (first instanceof HTMLInputElement && first.type === "text") {
      first.setSelectionRange(first.value.length, first.value.length);
    }
  }, [placed, kind]);
  useLayoutEffect(() => {
    const pop = ref.current;
    return () => {
      if (pop?.contains(document.activeElement) && anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);
  useEffect(() => {
    const onPointer = (e) => {
      const node = e.target;
      if (ref.current?.contains(node) || anchor.contains(node)) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onClose);
    };
  }, [anchor, onClose]);
  const onKeyDown = (e) => {
    if (kind !== "menu") return;
    if (e.key === "Tab") {
      e.preventDefault();
      onClose();
      return;
    }
    const items2 = Array.from(ref.current?.querySelectorAll(MENU_ITEMS) ?? []);
    if (items2.length === 0) return;
    const at = items2.indexOf(document.activeElement);
    const next =
      e.key === "ArrowDown"
        ? items2[(at + 1) % items2.length]
        : e.key === "ArrowUp"
          ? items2[at <= 0 ? items2.length - 1 : at - 1]
          : e.key === "Home"
            ? items2[0]
            : e.key === "End"
              ? items2[items2.length - 1]
              : null;
    if (!next) return;
    e.preventDefault();
    next.focus({ preventScroll: true });
  };
  return createPortal(
    <div
      ref={ref}
      className={`qlc-pop${className ? ` ${className}` : ""}`}
      role={kind}
      aria-label={label2}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={
        pos ? { top: pos.top, left: pos.left, "--arrow": `${pos.arrow}px` } : { visibility: "hidden", top: 0, left: 0 }
      }
    >
      {children}
    </div>,
    target ?? document.body,
  );
}
