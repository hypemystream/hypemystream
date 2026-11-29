import { useRef, useEffect } from "react";
import { authKeys } from "./auth";
import { triggerMappingKeys, soundboardKeys, jumpscareKeys } from "./mappings";
import { ttsKeys } from "./tts";
import { webhookKeys } from "./webhooks";
import { useQueryClient } from "@tanstack/react-query";

export function refreshEntitlementViews(qc) {
  void qc.invalidateQueries({ queryKey: authKeys.me() });
  void qc.invalidateQueries({ queryKey: authKeys.tiers() });
  void qc.invalidateQueries({ queryKey: triggerMappingKeys.all });
  void qc.invalidateQueries({ queryKey: soundboardKeys.mappings() });
  void qc.invalidateQueries({ queryKey: jumpscareKeys.mappings() });
  void qc.invalidateQueries({ queryKey: webhookKeys.mappings() });
  void qc.invalidateQueries({ queryKey: ttsKeys.settings() });
  void window.api.refreshLiveLocks?.().catch(() => {});
}

function reconcileCap(cap, rows) {
  const locked = rows.filter((r) => r.locked).length;
  if (cap === null) return locked === 0 ? null : rows.length - locked;
  if (locked === Math.max(0, rows.length - cap)) return cap;
  return locked === 0 ? null : rows.length - locked;
}

export function useReconciledCap(cap, rows) {
  const qc = useQueryClient();
  const reconciled = reconcileCap(cap, rows);
  const mismatch = reconciled !== cap ? `${cap}:${rows.length}:${reconciled}` : null;
  const refreshedFor = useRef(null);
  useEffect(() => {
    if (mismatch === null || refreshedFor.current === mismatch) return;
    refreshedFor.current = mismatch;
    refreshEntitlementViews(qc);
  }, [mismatch, qc]);
  return reconciled;
}
