import { useState } from "react";
import { useGameRecoverConflicts } from "../../data/setup";
import { Modal } from "../Modal";
import { QuietDone, QuietConfirm } from "../launcher/popups/QuietConfirm";
import { PopIcon } from "../launcher/popups/icons";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { setupIpcErrorMessage } from "./setup-errors";
import { useT } from "@hms/i18n/react";

export function ConflictRecoveryModal({ gameId, gameName, conflicts, onClose, onRecovered }) {
  const t2 = useT();
  const recovery = useGameRecoverConflicts(gameId);
  const [error2, setError] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const quietLauncher = useQuietPopups();
  const canRecover = conflicts.some((conflict) => conflict.recoverable);
  const recoveryNotices = [...new Set(conflicts.flatMap((conflict) => conflict.recoveryNotice ?? []))];
  const handleRecover = async () => {
    setError(null);
    try {
      const result = await recovery.mutateAsync();
      if (result.status === "complete" && !result.backupPath) {
        onRecovered();
        return;
      }
      setOutcome(result);
    } catch (err) {
      setError(setupIpcErrorMessage(err, t2, t2("Couldn't resolve the detected mod conflict.")));
    }
  };
  if (quietLauncher) {
    if (outcome !== null) {
      const partial = outcome.status === "partial";
      return (
        <QuietDone
          size="m"
          icon={partial ? "warn" : "check"}
          tone={partial ? "warning" : "success"}
          title={partial ? t2("Mod conflict partly resolved") : t2("Mod conflict resolved")}
          onDone={onRecovered}
        >
          <p className="qp-copy">
            {partial
              ? t2("Mod conflict recovery could not finish.")
              : t2("The conflicting files were set aside and the supported mod stack was restored.")}
          </p>
          {outcome.backupPath && (
            <>
              <p className="qp-sub qp-gap">
                {partial
                  ? t2("Nothing was deleted. Files that were moved are backed up inside the game folder at:")
                  : t2("Nothing was deleted. The original files are backed up inside the game folder at:")}
              </p>
              <div className="qp-files">
                <code>{outcome.backupPath}</code>
              </div>
            </>
          )}
          {outcome.failed.length > 0 && (
            <>
              <p className="qp-error">
                <PopIcon name="warn" />
                <span>{t2("These files could not be moved. Close the game and try again:")}</span>
              </p>
              <div className="qp-files">
                {outcome.failed.map((file) => (
                  <code key={file}>{file}</code>
                ))}
              </div>
            </>
          )}
          {outcome.repairFailed && (
            <p className="qp-error">
              <PopIcon name="warn" />
              <span>
                {t2("The supported mod stack could not be restored. Check your connection and try setup again.")}
              </span>
            </p>
          )}
        </QuietDone>
      );
    }
    return (
      <QuietConfirm
        size="l"
        alert={false}
        icon="warn"
        tone="warning"
        title={t2("Review mod conflict")}
        lede={t2("We found a specific on-disk conflict that can prevent {name}'s mod commands from working.", {
          name: gameName,
        })}
        confirmLabel={t2("Back up and resolve")}
        pendingLabel={t2("Resolving conflict…")}
        onConfirm={() => void handleRecover()}
        onCancel={onClose}
        cancelLabel={canRecover ? undefined : t2("Close")}
        hideConfirm={!canRecover}
        pending={recovery.isPending}
        error={error2}
      >
        {conflicts.map((conflict) => (
          <div key={conflict.code} className="qp-ncard">
            <PopIcon name="warn" />
            <div>
              <b>{t2(conflict.title)}</b>
              <p>{t2(conflict.detail, conflict.detailParams)}</p>
              <div className="qp-files">
                {conflict.paths.map((path) => (
                  <code key={path}>{path}</code>
                ))}
              </div>
            </div>
          </div>
        ))}
        {recoveryNotices.map((notice) => (
          <p key={notice} className="qp-sub qp-gap">
            {t2(notice)}
          </p>
        ))}
        <p className="qp-safe">
          <PopIcon name="shield" />
          <span>
            <b>{t2("Your files are safe.")}</b>{" "}
            {t2(
              "Recovery moves only the files listed above into a backup folder; it doesn't delete saves or other mods.",
            )}
          </span>
        </p>
      </QuietConfirm>
    );
  }
  if (outcome !== null) {
    const partial = outcome.status === "partial";
    return (
      <Modal title={partial ? t2("Mod conflict partly resolved") : t2("Mod conflict resolved")} onClose={onRecovered}>
        <div className="gta-uninstall">
          <p className="gta-uninstall__lede">
            <strong>
              {partial
                ? t2("Mod conflict recovery could not finish.")
                : `✓ ${t2("The conflicting files were set aside and the supported mod stack was restored.")}`}
            </strong>
          </p>
          {outcome.backupPath && (
            <>
              <p className="gta-uninstall__safe">
                {partial
                  ? t2("Nothing was deleted. Files that were moved are backed up inside the game folder at:")
                  : t2("Nothing was deleted. The original files are backed up inside the game folder at:")}
              </p>
              <div className="gta-uninstall__files">{outcome.backupPath}</div>
            </>
          )}
          {outcome.failed.length > 0 && (
            <>
              <p className="gta-uninstall__error">
                {t2("These files could not be moved. Close the game and try again:")}
              </p>
              <div className="gta-uninstall__files">{outcome.failed.join("\n")}</div>
            </>
          )}
          {outcome.repairFailed && (
            <p className="gta-uninstall__error">
              {t2("The supported mod stack could not be restored. Check your connection and try setup again.")}
            </p>
          )}
          <div className="gta-uninstall__actions">
            <button type="button" className="btn btn--primary" onClick={onRecovered}>
              {t2("Done")}
            </button>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={t2("Review mod conflict")} onClose={onClose}>
      <div className="gta-uninstall">
        <p className="gta-uninstall__lede">
          {t2("We found a specific on-disk conflict that can prevent {name}'s mod commands from working.", {
            name: gameName,
          })}
        </p>
        {conflicts.map((conflict) => (
          <div key={conflict.code} className="mod-conflict-card">
            <strong>{t2(conflict.title)}</strong>
            <p>{t2(conflict.detail, conflict.detailParams)}</p>
            <div className="gta-uninstall__files">{conflict.paths.join("\n")}</div>
          </div>
        ))}
        {recoveryNotices.map((notice) => (
          <p key={notice} className="gta-uninstall__safe">
            {t2(notice)}
          </p>
        ))}
        <p className="gta-uninstall__safe">
          <strong>{t2("Your files are safe.")}</strong>{" "}
          {t2(
            "Recovery moves only the files listed above into a backup folder; it doesn't delete saves or other mods.",
          )}
        </p>
        {error2 && <p className="gta-uninstall__error">{error2}</p>}
        <div className="gta-uninstall__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={recovery.isPending}>
            {t2("Cancel")}
          </button>
          {canRecover && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void handleRecover()}
              disabled={recovery.isPending}
            >
              {recovery.isPending ? t2("Resolving conflict…") : t2("Back up and resolve")}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
