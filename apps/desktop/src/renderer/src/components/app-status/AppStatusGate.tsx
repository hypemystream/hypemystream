import { useState, useRef, useEffect } from "react";
import { isBelowMinVersion } from "../../../../shared/app-status";
import { useAppStatus } from "../../data/app-status";
import { systemOpts, useAutoUpdateStatus } from "../../data/system";
import { QuietMaintenanceScreen, QuietUpdateRequiredScreen } from "../launcher/system/screens";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const UPDATE_STALL_MS = 60000;
function gateKind(status, app) {
  if (!status) return null;
  if (status.maintenance.active) return "maintenance";
  if (app && !app.dev && isBelowMinVersion(app.version, status.minDesktopVersion)) return "update-required";
  return null;
}
function toDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function useAppStatusGate(enabled) {
  const { data: status, refetch } = useAppStatus(enabled);
  const { data: app } = useQuery(systemOpts.appVersion());
  const kind = gateKind(status, app);
  if (!status || !kind) return null;
  if (kind === "maintenance") {
    const probe = async () => {
      const r = await refetch();
      return r.data ? !r.data.maintenance.active : false;
    };
    return <MaintenanceGate status={status} probe={probe} />;
  }
  return <UpdateRequiredGate />;
}

function MaintenanceGate({ status, probe }) {
  const startedAt = toDate(status.maintenance.startedAt);
  const announced = toDate(status.maintenance.until);
  const until = announced && announced.getTime() > Date.now() ? announced : null;
  const message = status.maintenance.message ?? null;
  const onRecovered = () => undefined;
  return (
    <QuietMaintenanceScreen
      startedAt={startedAt}
      until={until}
      message={message}
      probe={probe}
      onRecovered={onRecovered}
    />
  );
}
function useGateUpdateState() {
  const t2 = useT();
  const { data: update } = useAutoUpdateStatus();
  const [stalled, setStalled] = useState(false);
  const lastPercent = useRef(null);
  if (update?.state === "downloading") lastPercent.current = Math.round(update.info.percent);
  const moving = update?.state === "downloading" || update?.state === "downloaded" || update?.state === "error";
  const movingRef = useRef(moving);
  movingRef.current = moving;
  useEffect(() => {
    const cleanups = [];
    try {
      if (typeof window.api.checkForUpdates === "function") void window.api.checkForUpdates().catch(() => undefined);
      cleanups.push(window.api.onAutoUpdateNotAvailable(() => setStalled(true)));
    } catch {}
    const id = window.setTimeout(() => {
      if (!movingRef.current) setStalled(true);
    }, UPDATE_STALL_MS);
    return () => {
      window.clearTimeout(id);
      for (const c of cleanups) {
        try {
          c();
        } catch {}
      }
    };
  }, []);
  if (!moving && stalled) {
    return { update: { state: "error", message: t2("No update downloaded") }, lastPercent: lastPercent.current };
  }
  return { update, lastPercent: lastPercent.current };
}
function UpdateRequiredGate() {
  const { update, lastPercent } = useGateUpdateState();
  const onRestart = () => void window.api.installUpdate();
  return <QuietUpdateRequiredScreen update={update} lastPercent={lastPercent} onRestart={onRestart} />;
}
