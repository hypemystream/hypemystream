import { useState } from "react";
import { useMcStartServer, useMcSwitchServer } from "../../data/setup";
import { Modal } from "../Modal";
import { useT } from "@hms/i18n/react";
import { unwrapIpc } from "@hms/query-client";

export function useMcServerStart(opts) {
  const t2 = useT();
  const start = useMcStartServer();
  const switchServer = useMcSwitchServer();
  const [conflict, setConflict] = useState(null);
  const fail = (err, fallback) => {
    opts?.onError?.(err instanceof Error ? err.message : fallback);
  };
  const requestStart = async (game2) => {
    try {
      const running2 = await window.api.mcGetRunningServer(game2.id).then(unwrapIpc);
      if (running2) {
        setConflict({ runningName: running2.name, target: game2 });
        return;
      }
      await start.mutateAsync(game2.id);
    } catch (err) {
      fail(err, t2("Failed to start server"));
    }
  };
  const confirmSwitch = async () => {
    if (!conflict) return;
    const { target } = conflict;
    setConflict(null);
    try {
      await switchServer.mutateAsync(target.id);
    } catch (err) {
      fail(err, t2("Failed to switch server"));
    }
  };
  const cancelConflict = () => setConflict(null);
  return {
    requestStart,
    confirmSwitch,
    cancelConflict,
    conflict,
    isPending: start.isPending || switchServer.isPending,
  };
}

export function McServerConflictDialog({ conflict, pending: pending2, onConfirm, onCancel }) {
  const t2 = useT();
  if (!conflict) return null;
  return (
    <Modal title={t2("A server is already running")} onClose={onCancel}>
      <p className="mc-setup-desc">
        {t2("Your")} <strong>{conflict.runningName}</strong>{" "}
        {t2("server is still running, and only one Minecraft server can run at a time. Stop it and start")}{" "}
        <strong>{conflict.target.name}</strong> {t2("instead?")}
      </p>
      <div className="mc-setup-eula-actions">
        <button type="button" className="btn btn--secondary" onClick={onCancel} disabled={pending2}>
          {t2("Cancel")}
        </button>
        <button type="button" className="btn btn--primary" onClick={onConfirm} disabled={pending2}>
          {pending2
            ? t2("Switching…")
            : t2("Stop {running} & start {target}", { running: conflict.runningName, target: conflict.target.name })}
        </button>
      </div>
    </Modal>
  );
}
