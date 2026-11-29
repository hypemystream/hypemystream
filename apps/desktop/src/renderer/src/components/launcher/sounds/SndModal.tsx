import { createContext, useRef, useContext, useLayoutEffect } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const SndPortalTarget = createContext(null);
const stack = [];

export function SndModal({
  label,
  labelledBy,
  role = "dialog",
  className,
  veilClassName,
  onClose,
  initialFocus,
  backdropCloses = false,
  children,
}) {
  const ref = useRef(null);
  const target = useContext(SndPortalTarget);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  const initialRef = useRef(initialFocus);
  useLayoutEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body ? active : null;
    stack.push(dlg);
    const first = initialRef.current?.current ?? dlg;
    first.focus({ preventScroll: true });
    const onKey = (e) => {
      if (stack[stack.length - 1] !== dlg) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(dlg.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const head = items[0];
      const last = items[items.length - 1];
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
      const at = stack.indexOf(dlg);
      if (at >= 0) stack.splice(at, 1);
      const now = document.activeElement;
      const inside = !now || now === document.body || dlg.contains(now);
      if (inside && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div
      className={`snd-veil${veilClassName ? ` ${veilClassName}` : ""}`}
      onMouseDown={(e) => {
        if (backdropCloses && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className={className}
        role={role}
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    target ?? document.body,
  );
}
