import { useState, useEffect } from "react";
import { engineUsesUnsignedLoader } from "../../../../../shared/smart-app-control";
import { isModUpdateAvailable } from "../../../../../shared/update-check";
import { useGameInstallMod, useSourceUrlHash, useSmartAppControl } from "../../../data/setup";
import { setupIpcErrorMessage } from "../setup-errors";
import { useT } from "@hms/i18n/react";

export function Step3InstallMod({ game: game2, status, completed, onProgressChange, onCompleted, onRefetch }) {
  const t2 = useT();
  const installMod = useGameInstallMod(game2.id);
  const [error2, setError] = useState(null);
  const installing = installMod.isPending;
  useEffect(() => {
    onProgressChange(installing);
  }, [installing, onProgressChange]);
  const modSourceHash = status?.modSourceHash ?? null;
  const installedVersionLabel = status?.modVersion ?? "?";
  const targetVersionLabel = game2.modVersion ?? "?";
  const liveSourceHash = useSourceUrlHash(game2.modFileUrl);
  const isOutdated = isModUpdateAvailable(modSourceHash, liveSourceHash, status?.modVersion, game2.modVersion);
  const isInstalled = !!status?.hasMod;
  const isCallOfDutyZombies = game2.engine === "call_of_duty_zombies";
  const loadsUnsignedDlls = engineUsesUnsignedLoader(game2.engine);
  const { data: smartAppControl } = useSmartAppControl(loadsUnsignedDlls);
  const showSmartAppControlNotice = loadsUnsignedDlls && smartAppControl?.state === "on";
  const handleInstall = async () => {
    setError(null);
    if (!game2.modFileUrl) {
      setError(t2("The mod download isn't available right now — please try again in a few minutes."));
      return;
    }
    try {
      await installMod.mutateAsync();
      onCompleted();
      onRefetch();
    } catch (err) {
      setError(setupIpcErrorMessage(err, t2, t2("The install didn't finish — try again.")));
    }
  };
  const state2 = installing
    ? "installing"
    : completed
      ? "done"
      : error2
        ? "error"
        : isOutdated
          ? "update"
          : isInstalled
            ? "done"
            : "idle";
  return (
    <>
      <h3 className="gta-wizard__heading">
        <span className="gta-wizard__heading-icon" aria-hidden="true">
          📦
        </span>
        {t2("Install the mod")}
      </h3>
      <p className="gta-wizard__lede">
        {isCallOfDutyZombies ? (
          <>
            {t2("Close Black Ops III first. We'll download")} <strong>{game2.name}</strong>
            {" v"}
            {targetVersionLabel}{" "}
            {t2(
              "and install it into the game's dedicated mods folder. Intended for offline or private Zombies sessions.",
            )}
          </>
        ) : (
          <>
            {t2("We'll download")} <strong>{game2.name}</strong>
            {" v"}
            {targetVersionLabel}{" "}
            {t2("and copy it into your game folder. This usually takes 5–15 seconds depending on your connection.")}
          </>
        )}
      </p>
      {isCallOfDutyZombies && (
        <div className="setup-install-notices">
          <InstallNotice title={t2("Steam only")} kind="info">
            {t2("Only the Steam version of Black Ops III is supported.")}
          </InstallNotice>
          <InstallNotice title={t2("Launch through HypeMyStream")} kind="launch">
            {t2(
              "After setup, you must launch Black Ops III through HypeMyStream using the {launchButton} button. Keep HypeMyStream open while you play.",
              { launchButton: t2("Launch {name}", { name: game2.name }) },
            )}
          </InstallNotice>
          <InstallNotice title={t2("Possible mod conflicts")} kind="warning">
            {t2(
              "Connection issues can have several causes. We recommend avoiding third-party mods from Steam Workshop or other sources, as they can conflict with the HypeMyStream mod.",
            )}
          </InstallNotice>
        </div>
      )}
      {showSmartAppControlNotice && (
        <div className="setup-install-notices">
          <InstallNotice title={t2("Windows Smart App Control is on")} kind="warning">
            {t2(
              "It can stop this mod from starting. If {game} opens without the mod working, the game's page will show you how to fix it.",
              { game: game2.name },
            )}
          </InstallNotice>
        </div>
      )}
      <div
        className={`gta-wizard-card${state2 === "done" ? " gta-wizard-card--success" : state2 === "error" ? " gta-wizard-card--danger" : ""}`}
      >
        {state2 === "installing" ? (
          <div className="gta-wizard-spinner" aria-hidden="true" />
        ) : (
          <span className="gta-wizard-card__icon" aria-hidden="true">
            {state2 === "done" ? "✓" : state2 === "error" ? "⚠️" : state2 === "update" ? "⬆" : "📦"}
          </span>
        )}
        <div className="gta-wizard-card__body">
          <p className="gta-wizard-card__title">
            {state2 === "installing"
              ? t2("Installing the mod…")
              : state2 === "done"
                ? t2("Mod installed")
                : state2 === "update"
                  ? t2("Update available: v{from} → v{to}", {
                      from: installedVersionLabel ?? "?",
                      to: targetVersionLabel,
                    })
                  : state2 === "error"
                    ? t2("Install didn't finish")
                    : t2("Ready to install")}
          </p>
          <p className="gta-wizard-card__detail">
            {state2 === "installing"
              ? t2("Hang tight — closing this window now could leave the mod half-installed.")
              : state2 === "done"
                ? isCallOfDutyZombies
                  ? t2(
                      "v{version} is installed. Click Done, then use the {launchButton} button in HypeMyStream and keep the app open while you play.",
                      { version: targetVersionLabel, launchButton: t2("Launch {name}", { name: game2.name }) },
                    )
                  : t2("v{version} is in your game folder. Click Finish to wrap up.", { version: targetVersionLabel })
                : state2 === "update"
                  ? t2("Re-install to pick up the latest fixes and command additions.")
                  : state2 === "error"
                    ? t2("Make sure the game is closed, then try again.")
                    : t2("We'll download v{version} and install it for you.", { version: targetVersionLabel })}
          </p>
        </div>
      </div>
      {error2 && <p className="gta-wizard-error">{error2}</p>}
      {state2 !== "done" && (
        <div className="gta-wizard__footer-actions" style={{ marginLeft: 0 }}>
          <button type="button" className="btn btn--primary" onClick={() => void handleInstall()} disabled={installing}>
            {installing
              ? t2("Installing…")
              : state2 === "update"
                ? t2("Update mod")
                : state2 === "error"
                  ? t2("Try again")
                  : t2("Install")}
          </button>
        </div>
      )}
    </>
  );
}

function InstallNotice({ title, kind, children }) {
  return (
    <div className={`setup-install-notice setup-install-notice--${kind}`}>
      <span className="setup-install-notice__icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          {kind === "warning" ? (
            <>
              <path d="M10.3 4.3 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
              <path d="M12 9v5m0 3v.5" strokeLinecap="round" />
            </>
          ) : kind === "launch" ? (
            <path d="m9 5 10 7-10 7V5Z" strokeLinejoin="round" />
          ) : (
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v6m0-10v.5" strokeLinecap="round" />
            </>
          )}
        </svg>
      </span>
      <div className="setup-install-notice__body">
        <h4 className="setup-install-notice__title">{title}</h4>
        <p className="setup-install-notice__detail">{children}</p>
      </div>
    </div>
  );
}
