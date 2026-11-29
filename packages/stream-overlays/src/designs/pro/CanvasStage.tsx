import type React from "react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { STAGE_H, STAGE_W, onPictureLoad } from "./kit";

/**
 * One canvas overlay's scene: it takes each new set of props (the first one is the state the page loaded with, which
 * never animates), steps its animation and draws the 800 × 600 stage.
 */
export interface CanvasScene<P> {
  update(props: P, first: boolean): void;
  step(dt: number): void;
  draw(c: CanvasRenderingContext2D, time: number): void;
  dispose?(): void;
}

/**
 * Hosts a scene on an 800 × 600 canvas. The page scales the stage, so the canvas draws at the size it really shows at
 * (a bigger source stays sharp). `still` (a thumbnail, reduced motion) draws once, and again when a picture loads.
 * `make` runs once per mount: give the host a `key` to start a fresh scene (a new LIVE).
 */
export function CanvasStage<P>({
  make,
  props,
  still = false,
  className,
}: {
  make: () => CanvasScene<P>;
  props: P;
  still?: boolean;
  className?: string;
}): React.ReactNode {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CanvasScene<P> | null>(null);
  const redrawRef = useRef<() => void>(() => {});
  const stillRef = useRef(still);
  stillRef.current = still;
  const propsRef = useRef(props);
  propsRef.current = props;
  const makeRef = useRef(make);
  makeRef.current = make;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !root || !c) return;
    const scene = makeRef.current();
    sceneRef.current = scene;
    scene.update(propsRef.current, true);
    let ratio = 0;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let frames = 0;
    const measure = (): void => {
      const rect = root.getBoundingClientRect();
      const scale = rect.width > 0 ? rect.width / STAGE_W : 1;
      const next = Math.min(4, Math.max(0.5, scale * (window.devicePixelRatio || 1)));
      if (Math.abs(next - ratio) < 0.01) return;
      ratio = next;
      canvas.width = Math.round(STAGE_W * ratio);
      canvas.height = Math.round(STAGE_H * ratio);
    };
    const paint = (): void => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      scene.draw(c, clock);
    };
    const frame = (now: number): void => {
      // My own clock, steps capped: a hidden tab or a stalled browser source doesn't explode the scene.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      if ((frames++ & 31) === 0) measure();
      scene.step(dt);
      paint();
      raf = requestAnimationFrame(frame);
    };
    measure();
    redrawRef.current = () => {
      if (!stillRef.current) return;
      measure();
      paint();
    };
    if (still) paint();
    else raf = requestAnimationFrame(frame);
    const offLoad = onPictureLoad(() => redrawRef.current());
    const onResize = (): void => {
      measure();
      redrawRef.current();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      offLoad();
      window.removeEventListener("resize", onResize);
      scene.dispose?.();
      sceneRef.current = null;
    };
    // The scene lives for the mount (a remount, by key, starts a new one); switching `still` restarts it.
  }, [still]);

  const firstRef = useRef(true);
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    sceneRef.current?.update(props, false);
    redrawRef.current();
  }, [props]);

  return (
    <div ref={rootRef} className={className} style={{ position: "relative", width: STAGE_W, height: STAGE_H }}>
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
    </div>
  );
}
