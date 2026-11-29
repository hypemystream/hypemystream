import { playOnConfiguredAudioOutput } from "./audio-output";

function cacheBust(url) {
  const [base, hash] = url.split("#");
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}cb=${Date.now()}${hash ? `#${hash}` : ""}`;
}

export function retryImageOnce(img) {
  if (img.dataset.cbRetried === "1") return;
  img.dataset.cbRetried = "1";
  img.src = cacheBust(img.src);
}

export function playAudioWithRetry(url, volume2, handlers = {}) {
  const audio = new Audio();
  audio.volume = Math.max(0, Math.min(1, volume2));
  let retried = false;
  let settled = false;
  const tryPlay = (src) => {
    audio.src = src;
    audio.load();
    playOnConfiguredAudioOutput(audio).catch(() => {});
  };
  audio.addEventListener("error", () => {
    if (settled) return;
    if (!retried) {
      retried = true;
      tryPlay(cacheBust(url));
    } else {
      settled = true;
      handlers.onFailed?.();
    }
  });
  if (handlers.onEnded) {
    audio.addEventListener("ended", () => {
      if (settled) return;
      settled = true;
      handlers.onEnded?.();
    });
  }
  tryPlay(url);
  return audio;
}
