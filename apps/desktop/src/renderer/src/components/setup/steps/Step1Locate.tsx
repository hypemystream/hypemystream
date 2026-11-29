import { useGameSetupStatus, useRescanGameSetup, useSetGameInstallDir } from "../../../data/setup";
import { setupIpcErrorMessage } from "../setup-errors";
import { useT } from "@hms/i18n/react";

function isStoreBlocked(source, storeUnsupported) {
  return (!!storeUnsupported?.xbox && source === "xbox") || (!!storeUnsupported?.epic && source === "epic");
}

export function installChoiceRequired(status, storeUnsupported) {
  if (!status || status.installPathRecorded) return false;
  const selectable = (status.detectedInstalls ?? []).filter(
    (install) => !isStoreBlocked(install.source, storeUnsupported),
  );
  return selectable.length > 1;
}

export function Step1Locate({ gameId, gameName, status, storeUnsupported, steamOnly, onRefetch }) {
  const t2 = useT();
  const { isLoading, isFetching, error: error2 } = useGameSetupStatus(gameId);
  const rescan = useRescanGameSetup(gameId);
  const detectedInstalls = status?.detectedInstalls ?? [];
  const setInstallDir = useSetGameInstallDir(gameId);
  const loading = isFetching;
  const failedCheck = !status && error2;
  const folderError = setInstallDir.error;
  const errorNode = folderError ? (
    <p className="gta-wizard-error" role="alert">
      {setupIpcErrorMessage(folderError, t2, folderError.message)}
    </p>
  ) : null;
  const handleRecheck = () => {
    void rescan().then(onRefetch);
  };
  const handleChooseFolder = () => {
    setInstallDir.mutate(undefined, { onSuccess: () => onRefetch() });
  };
  const handleSelectInstall = (installPath) => {
    setInstallDir.mutate(installPath, { onSuccess: () => onRefetch() });
  };
  if (isLoading && !status) {
    return (
      <>
        <h3 className="gta-wizard__heading">
          <span className="gta-wizard__heading-icon" aria-hidden="true">
            📂
          </span>
          {t2("Looking for your {name} install…", { name: gameName })}
        </h3>
        <div className="gta-wizard-card">
          <div className="gta-wizard-spinner" aria-hidden="true" />
          <div className="gta-wizard-card__body">
            <p className="gta-wizard-card__title">{t2("Checking…")}</p>
            <p className="gta-wizard-card__detail">{t2("This usually takes a couple of seconds.")}</p>
          </div>
        </div>
        {errorNode}
        <button
          type="button"
          className="gta-wizard-recheck"
          onClick={handleChooseFolder}
          disabled={setInstallDir.isPending}
        >
          {setInstallDir.isPending ? t2("Opening…") : t2("Locate folder")}
        </button>
      </>
    );
  }
  if (!status?.installPath) {
    return (
      <>
        <h3 className="gta-wizard__heading">
          <span className="gta-wizard__heading-icon" aria-hidden="true">
            📂
          </span>
          {failedCheck ? t2("Couldn't check your game setup.") : t2("We couldn't find {name}", { name: gameName })}
        </h3>
        {failedCheck ? (
          <p className="gta-wizard-error" role="alert">
            {error2.message}
          </p>
        ) : (
          <p className="gta-wizard__lede">
            {steamOnly
              ? t2(
                  "{name} only works with the Steam version. Install it from Steam first. The Xbox app and Microsoft Store versions can't be modded.",
                  { name: gameName },
                )
              : t2("Install {name} first", { name: gameName })}
          </p>
        )}
        {errorNode}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="gta-wizard-recheck" onClick={handleRecheck} disabled={loading}>
            {loading ? t2("Re-checking…") : t2("Re-check")}
          </button>
          <button
            type="button"
            className="gta-wizard-recheck"
            onClick={handleChooseFolder}
            disabled={setInstallDir.isPending}
          >
            {setInstallDir.isPending ? t2("Opening…") : t2("Locate folder")}
          </button>
        </div>
      </>
    );
  }
  const selectedInstallPath = status.installPath;
  const normalizePath = (value) => value.replace(/[\\/]+$/, "").toLowerCase();
  const isBlocked = (source) => isStoreBlocked(source, storeUnsupported);
  const choosing = installChoiceRequired(status, storeUnsupported);
  const choices = detectedInstalls.map(({ path, label: label2, source }) => ({
    path,
    source: source ?? "steam",
    title: `${label2} — ${gameName}`,
    blocked: isBlocked(source ?? "steam"),
  }));
  if (!choices.some((install) => normalizePath(install.path) === normalizePath(selectedInstallPath))) {
    const title =
      status.installSource === "xbox"
        ? t2("Xbox app — {name}", { name: gameName })
        : status.installSource === "epic"
          ? t2("Epic Games — {name}", { name: gameName })
          : status.installSource === "manual"
            ? t2("Your folder — {name}", { name: gameName })
            : t2("Steam — {name}", { name: gameName });
    choices.push({
      path: selectedInstallPath,
      source: status.installSource ?? "steam",
      title,
      blocked: isBlocked(status.installSource),
    });
  }
  return (
    <>
      <h3 className="gta-wizard__heading">
        <span className="gta-wizard__heading-icon" aria-hidden="true">
          📂
        </span>
        {choosing
          ? t2("Which copy of {name} do you play?", { name: gameName })
          : t2("We found {name}", { name: gameName })}
      </h3>
      {choosing && (
        <p className="gta-wizard__lede">
          {t2("{name} is installed in more than one place. Pick the copy you launch — the mod is installed there.", {
            name: gameName,
          })}
        </p>
      )}
      {choices.map((install) => {
        const selected = !choosing && normalizePath(install.path) === normalizePath(selectedInstallPath);
        return (
          <button
            key={install.path}
            type="button"
            className={`gta-wizard-card gta-wizard-card--choice${selected ? " gta-wizard-card--success" : ""}${install.blocked ? " gta-wizard-card--danger" : ""}`}
            onClick={() => !selected && handleSelectInstall(install.path)}
            disabled={setInstallDir.isPending || install.blocked}
            aria-pressed={selected}
          >
            <span className="gta-wizard-card__icon" aria-hidden="true">
              {install.blocked ? "🚫" : selected ? "✓" : "○"}
            </span>
            <div className="gta-wizard-card__body">
              <p className="gta-wizard-card__title">{install.title}</p>
              <p className="gta-wizard-card__detail">
                <code>{install.path}</code>
              </p>
              {install.blocked && (
                <p className="gta-wizard-card__detail">
                  {install.source === "epic"
                    ? t2(
                        "Not supported: anti-cheat protects this Epic Games copy — use the Steam version to play with mods.",
                      )
                    : t2(
                        "Not supported: anti-cheat protects this Game Pass copy — use the Steam version to play with mods.",
                      )}
                </p>
              )}
            </div>
          </button>
        );
      })}
      {errorNode}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="gta-wizard-recheck" onClick={handleRecheck} disabled={loading}>
          {loading ? t2("Re-checking…") : t2("Re-check")}
        </button>
        <button
          type="button"
          className="gta-wizard-recheck"
          onClick={handleChooseFolder}
          disabled={setInstallDir.isPending}
        >
          {setInstallDir.isPending ? t2("Opening…") : t2("Locate folder")}
        </button>
      </div>
    </>
  );
}
