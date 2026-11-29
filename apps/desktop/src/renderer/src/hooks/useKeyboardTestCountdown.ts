import { useState, useRef, useCallback, useEffect } from "react";

export function useKeyboardTestCountdown(gameId) {
  const [countdown, setCountdown] = useState(null);
  const timer = useRef(null);
  const cancel = useCallback(() => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
    setCountdown(null);
  }, []);
  useEffect(() => {
    cancel();
    return cancel;
  }, [gameId, cancel]);
  const start = useCallback((mappingId, fire) => {
    if (timer.current !== null) return;
    let remaining = 5;
    setCountdown({ mappingId, secondsLeft: remaining });
    timer.current = setInterval(() => {
      remaining--;
      if (remaining === 0) {
        if (timer.current !== null) clearInterval(timer.current);
        timer.current = null;
        setCountdown(null);
        fire();
      } else {
        setCountdown({ mappingId, secondsLeft: remaining });
      }
    }, 1000);
  }, []);
  return { countdown, start, cancel };
}
