import { createContext, useRef, useContext, useState, useLayoutEffect, useCallback, useEffect } from "react";

import { createPortal } from "react-dom";

const QsPortalTarget = createContext(null);
const FOCUSABLE =
  'input:not(:disabled), button:not(:disabled), a[href], select:not(:disabled), [tabindex]:not([tabindex="-1"])';
const BAR = 64;
const EDGE = 12;

export function QsPopover({
  anchor,
  around,
  onClose,
  label,
  width,
  minWidth = 0,
  layoutKey,
  align = "left",
  modal = false,
  canDismiss = true,
  role = "dialog",
  arrowAt,
  gap = 8,
  initialFocus,
  ghost,
  className,
  children,
}) {
  const ref = useRef(null);
  const portalTarget = useContext(QsPortalTarget);
  const [pos, setPos] = useState(null);
  const [anchorRect, setAnchorRect] = useState(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  const place = useCallback(() => {
    const pop = ref.current;
    if (!pop) return;
    const a = anchor.getBoundingClientRect();
    const r = (around ?? anchor).getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(vw - 2 * EDGE, width ?? Math.max(r.width, minWidth));
    pop.style.width = `${w}px`;
    pop.style.maxHeight = "none";
    const natural = pop.offsetHeight;
    const below = Math.floor(vh - r.bottom - gap - EDGE);
    const above = Math.floor(r.top - BAR - gap - EDGE);
    let top;
    let maxH;
    if (natural <= below) {
      top = r.bottom + gap;
      maxH = below;
    } else if (natural <= above) {
      top = r.top - gap - natural;
      maxH = above;
    } else if (below >= above) {
      top = r.bottom + gap;
      maxH = below;
    } else {
      maxH = above;
      top = r.top - gap - Math.min(natural, above);
    }
    const wanted = align === "right" ? r.right - w : r.left;
    const left = Math.max(EDGE, Math.min(vw - w - EDGE, wanted));
    setPos({ top, left, width: w, maxH, above: top < r.top });
    setAnchorRect({ left: a.left, right: a.right, top: a.top, bottom: a.bottom, width: a.width });
  }, [anchor, around, width, minWidth, align, gap]);
  useLayoutEffect(() => {
    place();
  }, [place, layoutKey]);
  useEffect(() => {
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [place]);
  const placed = pos !== null;
  useEffect(() => {
    if (!placed) return;
    const target = initialFocus?.current ?? ref.current?.querySelector(FOCUSABLE) ?? ref.current;
    target?.focus({ preventScroll: true });
  }, [placed, initialFocus]);
  useLayoutEffect(() => {
    const pop = ref.current;
    return () => {
      const now = document.activeElement;
      const inside = !now || now === document.body || pop?.contains(now);
      if (inside && anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    const onPointer = (e) => {
      if (modal) return;
      const target = e.target;
      if (ref.current?.contains(target) || anchor.contains(target)) return;
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [anchor, modal]);
  const onTab = (e) => {
    if (e.key !== "Tab") return;
    const items = Array.from(ref.current?.querySelectorAll(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const leaving = e.shiftKey ? document.activeElement === first : document.activeElement === last;
    if (!leaving) return;
    e.preventDefault();
    if (modal) (e.shiftKey ? last : first).focus();
    else onCloseRef.current();
  };
  const arrowStyle = arrowAt !== undefined ? { "--qse-arrow": `${arrowAt}px` } : {};
  return createPortal(
    <>
      {modal && (
        <div
          className="qse-scrim"
          aria-hidden="true"
          onMouseDown={() => {
            if (canDismiss) onCloseRef.current();
          }}
        />
      )}
      {modal && ghost && anchorRect && (
        <div
          className="qse-ghost"
          aria-hidden="true"
          style={{ left: anchorRect.left, top: anchorRect.top, width: anchorRect.width }}
        >
          {ghost}
        </div>
      )}
      <div
        ref={ref}
        role={role}
        aria-label={label}
        aria-modal={modal || undefined}
        tabIndex={-1}
        className={`qse-pop${arrowAt !== undefined ? " has-arrow" : ""}${pos?.above ? " is-above" : ""}${className ? ` ${className}` : ""}`}
        onKeyDown={onTab}
        style={
          pos
            ? { ...arrowStyle, top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxH }
            : { ...arrowStyle, visibility: "hidden", top: 0, left: 0 }
        }
      >
        {children}
      </div>
    </>,
    portalTarget ?? document.body,
  );
}
