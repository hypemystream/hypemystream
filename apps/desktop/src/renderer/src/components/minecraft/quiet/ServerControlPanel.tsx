import { useId, useState, useRef, useEffect } from "react";
import {
  useMcServerState,
  useMcSetupPlan,
  useMcUpdateConfig,
  useMcSendConsole,
  useMcRemoveServer,
  useMcOpenServerFolder,
  useMcBackupWorld,
  useMcResetWorld,
  useMcReinstallMap,
  useMcDismissMapUpdate,
  useMcStopServer,
  useMcRestartServer,
} from "../../../data/setup";
import { QuietSheet, SheetHeader, SheetBody, Spinner, SheetFooter } from "../../launcher/popups/QuietSheet";
import { PopIcon } from "../../launcher/popups/icons";
import { mapUpdateVersion, backupsFolder, isLegacyServer, isMapGame } from "./mc-model";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

function ServerControlView({
  gameName,
  state: state2,
  latestVersion,
  systemRamGb,
  initialTab = "settings",
  initialRemoveConfirm = false,
  initialWorldConfirm,
  mapGame,
  onBackup,
  onResetWorld,
  onReinstallMap,
  onKeepWorld,
  worldPending = null,
  worldNotice = null,
  onClose,
  onStart,
  onStop,
  onRestart,
  onOpenFolder,
  onAutoStart,
  onAdmin,
  onRam,
  onSend,
  onRemove,
  onMigrate,
  removing = false,
  error: error2,
}) {
  const t2 = useT();
  const titleId = useId();
  const tabsId = useId();
  const [tab, setTab] = useState(initialTab);
  const [removeConfirm, setRemoveConfirm] = useState(initialRemoveConfirm);
  const [worldConfirm, setWorldConfirm] = useState(initialWorldConfirm ?? null);
  const config = state2.config;
  const { status } = state2;
  const running2 = status === "running";
  const busy = status === "starting" || status === "stopping";
  const players = state2.players ?? [];
  const hasMap = mapGame ?? !!config?.pack?.hasMap;
  const newMap = hasMap ? mapUpdateVersion(config) : null;
  const worldLocked = running2 || busy || worldPending !== null;
  const confirmWorld = () => {
    if (worldConfirm === "reset") onResetWorld?.();
    else onReinstallMap?.();
    setWorldConfirm(null);
  };
  const title =
    status === "running"
      ? t2("Server running")
      : status === "starting"
        ? t2("Starting server…")
        : status === "stopping"
          ? t2("Stopping server…")
          : status === "error"
            ? t2("Server stopped with an error")
            : t2("Server is off");
  const dot = running2 ? "ok" : busy ? "busy" : status === "error" ? "bad" : "off";
  return (
    <QuietSheet size="m" labelledBy={titleId} onEscape={removing ? undefined : onClose} className="mcq-sheet mcq-ctl">
      <SheetHeader
        lead={<span className={`mcq-dot is-${dot}`} aria-hidden="true" />}
        title={title}
        titleId={titleId}
        lede={t2("{game} · on this PC", { game: gameName })}
        tools={
          running2 ? (
            <span className="mcq-sm mcq-num">{tCount(players.length, "{count} player", "{count} players")}</span>
          ) : undefined
        }
        onClose={removing ? undefined : onClose}
      />
      <SheetBody>
        <div className="mcq-ctl-acts">
          {running2 || busy ? (
            <button type="button" className="qp-btn qp-sec qp-sm" onClick={onStop} disabled={status === "stopping"}>
              <span className="mcq-stop" aria-hidden="true" />
              {t2("Stop")}
            </button>
          ) : (
            <button type="button" className="qp-btn qp-pri qp-sm" onClick={onStart}>
              <PopIcon name="play" />
              {t2("Start server")}
            </button>
          )}
          <button type="button" className="qp-btn qp-sec qp-sm" onClick={onRestart} disabled={!running2}>
            <PopIcon name="refresh" />
            {t2("Restart")}
          </button>
          <span className="qp-sp" />
          <button
            type="button"
            className="qp-btn qp-ghost qp-sm"
            onClick={onOpenFolder}
            disabled={!onOpenFolder}
            title={onOpenFolder ? config?.serverDir : t2("Coming soon")}
          >
            <PopIcon name="folder" />
            {t2("Open folder")}
          </button>
        </div>
        {newMap !== null && config && (
          <div className="mcq-mapup">
            <span>
              <b>{t2("A new version of this map is available")}</b>
              <span className="mcq-sm">
                {t2("Updating replaces your world with the new map. We back up your current world first.")}
              </span>
            </span>
            <span className="mcq-mapup-acts">
              <button type="button" className="qp-btn qp-ghost qp-sm" onClick={onKeepWorld} disabled={!onKeepWorld}>
                {t2("Keep my world")}
              </button>
              <button
                type="button"
                className="qp-btn qp-pri qp-sm"
                onClick={() => setWorldConfirm("update")}
                disabled={worldLocked || !onReinstallMap}
                title={running2 || busy ? t2("Stop the server first") : undefined}
              >
                {worldPending === "reinstall" && <Spinner />}
                {t2("Update map")}
              </button>
            </span>
          </div>
        )}
        <div className="mcq-tabs" role="tablist" aria-label={t2("Server Control")}>
          {[
            ["settings", t2("Settings")],
            ["world", t2("World")],
            ["console", t2("Console")],
          ].map(([key, label2]) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${tabsId}-${key}`}
              aria-selected={tab === key}
              aria-controls={`${tabsId}-${key}-panel`}
              className={tab === key ? "is-on" : undefined}
              onClick={() => setTab(key)}
            >
              {label2}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`${tabsId}-${tab}-panel`} aria-labelledby={`${tabsId}-${tab}`} className="mcq-panel">
          {tab === "settings" && config && (
            <SettingsTab
              state={state2}
              latestVersion={latestVersion}
              systemRamGb={systemRamGb}
              onAutoStart={onAutoStart}
              onAdmin={onAdmin}
              onRam={onRam}
              onMigrate={onMigrate}
            />
          )}
          {tab === "world" && (
            <WorldTab
              gameName={gameName}
              mapGame={hasMap}
              serverActive={running2 || busy}
              locked={worldLocked}
              pending={worldPending}
              onBackup={onBackup}
              onAsk={(action) => setWorldConfirm(action)}
              canReset={!!onResetWorld}
              canReinstall={!!onReinstallMap}
            />
          )}
          {tab === "console" && <ConsoleTab logs={state2.logs} running={running2} onSend={onSend} />}
        </div>
        {worldNotice && (
          <output className="mcq-world-note">
            <PopIcon name="check" />
            <span>
              {worldNotice.text}
              {worldNotice.path && <span className="mcq-path">{worldNotice.path}</span>}
            </span>
          </output>
        )}
        {worldConfirm && config && (
          <div className="mcq-remove" role="alertdialog" aria-label={worldConfirmTitle(t2, worldConfirm)}>
            <p className="mcq-remove-warn">
              <b>{worldConfirmTitle(t2, worldConfirm)}</b>{" "}
              {worldConfirm === "reset"
                ? t2(
                    "Your current world is deleted, and Minecraft makes a brand-new one the next time the server starts. We save a backup of it first, in this folder:",
                  )
                : t2(
                    "Your current world is replaced with a fresh copy of the {game} map. We save a backup of it first, in this folder:",
                    { game: gameName },
                  )}
            </p>
            <p className="mcq-path">{backupsFolder(config.serverDir)}</p>
            <div className="mcq-remove-acts">
              <button type="button" className="qp-btn qp-sec qp-sm" onClick={() => setWorldConfirm(null)}>
                {t2("Cancel")}
              </button>
              <span className="qp-sp" />
              <button
                type="button"
                className="qp-btn qp-dng qp-sm"
                onClick={confirmWorld}
                disabled={worldLocked}
                title={running2 || busy ? t2("Stop the server first") : undefined}
              >
                {worldConfirm === "reset"
                  ? t2("Reset world")
                  : worldConfirm === "update"
                    ? t2("Update map")
                    : t2("Reinstall map")}
              </button>
            </div>
          </div>
        )}
        {removeConfirm && config && (
          <div className="mcq-remove" role="alertdialog" aria-label={t2("Remove this server")}>
            <p className="mcq-remove-warn">
              {t2(
                "“Delete server & files” deletes what HypeMyStream installed in this folder: the server and its plugins. Your worlds, settings and anything you added stay. “Remove from app only” keeps every file.",
              )}
            </p>
            <p className="mcq-path">{config.serverDir}</p>
            <div className="mcq-remove-acts">
              <button
                type="button"
                className="qp-btn qp-sec qp-sm"
                onClick={() => setRemoveConfirm(false)}
                disabled={removing}
              >
                {t2("Cancel")}
              </button>
              <span className="qp-sp" />
              <button
                type="button"
                className="qp-btn qp-sec qp-sm"
                onClick={() => onRemove(false)}
                disabled={removing}
                title={t2("Remove from the app but leave the files on your computer")}
              >
                {t2("Remove from app only")}
              </button>
              <button type="button" className="qp-btn qp-dng qp-sm" onClick={() => onRemove(true)} disabled={removing}>
                {removing && <Spinner />}
                {removing ? t2("Deleting…") : t2("Delete server & files")}
              </button>
            </div>
          </div>
        )}
        {error2 && (
          <p className="qp-error" role="alert">
            <PopIcon name="warn" />
            <span>{error2}</span>
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        <button
          type="button"
          className="qp-linkbtn mcq-danger-link"
          onClick={() => setRemoveConfirm(true)}
          disabled={running2 || busy || removeConfirm}
          title={running2 || busy ? t2("Stop the server first") : t2("Remove this server")}
        >
          <PopIcon name="trash" />
          {t2("Remove server")}
        </button>
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" onClick={onClose} disabled={removing}>
          {t2("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
function SettingsTab({ state: state2, latestVersion, systemRamGb, onAutoStart, onAdmin, onRam, onMigrate }) {
  const t2 = useT();
  const id = useId();
  const config = state2.config;
  const [editingAdmin, setEditingAdmin] = useState(false);
  const admin = config?.admin ?? { mode: "first-join" };
  const [draftMode, setDraftMode] = useState(admin.mode);
  const [draftName, setDraftName] = useState(admin.username ?? "");
  if (!config) return null;
  const legacy = isLegacyServer(state2);
  const version = config.serverVersion ?? (legacy ? "1.21" : null);
  const upToDate = !legacy && (!latestVersion || version === latestVersion);
  const maxRam = Math.max(2, Math.min(16, (systemRamGb ?? 8) - 2));
  const adminLabel =
    admin.mode === "off"
      ? t2("Off")
      : admin.mode === "username"
        ? t2("Only {name}", { name: admin.username ?? "" })
        : t2("First player to join");
  const saveAdmin = () => {
    onAdmin(draftMode === "username" ? { mode: "username", username: draftName.trim() } : { mode: draftMode });
    setEditingAdmin(false);
  };
  return (
    <div className="mcq-sets">
      <div className="mcq-set">
        <span>
          <b id={`${id}-auto`}>{t2("Start when I go live")}</b>
          <span className="mcq-sm">{t2("Starts this server when you press Go LIVE")}</span>
        </span>
        <button
          type="button"
          className="mcq-tog"
          role="switch"
          aria-checked={!!config.autoStartOnLive}
          aria-labelledby={`${id}-auto`}
          onClick={() => onAutoStart(!config.autoStartOnLive)}
        />
      </div>
      <div className="mcq-set">
        <span>
          <b>{t2("Admin")}</b>
          <span className="mcq-sm">{adminLabel}</span>
        </span>
        {!editingAdmin && (
          <button type="button" className="qp-linkbtn" onClick={() => setEditingAdmin(true)}>
            {t2("Change")}
          </button>
        )}
        {editingAdmin && (
          <fieldset className="mcq-radios mcq-set-wide">
            <legend className="qp-vh">{t2("Who gets admin")}</legend>
            <label className="mcq-radio">
              <input
                type="radio"
                name={`${id}-admin`}
                checked={draftMode === "first-join"}
                onChange={() => setDraftMode("first-join")}
              />
              {t2("The first player to join (that's you)")}
            </label>
            <label className="mcq-radio">
              <input
                type="radio"
                name={`${id}-admin`}
                checked={draftMode === "username"}
                onChange={() => setDraftMode("username")}
              />
              {t2("Only this Minecraft username")}
              <input
                type="text"
                className="mcq-input"
                aria-label={t2("Minecraft username")}
                placeholder={t2("e.g. Steve")}
                value={draftName}
                maxLength={16}
                spellCheck={false}
                onFocus={() => setDraftMode("username")}
                onChange={(e) => setDraftName(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))}
              />
            </label>
            <label className="mcq-radio">
              <input
                type="radio"
                name={`${id}-admin`}
                checked={draftMode === "off"}
                onChange={() => setDraftMode("off")}
              />
              {t2("Nobody")}
            </label>
            <div className="mcq-set-acts">
              <button type="button" className="qp-btn qp-sec qp-sm" onClick={() => setEditingAdmin(false)}>
                {t2("Cancel")}
              </button>
              <button
                type="button"
                className="qp-btn qp-pri qp-sm"
                onClick={saveAdmin}
                disabled={draftMode === "username" && draftName.trim() === ""}
              >
                {t2("Save")}
              </button>
            </div>
          </fieldset>
        )}
      </div>
      <div className="mcq-set">
        <span>
          <b>{t2("Memory")}</b>
          <span className="mcq-sm">{t2("Takes effect the next time the server starts")}</span>
        </span>
        <span className="mcq-step">
          <button
            type="button"
            aria-label={t2("Less memory")}
            onClick={() => onRam(config.ramGb - 1)}
            disabled={config.ramGb <= 1}
          >
            −
          </button>
          <span className="mcq-chip mcq-num">{t2("{count} GB", { count: config.ramGb })}</span>
          <button
            type="button"
            aria-label={t2("More memory")}
            onClick={() => onRam(config.ramGb + 1)}
            disabled={config.ramGb >= maxRam}
          >
            +
          </button>
        </span>
      </div>
      <div className="mcq-set">
        <span>
          <b>{t2("Version")}</b>
          <span className="mcq-sm">
            {upToDate ? t2("Latest stable") : t2("Minecraft {version} is ready", { version: latestVersion ?? "" })}
          </span>
        </span>
        {upToDate ? (
          <span className="mcq-chip is-ok">
            {version}
            <PopIcon name="check" />
          </span>
        ) : (
          <button type="button" className="qp-btn qp-pri qp-sm" onClick={onMigrate}>
            {t2("Update to {version}", { version: latestVersion ?? "" })}
          </button>
        )}
      </div>
    </div>
  );
}
function worldConfirmTitle(t2, action) {
  if (action === "reset") return t2("Reset the world?");
  if (action === "update") return t2("Update to the new map?");
  return t2("Reinstall the map?");
}
function WorldTab({
  gameName,
  mapGame,
  serverActive,
  locked,
  pending: pending2,
  onBackup,
  onAsk,
  canReset,
  canReinstall,
}) {
  const t2 = useT();
  const soon = t2("Coming soon");
  const why = serverActive ? t2("Stop the server first") : undefined;
  return (
    <div className="mcq-sets">
      <div className="mcq-set">
        <span>
          <b>{t2("Back up now")}</b>
          <span className="mcq-sm">{t2("Saves a copy of your world in the server folder")}</span>
        </span>
        <span title={why}>
          <button type="button" className="qp-btn qp-sec qp-sm" onClick={onBackup} disabled={locked || !onBackup}>
            {pending2 === "backup" && <Spinner />}
            {pending2 === "backup" ? t2("Backing up…") : t2("Back up")}
          </button>
        </span>
      </div>
      {mapGame ? (
        <div className="mcq-set">
          <span>
            <b>{t2("Reinstall map")}</b>
            <span className="mcq-sm">
              {t2("Puts back a fresh copy of the {game} map. Your current world is backed up first.", {
                game: gameName,
              })}
            </span>
          </span>
          <span title={why}>
            <button
              type="button"
              className="qp-btn qp-sec qp-sm"
              onClick={() => onAsk("reinstall")}
              disabled={locked || !canReinstall}
            >
              {pending2 === "reinstall" && <Spinner />}
              {t2("Reinstall")}
            </button>
          </span>
        </div>
      ) : (
        <div className="mcq-set">
          <span>
            <b>{t2("Reset world")}</b>
            <span className="mcq-sm">{t2("Starts a fresh world. Your current one is backed up first.")}</span>
          </span>
          <span title={why}>
            <button
              type="button"
              className="qp-btn qp-sec qp-sm"
              onClick={() => onAsk("reset")}
              disabled={locked || !canReset}
            >
              {pending2 === "reset" && <Spinner />}
              {t2("Reset")}
            </button>
          </span>
        </div>
      )}
      <div className="mcq-set">
        <span>
          <b>{t2("Restore a backup")}</b>
          <span className="mcq-sm">{soon}</span>
        </span>
        <span title={soon}>
          <button type="button" className="qp-btn qp-sec qp-sm" disabled>
            {t2("Restore")}
          </button>
        </span>
      </div>
      {serverActive && <p className="mcq-sm mcq-soon">{t2("Stop the server to back up or change the world.")}</p>}
    </div>
  );
}
function ConsoleTab({ logs, running: running2, onSend }) {
  const t2 = useT();
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [logs.length]);
  const send = () => {
    const command2 = input.trim();
    if (!command2) return;
    onSend(command2);
    setInput("");
  };
  return (
    <div className="mcq-console">
      <div className="mcq-console-out" aria-live="off">
        {logs.length === 0 && <span className="mcq-sm">{t2("The server's log shows here once it starts.")}</span>}
        {logs.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="mcq-console-in">
        <input
          type="text"
          className="mcq-input mcq-input-wide"
          aria-label={t2("Server command")}
          placeholder={t2("Enter server command...")}
          value={input}
          disabled={!running2}
          spellCheck={false}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
        />
        <button type="button" className="qp-btn qp-pri qp-sm" onClick={send} disabled={!running2 || !input.trim()}>
          {t2("Send")}
        </button>
      </div>
    </div>
  );
}

export function ServerControl({ game: game2, onClose, onStart, onMigrate }) {
  const t2 = useT();
  const { data: state } = useMcServerState(game2.id);
  const { data: plan } = useMcSetupPlan(game2.id);
  const updateConfig = useMcUpdateConfig();
  const sendConsole = useMcSendConsole();
  const removeServer = useMcRemoveServer();
  const openFolder = useMcOpenServerFolder();
  const backupWorld = useMcBackupWorld();
  const resetWorld = useMcResetWorld();
  const reinstallMap = useMcReinstallMap();
  const dismissMapUpdate = useMcDismissMapUpdate();
  const stop = useMcStopServerAction(game2.id);
  const [error2, setError] = useState(null);
  const [worldNotice, setWorldNotice] = useState(null);
  if (!state) return null;
  const fail = (fallback) => (err) => setError(err instanceof Error ? err.message : fallback);
  const latest = game2.engineConfig?.serverVersion ?? plan?.serverVersion;
  const worldPending = backupWorld.isPending
    ? "backup"
    : resetWorld.isPending
      ? "reset"
      : reinstallMap.isPending
        ? "reinstall"
        : null;
  const runWorld = (action, done, fallback) => () => {
    setError(null);
    setWorldNotice(null);
    action.mutate(game2.id, {
      onSuccess: ({ backupPath }) => setWorldNotice(done(backupPath)),
      onError: fail(fallback),
    });
  };
  return (
    <ServerControlView
      gameName={game2.name}
      state={state}
      latestVersion={latest ?? null}
      systemRamGb={plan?.systemRamGb ?? null}
      onClose={onClose}
      onStart={onStart}
      onStop={() => stop.stop(fail(t2("Stop failed")))}
      onRestart={() => stop.restart(fail(t2("Restart failed")))}
      onOpenFolder={() => openFolder.mutate(game2.id, { onError: fail(t2("Couldn't open the folder")) })}
      onAutoStart={(on2) =>
        updateConfig.mutate({ gameId: game2.id, autoStartOnLive: on2 }, { onError: fail(t2("Save failed")) })
      }
      onAdmin={(admin) => updateConfig.mutate({ gameId: game2.id, admin }, { onError: fail(t2("Save failed")) })}
      onRam={(ramGb) => updateConfig.mutate({ gameId: game2.id, ramGb }, { onError: fail(t2("Save failed")) })}
      onSend={(command2) => sendConsole.mutate({ gameId: game2.id, command: command2 })}
      onRemove={(deleteFiles) =>
        removeServer.mutate(
          { gameId: game2.id, deleteFiles },
          { onSuccess: onClose, onError: fail(t2("Failed to remove server")) },
        )
      }
      onMigrate={onMigrate}
      mapGame={isMapGame(game2, state.config)}
      onBackup={runWorld(
        backupWorld,
        (path) =>
          path
            ? { text: t2("Backup saved."), path }
            : { text: t2("There's no world to back up yet. Start the server once.") },
        t2("Backup failed"),
      )}
      onResetWorld={runWorld(
        resetWorld,
        (path) => ({ text: t2("World reset. Minecraft makes a new one the next time the server starts."), path }),
        t2("Couldn't reset the world"),
      )}
      onReinstallMap={runWorld(
        reinstallMap,
        (path) =>
          path
            ? { text: t2("Map reinstalled. Your old world is in the backup."), path }
            : { text: t2("Map reinstalled.") },
        t2("Couldn't reinstall the map"),
      )}
      onKeepWorld={() => dismissMapUpdate.mutate(game2.id, { onError: fail(t2("Save failed")) })}
      worldPending={worldPending}
      worldNotice={worldNotice}
      removing={removeServer.isPending}
      error={error2}
    />
  );
}

function useMcStopServerAction(gameId) {
  const stopM = useMcStopServer();
  const restartM = useMcRestartServer();
  return {
    stop: (onError) => stopM.mutate(gameId, { onError }),
    restart: (onError) => restartM.mutate(gameId, { onError }),
  };
}
