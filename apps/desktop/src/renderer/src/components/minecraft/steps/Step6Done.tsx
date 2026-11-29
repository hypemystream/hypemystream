import { useState } from "react";
import { useMcServerState, useMcInstallPlugin } from "../../../data/setup";
import { useMcServerStart, McServerConflictDialog } from "../ServerStart";
import { useT } from "@hms/i18n/react";

export function Step6Done({ game: game2, onClose }) {
  const t2 = useT();
  const { data: mcState } = useMcServerState(game2.id);
  const installPlugin = useMcInstallPlugin();
  const config = mcState?.config;
  const [actionError, setActionError] = useState(null);
  const serverStart = useMcServerStart({ onError: setActionError });
  const status = mcState?.status ?? "stopped";
  const started = serverStart.isPending || status === "starting" || status === "running";
  const handleInstallPlugin = async () => {
    if (!game2.modFileUrl) return;
    setActionError(null);
    try {
      await installPlugin.mutateAsync({ gameId: game2.id, url: game2.modFileUrl, version: game2.modVersion });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t2("Plugin install failed"));
    }
  };
  return (
    <div className="mc-setup-ready">
      <h3 className="mc-setup-subtitle">{t2("You're all set!")}</h3>
      {config && (
        <div className="mc-setup-info">
          <div className="mc-setup-info-row">
            <span className="mc-setup-info-label">{t2("Server")}</span>
            <code className="mc-setup-info-value">{config.serverDir}</code>
          </div>
          <div className="mc-setup-info-row">
            <span className="mc-setup-info-label">{t2("Slots")}</span>
            <span className="mc-setup-info-value">{config.maxPlayers}</span>
          </div>
          <div className="mc-setup-info-row">
            <span className="mc-setup-info-label">{t2("RAM")}</span>
            <span className="mc-setup-info-value">{t2("{gb} GB", { gb: config.ramGb })}</span>
          </div>
          <div className="mc-setup-info-row">
            <span className="mc-setup-info-label">{t2("Plugin")}</span>
            {config.pluginInstalled ? (
              <span className="mc-setup-info-value mc-setup-info-value--ok">v{config.pluginVersion ?? "?"}</span>
            ) : (
              <span className="mc-setup-info-value mc-wizard-plugin-badge--warn">{t2("Plugin not installed")}</span>
            )}
          </div>
        </div>
      )}
      {config && !config.pluginInstalled && (
        <div className="mc-setup-plugin" style={{ marginTop: 8 }}>
          <p className="mc-setup-desc">
            {t2("The {name} plugin connects your server to the app.", { name: game2.name })}
            {!game2.modFileUrl &&
              ` ${t2("No plugin has been published yet — you can install it later from the banner.")}`}
          </p>
          <div className="mc-setup-eula-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleInstallPlugin}
              disabled={installPlugin.isPending || !game2.modFileUrl}
            >
              {installPlugin.isPending ? t2("Installing...") : t2("Install the plugin")}
            </button>
          </div>
        </div>
      )}
      {actionError && <p className="mc-setup-error">{actionError}</p>}
      {started ? (
        <div className="mc-setup-started">
          <div
            className={`mc-server-status-box mc-server-status-box--${status === "running" ? "running" : status === "error" ? "error" : "starting"}`}
          >
            <span className="mc-server-status-box__dot" />
            <span>
              {status === "running"
                ? t2("Your server is running!")
                : status === "error"
                  ? t2("Your server hit an error while starting")
                  : t2("Your server is starting…")}
            </span>
          </div>
          <p className="mc-setup-hint">
            {status === "error"
              ? t2("Open Server Control on the game page to see the console.")
              : t2(
                  "You can start, stop, restart and change settings any time from the game page — look for the server controls on the banner.",
                )}
          </p>
          <div className="mc-setup-controls" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn--primary" onClick={onClose} style={{ marginLeft: "auto" }}>
              {t2("Done")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mc-setup-controls" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn--green"
              onClick={() => serverStart.requestStart({ id: game2.id, name: game2.name })}
              disabled={serverStart.isPending}
            >
              {serverStart.isPending ? t2("Starting server…") : t2("Start Server")}
            </button>
            <button type="button" className="btn btn--secondary" onClick={onClose} style={{ marginLeft: "auto" }}>
              {t2("Done")}
            </button>
          </div>
          <p className="mc-setup-hint">
            {t2("You can also start, stop and restart your server from the game page banner.")}
          </p>
        </>
      )}
      <McServerConflictDialog
        conflict={serverStart.conflict}
        pending={serverStart.isPending}
        onConfirm={serverStart.confirmSwitch}
        onCancel={serverStart.cancelConflict}
      />
    </div>
  );
}
