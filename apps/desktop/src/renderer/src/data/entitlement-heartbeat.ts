import { useRef, useEffect } from "react";
import { authKeys } from "./auth";
import { refreshEntitlementViews } from "./list-cap";
import { liveKeys } from "./live";
import { useQueryClient } from "@tanstack/react-query";

const ENTITLEMENT_HEARTBEAT_MS = 60000;
const ENTITLEMENT_FOCUS_MIN_AGE_MS = 10000;
function entitlementSignature(me) {
  if (!me?.user) return null;
  const roles = [...new Set(me.user.roles ?? [])].sort();
  const limits = me.activeLimits
    ? Object.entries(me.activeLimits)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
    : null;
  return {
    userId: me.user.id,
    key: JSON.stringify([me.user.role, roles, me.plan?.planKey ?? null, limits]),
  };
}
function entitlementsChanged(prev, next) {
  if (!prev || !next) return false;
  return prev.userId === next.userId && prev.key !== next.key;
}
function shouldPollEntitlements(visible, liveState) {
  return visible || (liveState !== undefined && liveState !== "disconnected");
}
function refetchMe(qc) {
  void qc.invalidateQueries({ queryKey: authKeys.me() });
}

export function useEntitlementHeartbeat(me) {
  const qc = useQueryClient();
  const last = useRef(null);
  useEffect(() => {
    const next = entitlementSignature(me);
    const changed = entitlementsChanged(last.current, next);
    last.current = next;
    if (changed) refreshEntitlementViews(qc);
  }, [me, qc]);
  const signedIn = Boolean(me?.user);
  useEffect(() => {
    if (!signedIn) return;
    const visible = () => document.visibilityState === "visible";
    const tick = () => {
      const live = qc.getQueryData(liveKeys.status());
      if (shouldPollEntitlements(visible(), live?.state)) refetchMe(qc);
    };
    const onReturn = () => {
      if (!visible()) return;
      const updatedAt = qc.getQueryState(authKeys.me())?.dataUpdatedAt ?? 0;
      if (Date.now() - updatedAt >= ENTITLEMENT_FOCUS_MIN_AGE_MS) refetchMe(qc);
    };
    const interval = setInterval(tick, ENTITLEMENT_HEARTBEAT_MS);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [signedIn, qc]);
}
