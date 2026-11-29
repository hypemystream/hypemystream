import { useState, useEffect } from "react";
import { QsConnectionNotice } from "./InlineStates";

export function ConnectionStrip() {
  const [status, setStatus] = useState({ state: "ok" });
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    let live = true;
    const off = window.api.onConnectionStatus((next) => setStatus(next));
    void window.api
      .getConnectionStatus()
      .then((current2) => {
        if (live) setStatus(current2);
      })
      .catch(() => {});
    return () => {
      live = false;
      off();
    };
  }, []);
  if (status.state !== "degraded") return null;
  const retry = () => {
    setRetrying(true);
    void window.api
      .retryConnection()
      .then(setStatus)
      .catch(() => {})
      .finally(() => setRetrying(false));
  };
  return (
    <div className="qsys-connection-strip">
      <QsConnectionNotice cause={status.cause} since={new Date(status.since)} onRetry={retry} retrying={retrying} />
    </div>
  );
}
