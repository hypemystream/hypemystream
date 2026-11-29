import { useRef, useState, useLayoutEffect } from "react";
import { useLocale } from "@hms/i18n/react";
import { StreamOverlayView } from "@hms/stream-overlays/designs";

export function FitBox({ children, maxScale = 1, className }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const fit2 = () => {
      const w = inner.offsetWidth;
      const h = inner.offsetHeight;
      if (w <= 0 || h <= 0 || outer.clientWidth <= 0 || outer.clientHeight <= 0) return;
      const next = Math.min(maxScale, outer.clientWidth / w, outer.clientHeight / h);
      setScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    fit2();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit2);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [maxScale]);
  return (
    <div ref={outerRef} className={`ovl-fit${className ? ` ${className}` : ""}`}>
      <div ref={innerRef} className="ovl-fit-in" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

export function OverlayDraw(props) {
  const locale = useLocale();
  return <StreamOverlayView {...props} locale={locale} />;
}
