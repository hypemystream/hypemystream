import { useState } from "react";
import { useGameRebuildIl2cppInterop } from "../../data/setup";
import { Modal } from "../Modal";
import { QuietDone, QuietConfirm } from "../launcher/popups/QuietConfirm";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function Il2cppRepairModal({ gameId, gameName, onClose, onRepaired }) {
  const t2 = useT();
  const repair = useGameRebuildIl2cppInterop(gameId);
  const [error2, setError] = useState(null);
  const [repaired, setRepaired] = useState(false);
  const quietLauncher = useQuietPopups();
  const handleConfirm = async () => {
    setError(null);
    try {
      await repair.mutateAsync();
      setRepaired(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t2("Couldn't clean the old files — make sure {name} is fully closed and try again.", { name: gameName }),
      );
    }
  };
  if (quietLauncher) {
    if (repaired) {
      return (
        <QuietDone title={t2("Mod reinstalled")} onDone={onRepaired}>
          <p className="qp-copy">
            {t2("Unity mods rebuilt. Launch the game — the first boot may take a few minutes.")}
          </p>
        </QuietDone>
      );
    }
    return (
      <QuietConfirm
        icon="refresh"
        tone="accent"
        title={t2("Update {name}'s mod?", { name: gameName })}
        confirmLabel={t2("Update mod")}
        pendingLabel={t2("Repairing…")}
        onConfirm={() => void handleConfirm()}
        onCancel={onClose}
        pending={repair.isPending}
        error={error2}
      >
        <p className="qp-copy">
          {t2(
            "This game update changed Unity files that the HypeMyStream mod needs. Updating rebuilds HypeMyStream's files for this game and won't change your saves or other mods. The next time you launch {name}, it may take a few minutes to start while these files rebuild. This is normal — please wait and don't close the game.",
            { name: gameName },
          )}
        </p>
      </QuietConfirm>
    );
  }
  if (repaired) {
    return (
      <Modal title={t2("Mod reinstalled")} onClose={onRepaired}>
        <div className="gta-uninstall">
          <p className="gta-uninstall__lede">
            {t2("Unity mods rebuilt. Launch the game — the first boot may take a few minutes.")}
          </p>
          <div className="gta-uninstall__actions">
            <button type="button" className="btn btn--primary" onClick={onRepaired}>
              {t2("Done")}
            </button>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={t2("Update {name}'s mod?", { name: gameName })} onClose={onClose}>
      <div className="gta-uninstall">
        <p className="gta-uninstall__lede">
          {t2(
            "This game update changed Unity files that the HypeMyStream mod needs. Updating rebuilds HypeMyStream's files for this game and won't change your saves or other mods. The next time you launch {name}, it may take a few minutes to start while these files rebuild. This is normal — please wait and don't close the game.",
            { name: gameName },
          )}
        </p>
        {error2 && <p className="gta-uninstall__error">{error2}</p>}
        <div className="gta-uninstall__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={repair.isPending}>
            {t2("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void handleConfirm()}
            disabled={repair.isPending}
          >
            {repair.isPending ? t2("Repairing…") : t2("Update mod")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
