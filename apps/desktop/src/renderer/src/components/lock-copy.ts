import { usePaymentsEnabled } from "../data/payments";
import { useUpgrade } from "./UpgradeModal";
import { useT } from "@hms/i18n/react";

export function lockCopy(t2, paymentsEnabled) {
  if (!paymentsEnabled) {
    const locked = t2("Locked");
    const notYet = t2("Not available yet");
    return {
      paymentsEnabled: false,
      feature: notYet,
      badge: locked,
      unlock: locked,
      customise: notYet,
      needs: () => locked,
      overLimit: t2("Over your active limit — remove another to unlock."),
      lockedCount: (count) => t2("{count} locked", { count }),
    };
  }
  return {
    paymentsEnabled: true,
    feature: t2("Pro feature"),
    badge: t2("Pro"),
    unlock: t2("Upgrade to unlock"),
    customise: t2("Upgrade to customise"),
    needs: (tier) => t2("Needs {tier}", { tier: tier ?? t2("Pro") }),
    overLimit: t2("Over your plan's active limit — upgrade to unlock, or remove another."),
    lockedCount: (count) => t2("{count} need an upgrade", { count }),
  };
}

export function summaryWithLocked(copy, summary, locked) {
  return locked > 0 ? `${summary}, ${copy.lockedCount(locked)}` : summary;
}

export function useLockCopy() {
  const t2 = useT();
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  return { ...lockCopy(t2, paymentsEnabled), onUpgrade: paymentsEnabled ? openUpgrade : undefined };
}
