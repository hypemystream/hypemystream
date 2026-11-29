import { useState } from "react";
import { isSmartAppControlBlocking, SMART_APP_CONTROL_VERDICT } from "../../../../shared/smart-app-control";
import { useGameSetupStatus, useGameInstallMod, useGameUninstallMod, useInjectionState } from "../../data/setup";
import { useT } from "@hms/i18n/react";

export function useInjectionFix({ game: game2, liveGame, isConnected, showActionError }) {
  const t2 = useT();
  const { data: setupStatus } = useGameSetupStatus(game2.id);
  const gameInstallMod = useGameInstallMod(game2.id);
  const gameUninstallMod = useGameUninstallMod(game2.id);
  const [showInjectionModal, setShowInjectionModal] = useState(false);
  const [injectionRepairing, setInjectionRepairing] = useState(false);
  const [modalVerdict, setModalVerdict] = useState(null);
  const [modalBlockedFiles, setModalBlockedFiles] = useState([]);
  const injectionEnabled = setupStatus?.hasMod === true && !isConnected;
  const { data: injectionState } = useInjectionState(game2.id, injectionEnabled);
  const smartAppControlBlocking = isSmartAppControlBlocking({
    state: injectionState?.smartAppControl,
    blockedFiles: injectionState?.blockedFiles,
  });
  const injectionFixable =
    injectionEnabled &&
    injectionState?.gameRunning === true &&
    injectionState?.gameStart != null &&
    Date.now() - injectionState.gameStart > 120000 &&
    (injectionState?.verdict === "blocked" || injectionState?.verdict === "loader-disabled" || smartAppControlBlocking);
  const openInjectionModal = () => {
    setModalVerdict(smartAppControlBlocking ? SMART_APP_CONTROL_VERDICT : (injectionState?.verdict ?? null));
    setModalBlockedFiles(injectionState?.blockedFiles ?? []);
    setShowInjectionModal(true);
  };
  const closeInjectionModal = () => setShowInjectionModal(false);
  const handleInjectionRepair = async () => {
    setInjectionRepairing(true);
    try {
      const fresh = await window.api.getInjectionState(game2.id);
      if (fresh.ok && fresh.data.gameRunning) {
        showActionError(t2("Close {game} first, then Repair.", { game: liveGame.name }));
        return;
      }
      await window.api.unblockMod({ gameId: game2.id, verdict: modalVerdict }).catch(() => {});
      await gameUninstallMod.mutateAsync();
      await gameInstallMod.mutateAsync();
      setShowInjectionModal(false);
    } catch (err) {
      showActionError(err instanceof Error ? err.message : t2("Repair failed"));
    } finally {
      setInjectionRepairing(false);
    }
  };
  return {
    setupStatus,
    injectionState,
    injectionFixable,
    showInjectionModal,
    modalVerdict,
    modalBlockedFiles,
    injectionRepairing,
    openInjectionModal,
    closeInjectionModal,
    handleInjectionRepair,
  };
}
