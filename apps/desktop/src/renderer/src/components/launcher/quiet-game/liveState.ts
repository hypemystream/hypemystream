import { useState, useRef, useEffect } from "react";

export function consoleKind(input) {
  if (input.isEnding) return "ending";
  if (input.state === "reconnecting") return "reconnecting";
  if (input.state === "connected") {
    if (input.routedId === input.gameId) return "live";
    return input.routedId === null ? "unrouted" : "elsewhere";
  }
  if (input.isConnecting) return "connecting";
  if (input.liveGameId !== input.gameId) return "notPicked";
  if (!input.handle) return "noHandle";
  return input.hasError ? "error" : "off";
}

export function activeCount(mappings) {
  return mappings.filter((m2) => m2.enabled && !m2.locked).length;
}

export function useActivityResetKey(base, state2, routedId) {
  const [bumps, setBumps] = useState(0);
  const prev = useRef({ state: state2, routedId });
  useEffect(() => {
    const p = prev.current;
    const ended = p.state !== "disconnected" && state2 === "disconnected";
    const moved = p.routedId !== null && routedId !== null && p.routedId !== routedId;
    if (ended || moved) setBumps((n) => n + 1);
    prev.current = { state: state2, routedId };
  }, [state2, routedId]);
  return base + bumps;
}
