import { playOnConfiguredAudioOutput } from "./audio-output";

const objectUrlCache = new Map();
async function fetchToObjectUrl(remoteUrl) {
  try {
    const res = await fetch(remoteUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function getCachedAudioUrl(remoteUrl) {
  let pending = objectUrlCache.get(remoteUrl);
  if (!pending) {
    pending = fetchToObjectUrl(remoteUrl);
    objectUrlCache.set(remoteUrl, pending);
    void pending.then((url) => {
      if (url === null) objectUrlCache.delete(remoteUrl);
    });
  }
  return pending;
}

function cacheBust(url) {
  const [base, hash] = url.split("#");
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}cb=${Date.now()}${hash ? `#${hash}` : ""}`;
}

export function playCachedAudio(remoteUrl, volume2, handlers = {}) {
  const audio = new Audio();
  audio.volume = Math.max(0, Math.min(1, volume2));
  let stage = "cached";
  let settled = false;
  const load = (src) => {
    audio.src = src;
    audio.load();
    playOnConfiguredAudioOutput(audio).catch(() => {});
  };
  audio.addEventListener("error", () => {
    if (settled) return;
    if (stage === "cached") {
      stage = "direct";
      load(remoteUrl);
    } else if (stage === "direct") {
      stage = "busted";
      load(cacheBust(remoteUrl));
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
  void getCachedAudioUrl(remoteUrl).then((cached) => {
    if (settled) return;
    if (cached) {
      load(cached);
    } else {
      stage = "direct";
      load(remoteUrl);
    }
  });
  return audio;
}
