import { createContext, useContext } from "react";
import { lockCopy } from "../../lock-copy";
import { OvlIcon } from "./icons";
import { useT } from "@hms/i18n/react";
import {
  FULL_STREAM_OVERLAY_ACCESS,
  effectiveStreamOverlayStyle,
  isStreamOverlayDesignAllowed,
} from "@hms/stream-overlays";

const OverlayAccessContext = createContext({ access: FULL_STREAM_OVERLAY_ACCESS });
export const OverlayAccessProvider = OverlayAccessContext.Provider;

export function useOverlayAccess() {
  return useContext(OverlayAccessContext);
}

export function useShownStyle(type, style) {
  const { access } = useOverlayAccess();
  return effectiveStreamOverlayStyle(type, style, access);
}

export function useDesignAllowed(type) {
  const { access } = useOverlayAccess();
  return (design) => isStreamOverlayDesignAllowed(type, design, access);
}

export function useOverlaysDark() {
  return useOverlayAccess().onUpgrade === undefined;
}

export function useOverlayLockCopy() {
  const t = useT();
  const { onUpgrade } = useOverlayAccess();
  return lockCopy(t, onUpgrade !== undefined);
}

export function UpgradePill({ label }) {
  const { onUpgrade } = useOverlayAccess();
  const copy = useOverlayLockCopy();
  const text2 = label ?? copy.customise;
  if (!onUpgrade) return null;
  return (
    <button type="button" className="ovl-lockpill" onClick={onUpgrade}>
      <OvlIcon name="lock" size={12} />
      {text2}
    </button>
  );
}

export function PlanNote({ goal }) {
  const t = useT();
  const { access, onUpgrade } = useOverlayAccess();
  if (access.designs && access.styling) return null;
  if (!onUpgrade) return null;
  const still = goal
    ? t("You can still change the words, goals and game events.")
    : t("You can still change the words and settings.");
  const what =
    !access.designs && !access.styling
      ? t("Your plan includes the basic design and the standard look.")
      : !access.designs
        ? t("Your plan includes the basic design.")
        : t("Your plan includes the standard font, size and colours.");
  return (
    <div className="ovl-plannote">
      <span className="ovl-plannote-ic" aria-hidden="true">
        <OvlIcon name="lock" size={15} />
      </span>
      <p>
        <b>{what}</b> {still}
      </p>
      <button type="button" className="ovl-btn ovl-btn-pri ovl-plannote-btn" onClick={onUpgrade}>
        {t("Upgrade")}
      </button>
    </div>
  );
}
