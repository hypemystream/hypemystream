import { useState, useLayoutEffect } from "react";
import { MEASURED_KINDS } from "./model";

const FIT_ORDER = [1, 2, 3, 4, 5, 6, 7, 15, 8, 17, 9, 10, 11, 13, 16, 12, 14];

export function fitClasses(fit) {
  const steps = FIT_ORDER.slice(0, fit.level).map((n) => ` qlc-c${n}`);
  if (fit.chip >= 20) steps.push(" qlc-c20");
  if (fit.chip === 21) steps.push(" qlc-c21");
  return steps.join("");
}

export function useBarFit(barRef, contentKey, chip) {
  const [fit, setFit] = useState({ level: 0, chip: 0 });
  const { present, streaming } = chip;
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    bar.dataset.fitKey = contentKey;
    const measure = () => {
      const cluster = bar.querySelector(".qlc-cluster");
      const spacer = bar.querySelector(".qlc-sp");
      if (!cluster || !spacer) return;
      const original = bar.className;
      const base = original
        .split(/\s+/)
        .filter((c) => c && !/^qlc-c\d+$/.test(c))
        .join(" ");
      const apply = (level2, extra = "") => {
        bar.className = base + fitClasses({ level: level2, chip: 0 }) + extra;
      };
      const over = () => {
        const r = bar.getBoundingClientRect();
        const contentRight = r.right - Number.parseFloat(getComputedStyle(bar).paddingRight || "0");
        return cluster.getBoundingClientRect().right > contentRight + 0.5 || spacer.getBoundingClientRect().width < 7.5;
      };
      let level = 0;
      for (const kind of MEASURED_KINDS) {
        bar.dataset.m = kind;
        apply(level);
        while (level < FIT_ORDER.length && over()) {
          level++;
          apply(level);
        }
      }
      delete bar.dataset.m;
      let chipLevel = 0;
      if (present) {
        if (streaming) chipLevel = 21;
        else {
          apply(level);
          if (over()) {
            apply(level, " qlc-c20");
            chipLevel = over() ? 21 : 20;
          }
        }
      }
      bar.className = original;
      setFit((prev) => (prev.level === level && prev.chip === chipLevel ? prev : { level, chip: chipLevel }));
    };
    measure();
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    ro.observe(bar);
    let alive = true;
    void document.fonts?.ready.then(() => {
      if (alive) measure();
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [barRef, contentKey, present, streaming]);
  return fit;
}
