/** The saved speed remains seconds, now per 1080px canvas rather than per content loop. */
export function marqueeDuration(width: number, speed: number): number {
  return (width / 1080) * speed * 1000;
}

export function marqueeCopies(width: number, viewport: number): number {
  // One full period beyond the viewport covers every position up to the wrap point.
  return Math.max(2, Math.ceil(viewport / width) + 1);
}

export function createMarqueeMotion(track: HTMLElement) {
  let animation: Animation | null = null;
  let distance = 0;
  let duration = 0;
  return {
    update(width: number, speed: number) {
      if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(speed) || speed <= 0) return;
      const nextDuration = marqueeDuration(width, speed);
      if (distance === width && duration === nextDuration) return;
      const frames = [{ transform: "translateX(0px)" }, { transform: `translateX(${-width}px)` }];
      if (animation) {
        // Preserve travelled pixels, not percentage progress through a changing-width strip.
        // When shrinking, removing complete periods is visually identical in repeated content.
        const time = Number(animation.currentTime ?? 0);
        const pixels = ((time % duration) / duration) * distance;
        const effect = animation.effect as KeyframeEffect;
        effect.setKeyframes(frames);
        effect.updateTiming({ duration: nextDuration });
        animation.currentTime = ((pixels % width) / width) * nextDuration;
      } else {
        animation = track.animate(frames, {
          duration: nextDuration,
          iterations: Number.POSITIVE_INFINITY,
          easing: "linear",
        });
      }
      distance = width;
      duration = nextDuration;
    },
    dispose() {
      animation?.cancel();
      animation = null;
      distance = 0;
      duration = 0;
    },
  };
}
