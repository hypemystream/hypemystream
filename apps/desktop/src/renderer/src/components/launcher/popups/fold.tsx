import { useState, useEffect, useLayoutEffect, useCallback } from "react";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function useFold(listRef, count, reserve = 46) {
  const [measuring, setMeasuring] = useState(true);
  const [visible, setVisible] = useState(count);
  const [open, setOpen] = useState(false);
  const [measuredCount, setMeasuredCount] = useState(count);
  if (measuredCount !== count) {
    setMeasuredCount(count);
    setMeasuring(true);
  }
  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setMeasuring(true));
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  useLayoutEffect(() => {
    if (!measuring) return;
    setMeasuring(false);
    const list = listRef.current;
    if (!list || open) return;
    if (list.scrollHeight <= list.clientHeight + 1) {
      setVisible(count);
      return;
    }
    const top = list.getBoundingClientRect().top;
    const limit = list.clientHeight - reserve;
    const items2 = Array.from(list.querySelectorAll(":scope > [data-fold-item]"));
    let fit = 0;
    for (const item of items2) {
      if (item.getBoundingClientRect().bottom - top <= limit) fit += 1;
      else break;
    }
    setVisible(Math.max(1, Math.min(fit, count - 1)));
  }, [measuring, listRef, count, open, reserve]);
  const showAll = measuring || open;
  const shown = showAll ? count : visible;
  const onScroll = useCallback((event2) => {
    const el = event2.currentTarget;
    el.style.setProperty("--qp-ft", el.scrollTop > 2 ? "20px" : "0px");
    el.style.setProperty("--qp-fb", el.scrollTop + el.clientHeight < el.scrollHeight - 2 ? "20px" : "0px");
  }, []);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (!open) {
      list.scrollTop = 0;
      list.style.removeProperty("--qp-ft");
      list.style.removeProperty("--qp-fb");
      return;
    }
    list.style.setProperty("--qp-fb", list.clientHeight < list.scrollHeight - 2 ? "20px" : "0px");
  }, [open, listRef]);
  return {
    /** How many rows to render (the rest are folded). */
    shown,
    hiddenCount: count - shown,
    open,
    /** True when the list has rows folded away or is expanded (the "+N more" row shows). */
    folds: !measuring && (open || shown < count),
    toggle: () => {
      setOpen((o) => !o);
      setMeasuring(true);
    },
    /** Measure again after a row changed height (expanded its details). */
    remeasure: () => setMeasuring(true),
    onScroll,
    className: `qp-fold${open ? " qp-open" : ""}`,
  };
}

export function FoldButton({ open, hiddenCount, onToggle, moreLabel, className }) {
  const t2 = useT();
  return (
    <button
      type="button"
      className={`qp-more${className ? ` ${className}` : ""}`}
      aria-expanded={open}
      onClick={onToggle}
    >
      <PopIcon name="down" />
      <span>{open ? t2("Show fewer") : (moreLabel ?? t2("+{count} more", { count: hiddenCount }))}</span>
    </button>
  );
}
