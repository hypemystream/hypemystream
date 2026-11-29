import { useState } from "react";
import { SMART_APP_CONTROL_VERDICT } from "../../../shared/smart-app-control";
import { QuietInjectionFix } from "./launcher/popups/QuietInjectionFix";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { copyText } from "./launcher/system/runtime";
import { useT } from "@hms/i18n/react";

export function InjectionFixModal({
  gameName,
  installPath,
  verdict,
  blockedFiles = [],
  gameRunning,
  repairing,
  onOpenAntivirus,
  onOpenSmartAppControl,
  onRepair,
  onLaunch,
  onClose,
}) {
  const t2 = useT();
  const [copied, setCopied] = useState(false);
  const isSmartAppControl = verdict === SMART_APP_CONTROL_VERDICT;
  const isBlocked = verdict === "blocked";
  const quietLauncher = useQuietPopups();
  const copyPath = async () => {
    if (!installPath) return;
    if (!(await copyText(installPath))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  if (quietLauncher) {
    return (
      <QuietInjectionFix
        gameName={gameName}
        installPath={installPath}
        isBlocked={isBlocked}
        isSmartAppControl={isSmartAppControl}
        blockedFiles={blockedFiles}
        gameRunning={gameRunning}
        repairing={repairing}
        copied={copied}
        onCopyPath={() => void copyPath()}
        onOpenAntivirus={onOpenAntivirus}
        onOpenSmartAppControl={onOpenSmartAppControl}
        onRepair={onRepair}
        onLaunch={onLaunch}
        onClose={onClose}
      />
    );
  }
  const repairButton = (
    <div>
      <button type="button" className="btn btn--primary" onClick={onRepair} disabled={repairing || gameRunning}>
        {repairing ? t2("Repairing…") : t2("Repair the mod")}
      </button>
      {gameRunning && (
        <p style={{ fontSize: 11, color: "var(--warning, #f5a623)", marginTop: 4 }}>
          {t2("Close {game} first, then Repair.", { game: gameName })}
        </p>
      )}
    </div>
  );
  return (
    <div className="bug-report-overlay" onClick={onClose}>
      <div className="bug-report-modal" onClick={(e) => e.stopPropagation()}>
        <div className="bug-report-header">
          <div className="bug-report-header-left">
            <h3 className="bug-report-title">{t2("Let's get {game} connected", { game: gameName })}</h3>
          </div>
          <button type="button" className="bug-report-close" onClick={onClose} title={t2("Close")}>
            ✕
          </button>
        </div>
        <div className="bug-report-body">
          {isSmartAppControl ? (
            <>
              <p style={{ fontSize: 13, marginBottom: 14 }}>
                {t2(
                  "Your mod is installed, but Windows Smart App Control is stopping it from starting. Antivirus exclusions don't affect it.",
                )}
              </p>
              <div style={{ marginBottom: 16 }}>
                <p className="bug-report-label">{t2("Turn off Smart App Control")}</p>
                <p style={{ fontSize: 12, marginBottom: 6 }}>
                  {t2(
                    "Smart App Control blocks game mods because Windows doesn't recognise their files. In Windows Security, open App & browser control → Smart App Control settings, and choose Off.",
                  )}
                </p>
                <p style={{ fontSize: 11, color: "var(--warning, #f5a623)", marginBottom: 8 }}>
                  {t2(
                    "It's your choice: on some versions of Windows it can't be turned back on without reinstalling Windows. Microsoft Defender keeps protecting your PC either way.",
                  )}
                </p>
                {blockedFiles.length > 0 && (
                  <p style={{ fontSize: 11, color: "var(--text-tertiary, #888)", marginBottom: 8 }}>
                    {t2("Blocked by Windows: {files}", { files: blockedFiles.slice(0, 3).join(", ") })}
                  </p>
                )}
                <button type="button" className="btn btn--secondary" onClick={onOpenSmartAppControl}>
                  {t2("Open Windows Security")}
                </button>
              </div>
              <div>
                <p className="bug-report-label">{t2("Restart {game}", { game: gameName })}</p>
                <p style={{ fontSize: 12, marginBottom: 6 }}>
                  {t2("Close the game, then launch it again. Your mod doesn't need reinstalling.")}
                </p>
                <button type="button" className="btn btn--secondary" onClick={onLaunch} disabled={gameRunning}>
                  {t2("Launch {game}", { game: gameName })}
                </button>
              </div>
            </>
          ) : isBlocked ? (
            <>
              <p style={{ fontSize: 13, marginBottom: 14 }}>
                {t2(
                  "Your mod is installed, but Windows or your antivirus is stopping it from starting. These steps usually fix it.",
                )}
              </p>
              <div style={{ marginBottom: 16 }}>
                <p className="bug-report-label">{t2("1. Allow the mod through your security software")}</p>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={onOpenAntivirus}
                  style={{ marginBottom: 8 }}
                >
                  {t2("Open Windows Security")}
                </button>
                {installPath && (
                  <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    <code
                      style={{
                        fontSize: 11,
                        padding: "3px 6px",
                        borderRadius: 4,
                        background: "var(--surface-sunken, rgba(0,0,0,0.2))",
                        wordBreak: "break-all",
                      }}
                    >
                      {installPath}
                    </code>
                    <button type="button" className="btn btn--secondary" onClick={copyPath}>
                      {copied ? t2("Copied!") : t2("Copy path")}
                    </button>
                  </div>
                )}
                <p style={{ fontSize: 11, color: "var(--text-tertiary, #888)", marginTop: 4 }}>
                  {t2(
                    "In Windows Security, open Virus & threat protection → Manage settings → Exclusions, and add this folder.",
                  )}
                </p>
              </div>
              <div style={{ marginBottom: 16 }}>
                <p className="bug-report-label">{t2("2. Repair the mod")}</p>
                {repairButton}
              </div>
              <div>
                <p className="bug-report-label">{t2("3. Launch and check")}</p>
                <button type="button" className="btn btn--secondary" onClick={onLaunch}>
                  {t2("Launch {game}", { game: gameName })}
                </button>
              </div>
            </>
          ) : (
            <>
              <p style={{ fontSize: 13, marginBottom: 14 }}>
                {t2(
                  "Your mod loader is missing or was turned off — a game update may have reset it. Repairing reinstalls it.",
                )}
              </p>
              {repairButton}
            </>
          )}
          <p style={{ fontSize: 11, color: "var(--text-tertiary, #888)", marginTop: 16 }}>
            {t2("Still not connected after this? Use the Report a Bug button in the corner and we'll take a look.")}
          </p>
        </div>
      </div>
    </div>
  );
}
