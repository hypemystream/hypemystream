import { playOnConfiguredAudioOutput } from "./audio-output";

const TTS_WATCHDOG_INTERVAL_MS = 2000;
const TTS_STALL_LIMIT_MS = 10000;
function errorDetail(err) {
  if (typeof err === "string") return err.slice(0, 300);
  if (err && typeof err === "object" && "message" in err) {
    const { name: name2, message } = err;
    return `${typeof name2 === "string" ? `${name2}: ` : ""}${String(message)}`.slice(0, 300);
  }
  return undefined;
}
function mediaErrorDetail(audio) {
  const error2 = audio.error;
  if (!error2) return undefined;
  return `MediaError ${error2.code}${error2.message ? `: ${error2.message}` : ""}`.slice(0, 300);
}
function silence(audio) {
  try {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  } catch {}
}

export function createTtsPlayer(deps = {}) {
  const createAudio = deps.createAudio ?? ((src) => new Audio(src));
  const play2 = deps.play ?? playOnConfiguredAudioOutput;
  const onIssue = deps.onIssue ?? (() => {});
  const now = deps.now ?? (() => performance.now());
  const queue = [];
  let gapMs = 1000;
  let current2 = null;
  let gapTimer = null;
  let gapEndsAt = 0;
  let disposed = false;
  const report = (reason, audio, detail) => {
    const position = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    try {
      onIssue({ reason, positionMs: Math.round(position * 1000), queued: queue.length, detail });
    } catch {}
  };
  const afterClip = () => {
    current2 = null;
    if (disposed) return;
    if (gapMs > 0) {
      gapEndsAt = now() + gapMs;
      gapTimer = setTimeout(startNext, gapMs);
    } else {
      startNext();
    }
  };
  const startNext = () => {
    if (gapTimer !== null) {
      clearTimeout(gapTimer);
      gapTimer = null;
    }
    if (disposed || current2) return;
    const clip = queue.shift();
    if (clip) playClip(clip);
  };
  const playClip = (clip) => {
    let audio;
    try {
      audio = createAudio(`data:audio/mp3;base64,${clip.audioBase64}`);
      audio.volume = Math.max(0, Math.min(1, clip.volume));
    } catch (err) {
      report("media-error", null, errorDetail(err));
      afterClip();
      return;
    }
    let done = false;
    let lastPosition = audio.currentTime;
    let lastProgressAt = now();
    const watchdog = setInterval(() => {
      if (audio.ended) {
        finish(null);
        return;
      }
      const position = audio.currentTime;
      if (position !== lastPosition) {
        lastPosition = position;
        lastProgressAt = now();
        return;
      }
      if (now() - lastProgressAt >= TTS_STALL_LIMIT_MS) finish("stalled");
    }, TTS_WATCHDOG_INTERVAL_MS);
    const finish = (reason, detail) => {
      if (done) return;
      done = true;
      clearInterval(watchdog);
      audio.onended = null;
      audio.onerror = null;
      audio.onpause = null;
      if (reason) {
        report(reason, audio, detail);
        silence(audio);
      }
      afterClip();
    };
    audio.onended = () => finish(null);
    audio.onerror = () => finish("media-error", mediaErrorDetail(audio));
    audio.onpause = () => finish(audio.ended ? null : "paused");
    current2 = { audio, finish };
    let started;
    try {
      started = play2(audio);
    } catch (err) {
      finish("play-rejected", errorDetail(err));
      return;
    }
    started.catch((err) => finish("play-rejected", errorDetail(err)));
  };
  return {
    enqueue(clip) {
      if (disposed) return;
      queue.push(clip);
      gapMs = Number.isFinite(clip.gapMs) ? Math.max(0, clip.gapMs) : 0;
      if (current2) return;
      if (gapTimer !== null && now() < gapEndsAt) return;
      startNext();
    },
    dispose() {
      disposed = true;
      queue.length = 0;
      if (gapTimer !== null) {
        clearTimeout(gapTimer);
        gapTimer = null;
      }
      const playing = current2;
      if (playing) {
        playing.finish(null);
        silence(playing.audio);
      }
    },
  };
}
