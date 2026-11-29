import { useState } from "react";
import { runtimeCopyForEngine } from "../../../../shared/game-connection-types";
import { useGameCleanRepairMod } from "../../data/setup";
import { Modal } from "../Modal";
import { QuietDone, QuietConfirm } from "../launcher/popups/QuietConfirm";
import { PopIcon } from "../launcher/popups/icons";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function CleanRepairConfirmModal({ gameId, gameName, engine, onClose, onRepaired }) {
  const t2 = useT();
  const repair = useGameCleanRepairMod(gameId);
  const runtime = runtimeCopyForEngine(engine) ?? { name: "UE4SS", addons: "UE4SS mods" };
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
            {t2("{name} now has a fresh mod loader and mod.", { name: gameName })}{" "}
            {t2("Launch the game to check the connection.")}
          </p>
        </QuietDone>
      );
    }
    return (
      <QuietConfirm
        icon="refresh"
        tone="danger"
        title={t2("Clean and repair the mod?")}
        confirmLabel={t2("Clean & repair")}
        pendingLabel={t2("Cleaning & reinstalling…")}
        onConfirm={() => void handleConfirm()}
        onCancel={onClose}
        danger
        pending={repair.isPending}
        error={error2}
      >
        <p className="qp-copy">
          {t2(
            "For when the mod won't connect after installing or updating. We rebuild {name}'s mod loader, then reinstall our mod.",
            { name: gameName },
          )}
        </p>
        <ul className="qp-wipe" aria-label={t2("What this touches")}>
          <li>
            <PopIcon name="folder" />
            <span>{t2("{runtime}, the mod loader", { runtime: runtime.name })}</span>
            <span className="qp-st">
              <span className="qp-d qp-d--warn" />
              {t2("Rebuilt")}
            </span>
          </li>
          <li>
            <PopIcon name="trash" />
            <b>{t2("{addons} you added yourself", { addons: runtime.addons })}</b>
            <span className="qp-st">
              <span className="qp-d qp-d--red" />
              {t2("Wiped")}
            </span>
          </li>
          <li>
            <PopIcon name="shield" />
            <span>{t2("Game files and saves")}</span>
            <span className="qp-st">
              <span className="qp-d qp-d--ok" />
              {t2("Untouched")}
            </span>
          </li>
        </ul>
      </QuietConfirm>
    );
  }
  if (repaired) {
    return (
      <Modal title={t2("Mod reinstalled")} onClose={onRepaired}>
        <div className="gta-uninstall">
          <p className="gta-uninstall__lede">
            <strong>
              {"✓ "}
              {t2("{name} now has a fresh mod loader and mod.", { name: gameName })}
            </strong>{" "}
            {t2("Launch the game to check the connection.")}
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
    <Modal title={t2("Clean and repair the mod?")} onClose={onClose}>
      <div className="gta-uninstall">
        <p className="gta-uninstall__lede">
          {t2(
            "This removes the game's mod loader ({runtime}) and everything inside it — including any {addons} you've added yourself — then reinstalls a fresh copy of our mod.",
            { runtime: runtime.name, addons: runtime.addons },
          )}{" "}
          {t2("Use this when the mod won't connect after installing or updating.")}
        </p>
        <p className="gta-uninstall__safe">
          <strong>{t2("Your saves are safe.")}</strong>{" "}
          {t2("Your game files and saves aren't touched — only the mod loader folder is rebuilt.")}
        </p>
        {error2 && <p className="gta-uninstall__error">{error2}</p>}
        <div className="gta-uninstall__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={repair.isPending}>
            {t2("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => void handleConfirm()}
            disabled={repair.isPending}
          >
            {repair.isPending ? t2("Cleaning & reinstalling…") : t2("Clean & repair")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
