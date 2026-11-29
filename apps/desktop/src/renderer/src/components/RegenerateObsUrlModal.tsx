import { useState } from "react";
import { Modal } from "./Modal";
import { QuietConfirm } from "./launcher/popups/QuietConfirm";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function RegenerateObsUrlModal({ onConfirm, onClose, onRegenerated, message }) {
  const t = useT();
  const quietLauncher = useQuietPopups();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const handleConfirm = async () => {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      onRegenerated?.();
      onClose();
    } catch {
      setError(t("Couldn't regenerate the URL. Try again."));
    } finally {
      setPending(false);
    }
  };
  const copy =
    message ??
    t(
      "This creates a new OBS URL with a new secret. Replace the URL in every OBS Browser Source. Old URLs that already include a secret stop working immediately. Older URLs without a secret keep working for now and will stop in a future update.",
    );
  if (quietLauncher) {
    return (
      <QuietConfirm
        icon="refresh"
        tone="danger"
        title={t("Regenerate the OBS URL?")}
        confirmLabel={t("Regenerate URL")}
        pendingLabel={t("Regenerating…")}
        onConfirm={() => void handleConfirm()}
        onCancel={onClose}
        danger
        pending={pending}
        error={error}
      >
        <p className="qp-copy">{copy}</p>
      </QuietConfirm>
    );
  }
  return (
    <Modal title={t("Regenerate the OBS URL?")} onClose={pending ? () => {} : onClose}>
      <div className="gta-uninstall">
        <p className="gta-uninstall__lede">{copy}</p>
        {error && <p className="gta-uninstall__error">{error}</p>}
        <div className="gta-uninstall__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={pending}>
            {t("Cancel")}
          </button>
          <button type="button" className="btn btn--danger" onClick={() => void handleConfirm()} disabled={pending}>
            {pending ? t("Regenerating…") : t("Regenerate URL")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
