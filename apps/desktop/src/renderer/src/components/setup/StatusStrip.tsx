import { useState, useMemo } from "react";
import { capabilitiesForEngine, gtaProfileForGame } from "../../../../shared/game-connection-types";
import { isModUpdateAvailable } from "../../../../shared/update-check";
import {
  useGameSetupStatus,
  useGameDependencyUpdate,
  useSourceUrlHashState,
  useGameOpenFolder,
  useSetGameInstallDir,
} from "../../data/setup";
import { CleanRepairConfirmModal } from "./CleanRepairConfirmModal";
import { ConflictRecoveryModal } from "./ConflictRecoveryModal";
import { GameSetupWizard } from "./GameSetupWizard";
import { Il2cppRepairModal } from "./Il2cppRepairModal";
import { UninstallConfirmModal } from "./UninstallConfirmModal";

export function useStatusStripController(game2) {
  const { data: status, error: setupError } = useGameSetupStatus(game2.id);
  const depUpdate = useGameDependencyUpdate(game2.id, status);
  const { hash: liveSourceHash, loading: sourceHashLoading } = useSourceUrlHashState(game2.modFileUrl);
  const openFolder = useGameOpenFolder(game2.id);
  const setInstallDir = useSetGameInstallDir(game2.id);
  const [wizardEntry, setWizardEntry] = useState(null);
  const [showUninstall, setShowUninstall] = useState(false);
  const [showCleanRepair, setShowCleanRepair] = useState(false);
  const [showIl2cppRepair, setShowIl2cppRepair] = useState(false);
  const [showConflictRecovery, setShowConflictRecovery] = useState(false);
  const state2 = useMemo(
    // Hold "loading" while the url hash is pending for a hash-tracked install: deriving now would read
    // "ready" for a frame and then flip to "update" once the hash lands.
    () =>
      status && !(sourceHashLoading && status.modSourceHash)
        ? deriveState(status, game2, depUpdate, liveSourceHash)
        : setupError && !status
          ? { kind: "setup" }
          : { kind: "loading" },
    [status, setupError, game2, depUpdate, liveSourceHash, sourceHashLoading],
  );
  const caps = capabilitiesForEngine(game2.engine);
  const modals = (
    <>
      {wizardEntry !== null && (
        <GameSetupWizard
          game={game2}
          depUpdate={depUpdate}
          initialStep={wizardEntry}
          onClose={() => setWizardEntry(null)}
        />
      )}
      {showUninstall && (
        <UninstallConfirmModal
          game={game2}
          onClose={() => setShowUninstall(false)}
          onUninstalled={() => setShowUninstall(false)}
        />
      )}
      {showCleanRepair && (
        <CleanRepairConfirmModal
          gameId={game2.id}
          gameName={game2.name}
          engine={game2.engine}
          onClose={() => setShowCleanRepair(false)}
          onRepaired={() => setShowCleanRepair(false)}
        />
      )}
      {showIl2cppRepair && (
        <Il2cppRepairModal
          gameId={game2.id}
          gameName={game2.name}
          onClose={() => setShowIl2cppRepair(false)}
          onRepaired={() => setShowIl2cppRepair(false)}
        />
      )}
      {showConflictRecovery && status?.conflicts && (
        <ConflictRecoveryModal
          gameId={game2.id}
          gameName={game2.name}
          conflicts={status.conflicts}
          onClose={() => setShowConflictRecovery(false)}
          onRecovered={() => setShowConflictRecovery(false)}
        />
      )}
    </>
  );
  return {
    status,
    setupError,
    state: state2,
    isGtaV: gtaProfileForGame(game2) === "gta-v",
    /** The engine installs a mod at all (no install UI otherwise; MOD-NORMALIZATION.md §2). */
    installsMod: !!caps?.installMod,
    /** Unreal's "Clean & repair mod" (wipes the loader and every mod in it). */
    canDeepClean: !!caps?.deepClean,
    installPath: status?.installPath ?? null,
    showCog:
      state2.kind === "conflict" ||
      state2.kind === "ready" ||
      state2.kind === "update" ||
      state2.kind === "il2cpp-repair" ||
      state2.kind === "tooling-update",
    openFolderPending: openFolder.isPending,
    changeFolderPending: setInstallDir.isPending,
    /** Opens the setup wizard at a step: 1 locate, 2 mod loader, 3 mod. */
    openWizard: (step) => setWizardEntry(step),
    openFolder: () => openFolder.mutate(),
    changeFolder: () => setInstallDir.mutate(undefined),
    openUninstall: () => setShowUninstall(true),
    openCleanRepair: () => setShowCleanRepair(true),
    openIl2cppRepair: () => setShowIl2cppRepair(true),
    openConflictRecovery: () => setShowConflictRecovery(true),
    modals,
  };
}

function deriveState(status, game2, dep, liveSourceHash = null) {
  const allReady = !!status.installPath && status.hasDependencies && status.hasMod;
  if (status.installPath && status.conflicts?.some((conflict) => conflict.severity === "blocking")) {
    return { kind: "conflict" };
  }
  if (status.installPath && dep.needsRepair) {
    return { kind: "tooling-update", reason: "repair", from: dep.installedReleaseId, to: dep.latestReleaseId };
  }
  if (status.installPath && dep.baselineRequired) {
    return { kind: "tooling-update", reason: "baseline", from: dep.installedReleaseId, to: dep.latestReleaseId };
  }
  if (allReady && dep.updateAvailable) {
    return { kind: "tooling-update", reason: "upstream", from: dep.installedReleaseId, to: dep.latestReleaseId };
  }
  if (allReady && isModUpdateAvailable(status.modSourceHash, liveSourceHash, status.modVersion, game2.modVersion)) {
    return { kind: "update", subtitle: `v${status.modVersion ?? "?"} → v${game2.modVersion ?? "?"}` };
  }
  if (allReady && status.il2cppInteropStale) {
    return { kind: "il2cpp-repair" };
  }
  if (allReady) {
    return { kind: "ready", modVersion: status.modVersion ?? game2.modVersion ?? "?" };
  }
  return { kind: "setup" };
}

export function shouldRenderGenericStatusStrip(engine) {
  return engine !== "minecraft" && Boolean(capabilitiesForEngine(engine)?.installMod);
}
