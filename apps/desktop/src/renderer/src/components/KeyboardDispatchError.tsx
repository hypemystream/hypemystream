import { useState, useEffect } from "react";
import { QsInlineAlert } from "./launcher/system/InlineStates";
import { useT } from "@hms/i18n/react";

export function KeyboardDispatchError({ gameId, quiet = false }) {
  const t2 = useT();
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let active = true;
    let receivedUpdate = false;
    const unsubscribe = window.api.onKeyboardQueueStatus((next) => {
      receivedUpdate = true;
      if (active) setStatus(next);
    });
    void window.api.getKeyboardQueueStatus().then((result) => {
      if (active && !receivedUpdate && result.ok) setStatus(result.data);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  const error2 = status?.lastError;
  if (!error2 || error2.gameId !== gameId) return null;
  if (quiet) {
    return (
      <QsInlineAlert tone="bad" icon="kb" title={t2("A key press didn't reach the game")}>
        {error2.message}
      </QsInlineAlert>
    );
  }
  return (
    <div role="alert" style={{ color: "var(--danger)", marginBottom: 12 }}>
      {error2.message}
    </div>
  );
}
