import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import { playOnConfiguredAudioOutput } from "../../../lib/audio-output";

export function usePreviewPlayer() {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(null);
  const [pos, setPos] = useState({ at: 0, dur: 0 });
  const stop = useCallback(() => {
    ref.current?.pause();
    ref.current = null;
    setPlaying(null);
    setPos({ at: 0, dur: 0 });
  }, []);
  const toggle = useCallback(
    (key, url, volume = 1) => {
      if (playing === key) {
        stop();
        return;
      }
      ref.current?.pause();
      const el = new Audio(url);
      el.volume = Math.max(0, Math.min(1, volume));
      const mine = () => ref.current === el;
      el.onended = () => {
        if (mine()) stop();
      };
      el.ontimeupdate = () => {
        if (mine()) setPos({ at: el.currentTime || 0, dur: Number.isFinite(el.duration) ? el.duration : 0 });
      };
      ref.current = el;
      setPlaying(key);
      setPos({ at: 0, dur: 0 });
      playOnConfiguredAudioOutput(el).catch(() => {
        if (mine()) stop();
      });
    },
    [playing, stop],
  );
  useEffect(() => () => ref.current?.pause(), []);
  return useMemo(() => ({ playing, at: pos.at, dur: pos.dur, toggle, stop }), [playing, pos, toggle, stop]);
}
