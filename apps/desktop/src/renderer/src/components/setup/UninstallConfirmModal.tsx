import { useState } from "react";
import { runtimeCopyForGame } from "../../../../shared/game-connection-types";
import { useGameUninstallMod } from "../../data/setup";
import { Modal } from "../Modal";
import { QuietDone, QuietConfirm } from "../launcher/popups/QuietConfirm";
import { PopIcon } from "../launcher/popups/icons";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { setupIpcErrorMessage } from "./setup-errors";
import { useT } from "@hms/i18n/react";

export function UninstallConfirmModal({ game: game2, onClose, onUninstalled }) {
  const t2 = useT();
  const remove = useGameUninstallMod(game2.id);
  const runtime = runtimeCopyForGame(game2);
  const [error2, setError] = useState(null);
  const [removed, setRemoved] = useState(false);
  const quietLauncher = useQuietPopups();
  const handleConfirm = async () => {
    setError(null);
    try {
      await remove.mutateAsync();
      setRemoved(true);
    } catch (err) {
      setError(
        setupIpcErrorMessage(
          err,
          t2,
          t2("Couldn't remove all the files — close {name} and try again.", { name: game2.name }),
        ),
      );
    }
  };
  if (quietLauncher) {
    if (removed) {
      return (
        <QuietDone title={t2("Mod removed")} onDone={onUninstalled}>
          <p className="qp-copy">
            {t2("{name} mod removed.", { name: game2.name })}{" "}
            {runtime
              ? t2("Any {name} you already had, and other {addons} you've added, are left in place.", {
                  name: runtime.name,
                  addons: runtime.addons,
                })
              : null}{" "}
            {t2("To use the mod again, just run Set Up.")}
          </p>
        </QuietDone>
      );
    }
    return (
      <QuietConfirm
        icon="trash"
        tone="danger"
        title={t2("Remove the mod?")}
        confirmLabel={t2("Uninstall")}
        pendingLabel={t2("Removing…")}
        onConfirm={() => void handleConfirm()}
        onCancel={onClose}
        danger
        pending={remove.isPending}
        error={error2}
      >
        <p className="qp-copy">
          {t2("This removes the {name} mod: the mod directory and the files we installed for it.", {
            name: game2.name,
          })}
        </p>
        {runtime && (
          <p className="qp-sub qp-gap">
            {t2(
              "If we installed {name} for you and no other mod still needs it, we'll remove that too. A {name} you already had, and any other {addons} you've added, are left alone.",
              { name: runtime.name, addons: runtime.addons },
            )}
          </p>
        )}
        <p className="qp-safe">
          <PopIcon name="shield" />
          <span>
            <b>{t2("Your saves are safe.")}</b>{" "}
            {t2(
              "{name} stores them outside the game folder. To return to an unmodified game, reinstall mod-free or leave the mod loader disabled.",
              { name: game2.name },
            )}
          </span>
        </p>
      </QuietConfirm>
    );
  }
  if (removed) {
    return (
      <Modal title={t2("Mod removed")} onClose={onUninstalled}>
        <div className="gta-uninstall">
          <p className="gta-uninstall__lede">
            <strong>
              {"✓ "}
              {t2("{name} mod removed.", { name: game2.name })}
            </strong>
            {runtime
              ? ` ${t2("Any {name} you already had, and other {addons} you've added, are left in place.", { name: runtime.name, addons: runtime.addons })}`
              : ""}{" "}
            {t2("To use the mod again, just run Set Up.")}
          </p>
          <div className="gta-uninstall__actions">
            <button type="button" className="btn btn--primary" onClick={onUninstalled}>
              {t2("Done")}
            </button>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={t2("Remove the mod?")} onClose={onClose}>
      <div className="gta-uninstall">
        <p className="gta-uninstall__lede">
          {t2("This removes the {name} mod: the mod directory and the files we installed for it.", {
            name: game2.name,
          })}
          {runtime
            ? ` ${t2("If we installed {name} for you and no other mod still needs it, we'll remove that too. A {name} you already had, and any other {addons} you've added, are left alone.", { name: runtime.name, addons: runtime.addons })}`
            : ""}
        </p>
        <p className="gta-uninstall__safe">
          <strong>{t2("Your saves are safe.")}</strong>{" "}
          {t2(
            "{name} stores them outside the game folder. To return to an unmodified game, reinstall mod-free or leave the mod loader disabled.",
            { name: game2.name },
          )}
        </p>
        {error2 && <p className="gta-uninstall__error">{error2}</p>}
        <div className="gta-uninstall__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={remove.isPending}>
            {t2("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => void handleConfirm()}
            disabled={remove.isPending}
          >
            {remove.isPending ? t2("Removing…") : t2("Uninstall")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
