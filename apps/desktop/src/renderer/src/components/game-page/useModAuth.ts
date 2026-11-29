import { useState, useEffect } from "react";
import { isModConnectionFailure } from "../../../../shared/mod-connection";

export function useModAuth(game2) {
  const [modAuthState, setModAuthState] = useState("n/a");
  useEffect(() => {
    if (!game2.hmacEnabled) return;
    setModAuthState("n/a");
    let cancelled = false;
    (async () => {
      const res = await window.api.gameModInit({ gameId: game2.id });
      if (cancelled) return;
      if (res.ok) {
        setModAuthState("ok");
      } else if (isModConnectionFailure(res.code) || res.code === "FETCH_ERROR") {
        setModAuthState("n/a");
      } else {
        setModAuthState("mod_outdated");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [game2.id, game2.hmacEnabled]);
  return { modAuthState, setModAuthState };
}
