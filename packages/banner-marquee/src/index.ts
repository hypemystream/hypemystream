"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createMarqueeMotion, marqueeCopies } from "./motion";

/** Fractional layout pixels, unaffected by the desktop preview's CSS scale. */
function layoutWidth(element: HTMLElement): number {
  const style = getComputedStyle(element);
  const width = Number.parseFloat(style.width);
  if (style.boxSizing === "border-box") return width;
  return (
    width +
    Number.parseFloat(style.paddingLeft) +
    Number.parseFloat(style.paddingRight) +
    Number.parseFloat(style.borderLeftWidth) +
    Number.parseFloat(style.borderRightWidth)
  );
}

export function useBannerMarquee(enabled: boolean, speed: number) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const setRef = useRef<HTMLDivElement | null>(null);
  const speedRef = useRef(speed);
  const measureRef = useRef<(() => void) | null>(null);
  const [reps, setReps] = useState(2);

  useLayoutEffect(() => {
    speedRef.current = speed;
    measureRef.current?.();
  }, [speed]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const set = setRef.current;
    const viewport = track?.parentElement;
    if (!enabled || !track || !set || !viewport) return;
    const motion = createMarqueeMotion(track);
    let disposed = false;
    const measure = () => {
      if (disposed) return;
      const width = layoutWidth(set);
      const viewportWidth = layoutWidth(viewport);
      if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(viewportWidth) || viewportWidth <= 0) return;
      setReps(marqueeCopies(width, viewportWidth));
      motion.update(width, speedRef.current);
    };
    measureRef.current = measure;
    // Before first paint, populate enough copies and start the measured animation.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(set, { box: "border-box" });
    observer.observe(viewport, { box: "border-box" });
    // ResizeObserver also covers later font loads, label changes and style-only edits.
    return () => {
      disposed = true;
      measureRef.current = null;
      observer.disconnect();
      motion.dispose();
    };
  }, [enabled]);

  return { reps, setRef, trackRef };
}
