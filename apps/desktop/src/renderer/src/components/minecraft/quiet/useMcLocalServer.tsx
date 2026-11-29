import { useState } from "react";
import {
  useMcServerState,
  useMcSetupProgress,
  useMcStopServer,
  useMcRestartServer,
  useMcMigrateV2,
  useMcSetupV2,
  useMcUpdateConfig,
  useMcReinstallPlugin,
} from "../../../data/setup";
import { QuietConfirm } from "../../launcher/popups/QuietConfirm";
import { copyText } from "../../launcher/system/runtime";
import { useMcServerStart } from "../ServerStart";
import { OOM_STEP_GB } from "./IssueCard";
import { ServerControl } from "./ServerControlPanel";
import { SetupSheet } from "./SetupSheet";
import { setUpConfig, mcPhase, MC_SERVER_ADDRESS, isLegacyServer } from "./mc-model";
import { useT } from "@hms/i18n/react";

export function McSwitchDialog({ conflict, pending: pending2, onConfirm, onCancel }) {
  const t2 = useT();
  if (!conflict) return null;
  return (
    <QuietConfirm
      icon="swap"
      tone="accent"
      title={t2("Switch to {game}?", { game: conflict.target.name })}
      confirmLabel={t2("Save & switch")}
      pendingLabel={t2("Switching…")}
      pending={pending2}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p className="mcq-body">
        {t2(
          "Your {running} server is running. We'll save its world, stop it, and start {game}. Your LIVE keeps going.",
          {
            running: conflict.runningName,
            game: conflict.target.name,
          },
        )}
      </p>
    </QuietConfirm>
  );
}

export function useMcLocalServer(game2, opts) {
  const t2 = useT();
  const onError = opts?.onError ?? (() => {});
  const { data: state2 } = useMcServerState(game2.id);
  const { data: progress } = useMcSetupProgress(game2.id);
  const serverStart = useMcServerStart({ onError });
  const stopM = useMcStopServer();
  const restartM = useMcRestartServer();
  const migrateM = useMcMigrateV2();
  const setupM = useMcSetupV2();
  const updateConfig = useMcUpdateConfig();
  const reinstall = useMcReinstallPlugin();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [controlOpen, setControlOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fixPending, setFixPending] = useState(false);
  const config = setUpConfig(state2);
  const phase = mcPhase(state2, progress);
  const fail = (err, fallback) => onError(err instanceof Error ? err.message : fallback);
  const start = () => void serverStart.requestStart({ id: game2.id, name: game2.name });
  const stop = () => stopM.mutate(game2.id, { onError: (e) => fail(e, t2("Failed to stop server")) });
  const restart = () => restartM.mutate(game2.id, { onError: (e) => fail(e, t2("Failed to restart server")) });
  const migrate = () => {
    setSheetOpen(true);
    migrateM.mutate(game2.id, { onError: (e) => fail(e, t2("Update failed")) });
  };
  const copy = async () => {
    if (!(await copyText(MC_SERVER_ADDRESS))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const fixIssue = async () => {
    const issue = state2?.issue;
    if (!issue) {
      start();
      return;
    }
    setFixPending(true);
    try {
      switch (issue.code) {
        case "OUT_OF_MEMORY":
          await updateConfig.mutateAsync({ gameId: game2.id, ramGb: (config?.ramGb ?? 4) + OOM_STEP_GB });
          await restartM.mutateAsync(game2.id);
          break;
        case "PORT_IN_USE":
          await serverStart.requestStart({ id: game2.id, name: game2.name });
          break;
        case "WRONG_JAVA":
          setSheetOpen(true);
          await setupM.mutateAsync({
            gameId: game2.id,
            targetDir: config?.serverDir,
            ramGb: config?.ramGb,
            admin: config?.admin ?? { mode: "first-join" },
            acceptEula: true,
            java: { kind: "auto" },
          });
          break;
        case "EULA_NOT_ACCEPTED":
          setSheetOpen(true);
          break;
        case "PLUGIN_FAILED":
          if (!game2.modFileUrl) throw new Error(t2("No plugin for this game yet."));
          await reinstall.mutateAsync({ gameId: game2.id, url: game2.modFileUrl, version: game2.modVersion });
          await restartM.mutateAsync(game2.id);
          break;
      }
    } catch (err) {
      fail(err, t2("That didn't work. Try again, or open Server Control for the console."));
    } finally {
      setFixPending(false);
    }
  };
  const modals = (
    <>
      {sheetOpen && <SetupSheet game={game2} onClose={() => setSheetOpen(false)} onStart={start} />}
      {controlOpen && (
        <ServerControl
          game={game2}
          onClose={() => setControlOpen(false)}
          onStart={start}
          onMigrate={() => {
            setControlOpen(false);
            migrate();
          }}
        />
      )}
      <McSwitchDialog
        conflict={serverStart.conflict}
        pending={serverStart.isPending}
        onConfirm={() => void serverStart.confirmSwitch()}
        onCancel={serverStart.cancelConflict}
      />
    </>
  );
  return {
    state: state2 ?? null,
    config,
    progress: progress ?? null,
    phase,
    legacy: isLegacyServer(state2),
    start,
    starting: serverStart.isPending,
    stop,
    restart,
    migrate,
    migratePending: migrateM.isPending,
    fixIssue: () => void fixIssue(),
    fixPending,
    copy: () => void copy(),
    copied,
    openSetup: () => setSheetOpen(true),
    openControl: () => setControlOpen(true),
    modals,
  };
}
