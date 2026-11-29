import { useState, useLayoutEffect } from "react";

function observe(el, fn) {
  let frame = 0;
  const run = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fn);
  };
  const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(run);
  ro?.observe(el);
  return () => {
    cancelAnimationFrame(frame);
    ro?.disconnect();
  };
}

export function useListFit(wrapRef, listRef, count, reserve = 40) {
  const [state, setState] = useState({ fit: count, overflow: false, pitch: 0 });
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const list = listRef.current;
    if (!wrap || !list) return;
    const measure = () => {
      const row = list.querySelector(":scope > :not(legend)");
      const rh = row?.offsetHeight ?? 0;
      const avail = wrap.clientHeight;
      if (!rh || !avail) {
        setState((s) => (s.fit === count && !s.overflow ? s : { fit: count, overflow: false, pitch: 0 }));
        return;
      }
      const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
      const pitch = rh + gap;
      const all = Math.floor((avail + gap) / pitch);
      const next =
        count <= all
          ? { fit: count, overflow: false, pitch }
          : { fit: Math.max(1, Math.floor((avail - reserve + gap) / pitch)), overflow: true, pitch };
      setState((s) => (s.fit === next.fit && s.overflow === next.overflow && s.pitch === next.pitch ? s : next));
    };
    measure();
    return observe(wrap, measure);
  }, [wrapRef, listRef, count, reserve]);
  return state;
}

export function useGridFit(wrapRef, { minW, minH, gap, reserve, minCols = 3 }) {
  const [fit, setFit] = useState(null);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight - reserve;
      if (!w || h <= 0) {
        setFit(null);
        return;
      }
      const cols = Math.max(minCols, Math.floor((w + gap) / (minW + gap)));
      const rows = Math.max(1, Math.floor((h + gap) / (minH + gap)));
      const rowH = Math.floor((h - (rows - 1) * gap) / rows);
      setFit((f) => (f && f.cols === cols && f.rows === rows && f.rowH === rowH ? f : { cols, rows, rowH }));
    };
    measure();
    return observe(wrap, measure);
  }, [wrapRef, minW, minH, gap, reserve, minCols]);
  return fit;
}
