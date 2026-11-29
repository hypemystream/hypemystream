import { useLockCopy, lockCopy } from "../lock-copy";
import { QlIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function useProUpgrade() {
  return useLockCopy().onUpgrade;
}

export function ProFeaturePill({ onUpgrade, onOpen, short = false }) {
  const t2 = useT();
  const copy = lockCopy(t2, onUpgrade !== undefined);
  const label2 = short ? copy.badge : copy.feature;
  const content = (
    <>
      <QlIcon name="lock" size={12} />
      {label2}
    </>
  );
  if (onUpgrade) {
    return (
      <button type="button" className="qpro-pill" onClick={onUpgrade} aria-label={`${copy.feature}: ${t2("Upgrade")}`}>
        {content}
      </button>
    );
  }
  if (onOpen) {
    return (
      <button type="button" className="qpro-pill" onClick={onOpen} aria-label={copy.feature}>
        {content}
      </button>
    );
  }
  return <span className="qpro-pill">{content}</span>;
}

export function ProFeatureOverlay({ name: name2, onUpgrade }) {
  const t2 = useT();
  const copy = lockCopy(t2, onUpgrade !== undefined);
  return (
    <div className="qpro-scrim">
      <div className="qpro-card" role="note">
        <span className="qpro-badge">
          <QlIcon name="lock" size={13} />
          {copy.feature}
        </span>
        <strong>{name2}</strong>
        <span>
          {onUpgrade
            ? t2("Not on your plan. Set it up and test it here, then upgrade to use it on stream.")
            : t2("Not available yet. You can still set it up and test it here.")}
        </span>
        {onUpgrade && (
          <button type="button" className="qpro-btn" onClick={onUpgrade}>
            {t2("Upgrade")}
          </button>
        )}
      </div>
    </div>
  );
}
