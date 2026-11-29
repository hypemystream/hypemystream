import { useState, useCallback, useEffect } from "react";
import { useT } from "@hms/i18n/react";

export function TwitchAuthPanel() {
  const t2 = useT();
  const [status, setStatus] = useState({ state: "disconnected" });
  const [startError, setStartError] = useState(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const res = await window.api.getTwitchAuthStatus();
    if (res.ok) setStatus(res.data.status);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (status.state !== "pending") return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [status.state, refresh]);
  const start = async () => {
    setStartError(null);
    setBusy(true);
    try {
      const res = await window.api.startTwitchAuth();
      if (!res.ok) {
        setStartError(res.message);
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  };
  const disconnect = async () => {
    setBusy(true);
    try {
      await window.api.disconnectTwitchAuth();
      await refresh();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-input-group">
      <span className="label">{t2("Twitch account")}</span>
      {status.state === "connected" && (
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13, flex: 1 }}>{t2("Connected as {name}", { name: status.login ?? "Twitch" })}</span>
          <button type="button" className="btn btn--secondary" onClick={disconnect} disabled={busy}>
            {t2("Disconnect")}
          </button>
        </div>
      )}
      {status.state === "pending" && (
        <div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 8 }}>
            {t2("Enter this code at {url} to approve access:", { url: status.verificationUri })}
          </p>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: 2, textAlign: "center", marginBottom: 8 }}>
            {status.userCode}
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {t2("Waiting for you to approve in your browser…")}
          </p>
        </div>
      )}
      {(status.state === "disconnected" ||
        status.state === "denied" ||
        status.state === "expired" ||
        status.state === "error") && (
        <div>
          {status.state === "denied" && <p className="auth-error">{t2("Authorization was denied.")}</p>}
          {status.state === "expired" && <p className="auth-error">{t2("The code expired before it was approved.")}</p>}
          {status.state === "error" && <p className="auth-error">{status.message}</p>}
          {startError && <p className="auth-error">{startError}</p>}
          <button type="button" className="btn btn--primary" onClick={start} disabled={busy} style={{ width: "100%" }}>
            {status.state === "disconnected" ? t2("Connect Twitch account") : t2("Try again")}
          </button>
        </div>
      )}
    </div>
  );
}
