import { useId } from "react";
import { Spinner, QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function QuietInjectionFix({
  gameName,
  installPath,
  isBlocked,
  isSmartAppControl = false,
  blockedFiles = [],
  gameRunning,
  repairing,
  copied,
  onCopyPath,
  onOpenAntivirus,
  onOpenSmartAppControl,
  onRepair,
  onLaunch,
  onClose,
}) {
  const t2 = useT();
  const titleId = useId();
  const ledeId = useId();
  const repair = (
    <>
      {gameRunning && (
        <p className="qp-warnln">
          <PopIcon name="warn" />
          {t2("Close {game} first, then Repair.", { game: gameName })}
        </p>
      )}
      <div className="qp-acts">
        <button
          type="button"
          className={`qp-btn qp-sm ${isBlocked ? "qp-sec" : "qp-pri"}`}
          onClick={onRepair}
          disabled={repairing || gameRunning}
        >
          {repairing && <Spinner />}
          {repairing ? t2("Repairing…") : t2("Repair the mod")}
        </button>
      </div>
    </>
  );
  return (
    <QuietSheet size="m" labelledBy={titleId} describedBy={ledeId} onEscape={onClose} className="qp-fix">
      <SheetHeader
        lead={<SheetBadge icon="shield" tone="warning" />}
        title={t2("Let's get {game} connected", { game: gameName })}
        titleId={titleId}
        lede={
          isSmartAppControl
            ? t2(
                "Your mod is installed, but Windows Smart App Control is stopping it from starting. Antivirus exclusions don't affect it.",
              )
            : isBlocked
              ? t2(
                  "Your mod is installed, but Windows or your antivirus is stopping it from starting. These steps usually fix it.",
                )
              : t2(
                  "Your mod loader is missing or was turned off — a game update may have reset it. Repairing reinstalls it.",
                )
        }
        ledeId={ledeId}
        onClose={onClose}
      />
      <SheetBody>
        {isSmartAppControl ? (
          <ol className="qp-nsteps">
            <li>
              <span className="qp-n">1</span>
              <div>
                <b>{t2("Turn off Smart App Control")}</b>
                <p>
                  {t2(
                    "Smart App Control blocks game mods because Windows doesn't recognise their files. In Windows Security, open App & browser control → Smart App Control settings, and choose Off.",
                  )}
                </p>
                <p className="qp-warnln">
                  <PopIcon name="warn" />
                  {t2(
                    "It's your choice: on some versions of Windows it can't be turned back on without reinstalling Windows. Microsoft Defender keeps protecting your PC either way.",
                  )}
                </p>
                {blockedFiles.length > 0 && (
                  <p className="qp-hint">
                    {t2("Blocked by Windows: {files}", { files: blockedFiles.slice(0, 3).join(", ") })}
                  </p>
                )}
                <div className="qp-acts">
                  <button type="button" className="qp-btn qp-sec qp-sm" onClick={onOpenSmartAppControl}>
                    {t2("Open Windows Security")}
                    <PopIcon name="ext" />
                  </button>
                </div>
              </div>
            </li>
            <li>
              <span className="qp-n">2</span>
              <div>
                <b>{t2("Restart {game}", { game: gameName })}</b>
                <p>{t2("Close the game, then launch it again. Your mod doesn't need reinstalling.")}</p>
                <div className="qp-acts">
                  <button type="button" className="qp-btn qp-pri qp-sm" onClick={onLaunch} disabled={gameRunning}>
                    <PopIcon name="play" />
                    {t2("Launch {game}", { game: gameName })}
                  </button>
                </div>
              </div>
            </li>
          </ol>
        ) : isBlocked ? (
          <ol className="qp-nsteps">
            <li>
              <span className="qp-n">1</span>
              <div>
                <b>{t2("Allow the mod through your security software")}</b>
                <p>
                  {t2(
                    "In Windows Security, open Virus & threat protection → Manage settings → Exclusions, and add this folder.",
                  )}
                </p>
                {installPath && (
                  <div className="qp-path">
                    <code title={installPath}>{installPath}</code>
                    <button type="button" className="qp-btn qp-sec qp-sm" onClick={onCopyPath}>
                      <PopIcon name={copied ? "check" : "copy"} />
                      {copied ? t2("Copied!") : t2("Copy path")}
                    </button>
                  </div>
                )}
                <div className="qp-acts">
                  <button type="button" className="qp-btn qp-sec qp-sm" onClick={onOpenAntivirus}>
                    {t2("Open Windows Security")}
                    <PopIcon name="ext" />
                  </button>
                </div>
              </div>
            </li>
            <li>
              <span className="qp-n">2</span>
              <div>
                <b>{t2("Repair the mod")}</b>
                {repair}
              </div>
            </li>
            <li>
              <span className="qp-n">3</span>
              <div>
                <b>{t2("Launch and check")}</b>
                <div className="qp-acts">
                  <button type="button" className="qp-btn qp-pri qp-sm" onClick={onLaunch}>
                    <PopIcon name="play" />
                    {t2("Launch {game}", { game: gameName })}
                  </button>
                </div>
              </div>
            </li>
          </ol>
        ) : (
          repair
        )}
      </SheetBody>
      <SheetFooter>
        <span className="qp-hint">
          {t2("Still not connected after this? Use the Report a Bug button in the corner and we'll take a look.")}
        </span>
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" onClick={onClose}>
          {t2("Close")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
