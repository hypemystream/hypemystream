import { useState, useEffect } from "react";
import { runtimeCopyForGame, gtaProfileForGame } from "../../../../../shared/game-connection-types";
import { useGameInstallDependencies } from "../../../data/setup";
import { setupIpcErrorMessage } from "../setup-errors";
import { useT } from "@hms/i18n/react";

export function Step2InstallDependencies({ game: game2, status, depUpdate, onProgressChange, onRefetch }) {
  const t2 = useT();
  const installDeps = useGameInstallDependencies(game2.id);
  const [error2, setError] = useState(null);
  const runtime = runtimeCopyForGame(game2);
  const loaderName = runtime?.name ?? t2("the mod loader");
  const isGtaV = gtaProfileForGame(game2) === "gta-v";
  const installing = installDeps.isPending;
  useEffect(() => {
    onProgressChange(installing);
  }, [installing, onProgressChange]);
  const handleInstall = async () => {
    setError(null);
    try {
      await installDeps.mutateAsync();
      onRefetch();
    } catch (err) {
      setError(setupIpcErrorMessage(err, t2, t2("Mod loader install didn't finish — try again.")));
    }
  };
  const gtaRuntimeAction =
    game2.engine === "gta" && (depUpdate.baselineRequired || depUpdate.needsRepair || depUpdate.updateAvailable);
  const upToDate =
    !!status?.hasDependencies && !depUpdate.baselineRequired && !depUpdate.needsRepair && !depUpdate.updateAvailable;
  const updateAvailable = !!status?.hasDependencies && depUpdate.updateAvailable;
  const sharedRuntime = !!status?.hasDependencies && status?.runtimeManagedByUs === false;
  const cardState = installing
    ? "installing"
    : error2
      ? "error"
      : depUpdate.needsRepair
        ? "repair"
        : depUpdate.baselineRequired
          ? "baseline"
          : updateAvailable
            ? "update"
            : upToDate
              ? "done"
              : "idle";
  return (
    <>
      <h3 className="gta-wizard__heading">
        <span className="gta-wizard__heading-icon" aria-hidden="true">
          🧩
        </span>
        {gtaRuntimeAction
          ? isGtaV
            ? t2("Update GTA Runtime")
            : t2("Update mod loader")
          : runtime
            ? t2("Install mod loader ({name})", { name: runtime.name })
            : t2("Install mod loader")}
      </h3>
      <p className="gta-wizard__lede">
        {runtime?.details ??
          t2(
            "{name} is the modding framework this game needs. We'll download the correct release for this game and extract it into your game folder.",
            { name: loaderName },
          )}
      </p>
      <div
        className={`gta-wizard-card${cardState === "done" ? " gta-wizard-card--success" : cardState === "error" || cardState === "repair" ? " gta-wizard-card--danger" : ""}`}
      >
        {cardState === "installing" ? (
          <div className="gta-wizard-spinner" aria-hidden="true" />
        ) : (
          <span className="gta-wizard-card__icon" aria-hidden="true">
            {cardState === "done" ? "✓" : cardState === "error" ? "⚠️" : cardState === "update" ? "⬆" : "🧩"}
          </span>
        )}
        <div className="gta-wizard-card__body">
          <p className="gta-wizard-card__title">
            {cardState === "installing"
              ? t2("Installing mod loader…")
              : cardState === "done"
                ? sharedRuntime
                  ? t2("{name} already on your system", { name: loaderName })
                  : t2("Mod loader is up to date")
                : cardState === "repair"
                  ? isGtaV
                    ? t2("GTA Runtime needs repair")
                    : t2("Mod loader needs repair")
                  : cardState === "baseline"
                    ? isGtaV
                      ? t2("GTA Runtime update required")
                      : t2("Finish mod loader setup")
                    : cardState === "update"
                      ? t2("Mod loader update available")
                      : cardState === "error"
                        ? t2("Install didn't finish")
                        : t2("Ready to install")}
          </p>
          <p className="gta-wizard-card__detail">
            {cardState === "installing"
              ? t2("Hang tight — closing this window now could leave the mod loader half-installed.")
              : cardState === "done"
                ? sharedRuntime
                  ? t2("We'll use your existing {name} — your other {addons} are left alone.", {
                      name: loaderName,
                      addons: runtime?.addons ?? t2("mods"),
                    })
                  : t2("You can move on to the next step.")
                : cardState === "repair"
                  ? isGtaV
                    ? t2("ScriptHookV and the ASI Loader must both be present and match the last installed package.")
                    : t2("One or more runtime files are missing or no longer match the installed release.")
                  : cardState === "baseline"
                    ? isGtaV
                      ? t2(
                          "Your GTA Runtime was installed before version tracking was added. Update it once so HypeMyStream can keep ScriptHookV and the ASI Loader current.",
                        )
                      : t2(
                          "The runtime is present but hasn't been recorded by HypeMyStream yet. Install it once so future updates and repairs are tracked safely.",
                        )
                    : cardState === "update"
                      ? t2("A newer release is available — re-install to pick it up.")
                      : cardState === "error"
                        ? t2("Make sure the game is closed, then try again.")
                        : t2("We'll fetch the latest release and extract it.")}
          </p>
        </div>
      </div>
      {error2 && <p className="gta-wizard-error">{error2}</p>}
      {cardState !== "done" && (
        <div className="gta-wizard__footer-actions" style={{ marginLeft: 0 }}>
          <button type="button" className="btn btn--primary" onClick={() => void handleInstall()} disabled={installing}>
            {installing
              ? t2("Installing…")
              : gtaRuntimeAction
                ? isGtaV
                  ? t2("Update GTA Runtime")
                  : t2("Update mod loader")
                : cardState === "update"
                  ? t2("Update mod loader")
                  : cardState === "error"
                    ? t2("Retry")
                    : t2("Install mod loader")}
          </button>
        </div>
      )}
    </>
  );
}
