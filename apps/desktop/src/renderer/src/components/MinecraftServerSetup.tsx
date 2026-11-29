import { useState, useRef, useEffect } from "react";
import { isMcPluginUpdateAvailable } from "../../../shared/update-check";
import {
  useMcServerState,
  useMcDetectJava,
  useMcPickServerDir,
  useMcSetupNewServer,
  useMcBrowseServer,
  useMcAcceptEula,
  useMcInstallPlugin,
  useMcReinstallPlugin,
  useMcStopServer,
  useMcRestartServer,
  useMcRemoveServer,
  useMcSendConsole,
  useMcUpdateConfig,
  useMcInstallJava,
} from "../data/setup";
import { copyText } from "./launcher/system/runtime";
import { useMcServerStart, McServerConflictDialog } from "./minecraft/ServerStart";
import { useT } from "@hms/i18n/react";
import { IpcError } from "@hms/query-client";

export function MinecraftServerSetup({ game: game2, onClose }) {
  const t2 = useT();
  const [step, setStep] = useState("choose");
  const [error2, setError] = useState(null);
  const [consoleInput, setConsoleInput] = useState("");
  const [installJavaChecked, setInstallJavaChecked] = useState(false);
  const [ipCopied, setIpCopied] = useState(false);
  const [showOpPrompt, setShowOpPrompt] = useState(false);
  const [opUsername, setOpUsername] = useState("");
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [notice, setNotice] = useState(null);
  const logsEndRef = useRef(null);
  const { data: mcState } = useMcServerState(game2.id);
  const { data: javaInfo } = useMcDetectJava();
  const pickDir = useMcPickServerDir();
  const setupServer = useMcSetupNewServer();
  const browseServer = useMcBrowseServer();
  const acceptEula = useMcAcceptEula();
  const installPlugin = useMcInstallPlugin();
  const reinstallPlugin = useMcReinstallPlugin();
  const stopServer = useMcStopServer();
  const restartServer = useMcRestartServer();
  const removeServer = useMcRemoveServer();
  const sendConsole = useMcSendConsole();
  const updateConfig = useMcUpdateConfig();
  const serverStart = useMcServerStart({ onError: setError });
  const installJava = useMcInstallJava();
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mcState?.logs.length]);
  useEffect(() => {
    if (!mcState) return;
    if (!mcState.config) {
      setStep("choose");
    } else if (!mcState.config.eulaAccepted) {
      setStep("eula");
    } else if (!mcState.config.pluginInstalled) {
      setStep("install-plugin");
    } else {
      setStep("ready");
    }
  }, [mcState?.config?.serverDir]);
  const handleSetupNew = async () => {
    setError(null);
    try {
      const targetDir = await pickDir.mutateAsync();
      if (targetDir === null) return;
      setStep("downloading");
      await setupServer.mutateAsync({ gameId: game2.id, targetDir, ramGb: 4, maxPlayers: 10, acceptEula: false });
      setStep("eula");
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Setup failed"));
      setStep("choose");
    }
  };
  const handleBrowseExisting = async () => {
    setError(null);
    try {
      const config = await browseServer.mutateAsync(game2.id);
      if (!config.eulaAccepted) {
        setStep("eula");
      } else if (!config.pluginInstalled) {
        setStep("install-plugin");
      } else {
        setStep("ready");
      }
    } catch (err) {
      if (err instanceof IpcError && err.code === "CANCELLED") return;
      setError(err instanceof Error ? err.message : t2("Browse failed"));
    }
  };
  const handleAcceptEula = async () => {
    setError(null);
    if (installJavaChecked && !javaInfo?.installed) {
      try {
        const javaResult = await installJava.mutateAsync();
        await updateConfig.mutateAsync({ gameId: game2.id, javaPath: javaResult.javaPath });
      } catch (err) {
        setError(
          t2("Java installation failed: {message}", {
            message: err instanceof Error ? err.message : t2("unknown error"),
          }),
        );
        return;
      }
    }
    try {
      const config = await acceptEula.mutateAsync(game2.id);
      if (!config.pluginInstalled) {
        setStep("install-plugin");
      } else {
        setStep("ready");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("EULA acceptance failed"));
    }
  };
  const handleInstallPlugin = async () => {
    if (!game2.modFileUrl) {
      setError(t2("No plugin JAR uploaded for this game yet. Please upload one in the admin panel."));
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await installPlugin.mutateAsync({ gameId: game2.id, url: game2.modFileUrl, version: game2.modVersion });
      setStep("ready");
      if (mcState?.status === "running" || mcState?.status === "starting") {
        setNotice(t2("Plugin installed — restarting your server so it loads…"));
        await restartServer.mutateAsync(game2.id);
      } else {
        setNotice(t2("Plugin installed. Start your server to load it."));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Plugin install failed"));
    }
  };
  const handleReinstallPlugin = async () => {
    if (!game2.modFileUrl) {
      setError(t2("No plugin package uploaded for this game yet. Please upload one in the admin panel."));
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await reinstallPlugin.mutateAsync({ gameId: game2.id, url: game2.modFileUrl, version: game2.modVersion });
      if (mcState?.status === "running" || mcState?.status === "starting") {
        setNotice(t2("Plugin reinstalled — restarting your server so it loads…"));
        await restartServer.mutateAsync(game2.id);
      } else {
        setNotice(t2("Plugin reinstalled. Start your server to load it."));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Plugin reinstall failed"));
    }
  };
  const handleStart = async () => {
    setError(null);
    setNotice(null);
    await serverStart.requestStart({ id: game2.id, name: game2.name });
  };
  const handleStop = async () => {
    setError(null);
    setNotice(null);
    try {
      await stopServer.mutateAsync(game2.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Stop failed"));
    }
  };
  const handleRestart = async () => {
    setError(null);
    setNotice(null);
    try {
      await restartServer.mutateAsync(game2.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Restart failed"));
    }
  };
  const handleRemoveServer = async (deleteFiles) => {
    setError(null);
    try {
      await removeServer.mutateAsync({ gameId: game2.id, deleteFiles });
      setShowRemoveConfirm(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Failed to remove server"));
    }
  };
  const handleSendConsole = async () => {
    if (!consoleInput.trim()) return;
    sendConsole.mutate({ gameId: game2.id, command: consoleInput.trim() });
    setConsoleInput("");
  };
  const ramGb = mcState?.config?.ramGb ?? 4;
  const maxPlayers = mcState?.config?.maxPlayers ?? 10;
  const handleRamChange = async (value) => {
    await updateConfig.mutateAsync({ gameId: game2.id, ramGb: value });
  };
  const handleMaxPlayersChange = async (value) => {
    await updateConfig.mutateAsync({ gameId: game2.id, maxPlayers: value });
  };
  const serverIp = "localhost:25565";
  const handleCopyIp = async () => {
    if (!(await copyText(serverIp))) return;
    setIpCopied(true);
    setTimeout(() => setIpCopied(false), 2000);
  };
  const status = mcState?.status ?? "stopped";
  const isRunning = status === "running";
  const isStarting = status === "starting";
  const isStopping = status === "stopping";
  const isInstallingJava = installJava.isPending;
  const isLoadingPlugin = installPlugin.isPending;
  const isReinstalling = reinstallPlugin.isPending;
  return (
    <div className="mc-setup-overlay" onClick={onClose}>
      <div className="mc-setup-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mc-setup-header">
          <span className="mc-setup-title">{t2("Minecraft Server — {name}", { name: game2.name })}</span>
          <button type="button" className="mc-setup-close" onClick={onClose}>
            x
          </button>
        </div>
        <div className="mc-setup-body">
          {error2 && <div className="mc-setup-error">{error2}</div>}
          {notice && <div className="mc-setup-notice">{notice}</div>}
          <McServerConflictDialog
            conflict={serverStart.conflict}
            pending={serverStart.isPending}
            onConfirm={serverStart.confirmSwitch}
            onCancel={serverStart.cancelConflict}
          />
          {step === "choose" && (
            <div className="mc-setup-choose">
              <p className="mc-setup-desc">
                {t2(
                  "Set up a Minecraft server to connect with {name}. You can create a new Paper server or use an existing one.",
                  { name: game2.name },
                )}
              </p>
              <div className="mc-setup-options">
                <button type="button" className="mc-setup-option" onClick={handleSetupNew}>
                  <span className="mc-setup-option-icon">+</span>
                  <span className="mc-setup-option-title">{t2("Setup New Server")}</span>
                  <span className="mc-setup-option-desc">{t2("Downloads Paper 1.21 and sets up a new server")}</span>
                </button>
                <button type="button" className="mc-setup-option" onClick={handleBrowseExisting}>
                  <span className="mc-setup-option-icon">...</span>
                  <span className="mc-setup-option-title">{t2("Browse for Server")}</span>
                  <span className="mc-setup-option-desc">{t2("Select an existing server JAR file")}</span>
                </button>
              </div>
            </div>
          )}
          {step === "downloading" && (
            <div className="mc-setup-downloading">
              <div className="mc-setup-spinner" />
              <p>{t2("Downloading Paper 1.21 server...")}</p>
              <p className="mc-setup-hint">{t2("This may take a moment.")}</p>
            </div>
          )}
          {step === "eula" && (
            <div className="mc-setup-eula">
              <h3 className="mc-setup-subtitle">{t2("Minecraft EULA")}</h3>
              <p className="mc-setup-desc">
                {t2("To run a Minecraft server, you must agree to the")}{" "}
                <a
                  href="https://aka.ms/MinecraftEULA"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "var(--accent)", textDecoration: "underline" }}
                >
                  {t2("Minecraft End User License Agreement")}
                </a>
                .
              </p>
              <p className="mc-setup-desc" style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
                {t2('By clicking "I Accept", you agree to the Minecraft EULA.')}
              </p>
              <div className="mc-ram-config">
                <label className="mc-ram-label">{t2("Server RAM")}</label>
                <div className="mc-ram-row">
                  <input
                    type="range"
                    min={2}
                    max={16}
                    step={1}
                    value={ramGb}
                    onChange={(e) => handleRamChange(Number.parseInt(e.target.value, 10))}
                    className="mc-ram-slider"
                  />
                  <span className="mc-ram-value">{t2("{gb} GB", { gb: ramGb })}</span>
                </div>
                <p className="mc-setup-hint">{t2("Amount of RAM allocated to the server. Default is 4 GB.")}</p>
              </div>
              <div className="mc-java-config">
                <span className="mc-ram-label">Java</span>
                {javaInfo === undefined ? (
                  <p className="mc-setup-hint">{t2("Checking for Java...")}</p>
                ) : javaInfo.installed ? (
                  <div className="mc-java-detected">
                    <span style={{ color: "var(--accent)" }}>{t2("Java detected")}</span>
                    <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>(v{javaInfo.version})</span>
                    <code>{javaInfo.path}</code>
                  </div>
                ) : (
                  <label className="mc-java-checkbox-label">
                    <input
                      type="checkbox"
                      checked={installJavaChecked}
                      onChange={(e) => setInstallJavaChecked(e.target.checked)}
                      disabled={isInstallingJava}
                    />
                    <span>{t2("Install Java (Liberica JDK 21)")}</span>
                    <p className="mc-setup-hint">
                      {t2(
                        "Java 21+ is required to run the server. This will download and install Liberica JDK 21 LTS.",
                      )}
                    </p>
                  </label>
                )}
              </div>
              <div className="mc-setup-eula-actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setStep("choose")}
                  disabled={isInstallingJava}
                >
                  {t2("Back")}
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleAcceptEula}
                  disabled={isInstallingJava}
                >
                  {isInstallingJava ? t2("Installing Java...") : t2("I Accept")}
                </button>
              </div>
            </div>
          )}
          {step === "install-plugin" && (
            <div className="mc-setup-plugin">
              <h3 className="mc-setup-subtitle">{t2("Install Plugin")}</h3>
              <p className="mc-setup-desc">
                {t2("The {name} plugin connects your Minecraft server to the desktop app.", { name: game2.name })}
                {!game2.modFileUrl && ` ${t2("No plugin has been uploaded for this game yet.")}`}
              </p>
              {mcState?.config?.serverDir && (
                <p className="mc-setup-path">
                  {t2("Server:")} <code>{mcState.config.serverDir}</code>
                </p>
              )}
              <div className="mc-setup-eula-actions">
                <button type="button" className="btn btn--secondary" onClick={() => setStep("ready")}>
                  {t2("Skip for Now")}
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleInstallPlugin}
                  disabled={isLoadingPlugin || !game2.modFileUrl}
                >
                  {isLoadingPlugin ? t2("Installing...") : t2("Install Plugin")}
                </button>
              </div>
            </div>
          )}
          {step === "ready" && (
            <div className="mc-setup-ready">
              {mcState?.config && (
                <div className="mc-setup-info">
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">{t2("Server")}</span>
                    <code className="mc-setup-info-value">{mcState.config.serverDir}</code>
                  </div>
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">{t2("JAR")}</span>
                    <code className="mc-setup-info-value">{mcState.config.serverJar}</code>
                  </div>
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">{t2("Plugin")}</span>
                    <span
                      className={`mc-setup-info-value ${mcState.config.pluginInstalled ? "mc-setup-info-value--ok" : "mc-setup-info-value--warn"}`}
                    >
                      {mcState.config.pluginInstalled ? `v${mcState.config.pluginVersion ?? "?"}` : t2("Not installed")}
                    </span>
                    {!mcState.config.pluginInstalled && game2.modFileUrl && (
                      <button
                        type="button"
                        className="mc-setup-inline-btn"
                        onClick={handleInstallPlugin}
                        disabled={isLoadingPlugin || isReinstalling}
                      >
                        {isLoadingPlugin ? "..." : t2("Install")}
                      </button>
                    )}
                    {mcState.config.pluginInstalled &&
                      game2.modFileUrl &&
                      isMcPluginUpdateAvailable(mcState.config.pluginVersion, game2.modVersion) && (
                        <button
                          type="button"
                          className="mc-setup-inline-btn"
                          onClick={handleInstallPlugin}
                          disabled={isLoadingPlugin || isReinstalling}
                        >
                          {isLoadingPlugin ? "..." : t2("Update to v{version}", { version: game2.modVersion })}
                        </button>
                      )}
                    {mcState.config.pluginInstalled && game2.modFileUrl && (
                      <button
                        type="button"
                        className="mc-setup-inline-btn"
                        onClick={handleReinstallPlugin}
                        disabled={isReinstalling || isLoadingPlugin}
                        title={t2("Delete the installed plugin files and re-extract a fresh copy")}
                      >
                        {isReinstalling ? "..." : t2("Reinstall")}
                      </button>
                    )}
                  </div>
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">Java</span>
                    <code className="mc-setup-info-value">{mcState.config.javaPath ?? t2("System default")}</code>
                  </div>
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">{t2("Status")}</span>
                    <span className={`mc-setup-status-badge mc-setup-status-badge--${status}`}>{t2(status)}</span>
                  </div>
                  {isRunning && (
                    <div className="mc-setup-info-row">
                      <span className="mc-setup-info-label">{t2("Server IP")}</span>
                      <code className="mc-setup-info-value">{serverIp}</code>
                      <button
                        type="button"
                        className="mc-copy-ip-btn"
                        onClick={handleCopyIp}
                        title={t2("Copy server IP")}
                      >
                        {ipCopied ? (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        )}
                      </button>
                    </div>
                  )}
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">{t2("RAM")}</span>
                    <input
                      type="range"
                      min={2}
                      max={16}
                      step={1}
                      value={ramGb}
                      onChange={(e) => handleRamChange(Number.parseInt(e.target.value, 10))}
                      disabled={isRunning || isStarting}
                      className="mc-ram-slider"
                    />
                    <span className="mc-setup-info-value" style={{ minWidth: 36, textAlign: "right" }}>
                      {t2("{gb} GB", { gb: ramGb })}
                    </span>
                  </div>
                  <div className="mc-setup-info-row">
                    <span className="mc-setup-info-label">{t2("Slots")}</span>
                    <input
                      type="range"
                      min={2}
                      max={50}
                      step={1}
                      value={maxPlayers}
                      onChange={(e) => handleMaxPlayersChange(Number.parseInt(e.target.value, 10))}
                      disabled={isRunning || isStarting}
                      className="mc-ram-slider"
                    />
                    <span className="mc-setup-info-value" style={{ minWidth: 36, textAlign: "right" }}>
                      {maxPlayers}
                    </span>
                  </div>
                </div>
              )}
              {isRunning && !showOpPrompt && (
                <button
                  type="button"
                  className="mc-btn-sm mc-btn-sm--op"
                  style={{ marginBottom: 12 }}
                  onClick={() => setShowOpPrompt(true)}
                >
                  {t2("Make Player OP")}
                </button>
              )}
              {isRunning && showOpPrompt && (
                <div className="mc-op-prompt">
                  <p className="mc-op-warning">
                    {t2("Making a player OP gives them full control of the server (commands, world editing, etc).")}
                  </p>
                  <div className="mc-op-input-row">
                    <input
                      type="text"
                      className="mc-console-input"
                      placeholder={t2("Minecraft username")}
                      value={opUsername}
                      onChange={(e) => setOpUsername(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && opUsername.trim()) {
                          sendConsole.mutate({ gameId: game2.id, command: `op ${opUsername.trim()}` });
                          setOpUsername("");
                          setShowOpPrompt(false);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn--green"
                      disabled={!opUsername.trim()}
                      onClick={() => {
                        sendConsole.mutate({ gameId: game2.id, command: `op ${opUsername.trim()}` });
                        setOpUsername("");
                        setShowOpPrompt(false);
                      }}
                    >
                      {t2("Confirm")}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => {
                        setOpUsername("");
                        setShowOpPrompt(false);
                      }}
                    >
                      {t2("Cancel")}
                    </button>
                  </div>
                </div>
              )}
              <div className="mc-setup-controls">
                <button
                  type="button"
                  className="btn btn--green"
                  onClick={handleStart}
                  disabled={isRunning || isStarting}
                >
                  {isStarting ? t2("Starting...") : t2("Start")}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handleStop}
                  disabled={!isRunning && !isStarting}
                >
                  {isStopping ? t2("Stopping...") : t2("Stop")}
                </button>
                <button type="button" className="btn btn--secondary" onClick={handleRestart} disabled={!isRunning}>
                  {t2("Restart")}
                </button>
                <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      setStep("choose");
                    }}
                  >
                    {t2("Change Server")}
                  </button>
                  <button
                    type="button"
                    className="mc-btn-sm mc-btn-sm--danger"
                    onClick={() => setShowRemoveConfirm(true)}
                    disabled={isRunning || isStarting}
                    title={t2("Remove this server")}
                  >
                    {t2("Remove")}
                  </button>
                </div>
              </div>
              {showRemoveConfirm && (
                <div className="mc-remove-confirm">
                  <p className="mc-remove-warning">
                    {t2(
                      "Delete this server permanently? This removes the entire server folder and ALL its files — your worlds, configs and installed plugins. This cannot be undone.",
                    )}
                  </p>
                  <p className="mc-setup-path">
                    <code>{mcState?.config?.serverDir}</code>
                  </p>
                  <div className="mc-setup-eula-actions">
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => setShowRemoveConfirm(false)}
                      disabled={removeServer.isPending}
                    >
                      {t2("Cancel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => handleRemoveServer(false)}
                      disabled={removeServer.isPending}
                      title={t2("Remove from the app but leave the files on your computer")}
                    >
                      {t2("Remove from app only")}
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger"
                      onClick={() => handleRemoveServer(true)}
                      disabled={removeServer.isPending}
                    >
                      {removeServer.isPending ? t2("Deleting…") : t2("Delete server & files")}
                    </button>
                  </div>
                </div>
              )}
              <div className="mc-console">
                <div className="mc-console-output">
                  {(mcState?.logs ?? []).map((line, i) => (
                    <div key={i} className="mc-console-line">
                      {line}
                    </div>
                  ))}
                  <div ref={logsEndRef} />
                </div>
                <div className="mc-console-input-row">
                  <input
                    type="text"
                    className="mc-console-input"
                    placeholder={t2("Enter server command...")}
                    value={consoleInput}
                    onChange={(e) => setConsoleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSendConsole();
                    }}
                    disabled={!isRunning}
                  />
                  <button
                    type="button"
                    className="btn btn--primary mc-console-send"
                    onClick={handleSendConsole}
                    disabled={!isRunning || !consoleInput.trim()}
                  >
                    {t2("Send")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
