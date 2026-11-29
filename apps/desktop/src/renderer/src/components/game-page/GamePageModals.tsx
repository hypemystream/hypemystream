import { usePaymentsEnabled } from "../../data/payments";
import { InjectionFixModal } from "../InjectionFixModal";
import { MappingImportModal } from "../MappingImportModal";
import { MappingShareModal } from "../MappingShareModal";
import { MinecraftServerSetup } from "../MinecraftServerSetup";
import { useUpgrade } from "../UpgradeModal";
import { QuietMappingWindow } from "../launcher/mapping-window/QuietMappingWindow";
import { setUpgradeReason } from "../launcher/popups/upgrade-reason";
import { MinecraftWizard } from "../minecraft/MinecraftWizard";
import { McServerConflictDialog } from "../minecraft/ServerStart";

export function GamePageModals({ ctl }) {
  const { game: game2, liveGame } = ctl.page;
  const { mappings } = ctl.data;
  const { showMcSetup, showMcWizard, closeMcSetup, closeMcWizard, serverStart } = ctl.minecraft;
  const {
    editingMapping,
    editInitialSection,
    closeEditModal,
    newMapping,
    closeNewMapping,
    handleEditMapping,
    handleDeleteMapping,
    handleTestCommand,
  } = ctl.mappings;
  const { openUpgrade } = useUpgrade();
  const paymentsEnabled = usePaymentsEnabled();
  const { shareModalOpen, importModalOpen, closeShareModal, closeImportModal, handleImported } = ctl.share;
  const {
    setupStatus,
    injectionState,
    showInjectionModal,
    modalVerdict,
    modalBlockedFiles,
    injectionRepairing,
    handleInjectionRepair,
    closeInjectionModal,
  } = ctl.injection;
  return (
    <>
      {showMcSetup && <MinecraftServerSetup game={liveGame} onClose={closeMcSetup} />}
      {showMcWizard && <MinecraftWizard game={liveGame} onClose={closeMcWizard} />}
      <McServerConflictDialog
        conflict={serverStart.conflict}
        pending={serverStart.isPending}
        onConfirm={serverStart.confirmSwitch}
        onCancel={serverStart.cancelConflict}
      />
      {(editingMapping || newMapping) && (
        <QuietMappingWindow
          game={liveGame}
          platform={ctl.page.platform}
          target={
            editingMapping
              ? { mode: "edit", mapping: editingMapping, section: editInitialSection }
              : { mode: "new", commandId: newMapping?.commandId ?? null, params: newMapping?.params ?? null }
          }
          mappings={ctl.data.visibleMappings}
          onNavigate={handleEditMapping}
          onDelete={handleDeleteMapping}
          onOpenBannerEditor={ctl.banner.openBannerOverlayEditorAt}
          planCap={ctl.data.mappingsCap}
          onSeePlans={
            paymentsEnabled
              ? () => {
                  setUpgradeReason({ kind: "mappings", gameId: game2.id });
                  openUpgrade();
                }
              : null
          }
          onTestEvent={handleTestCommand}
          onClose={editingMapping ? closeEditModal : closeNewMapping}
        />
      )}
      {shareModalOpen && (
        <MappingShareModal
          gameId={game2.id}
          gameName={game2.name}
          mappingCount={mappings.length}
          onClose={closeShareModal}
        />
      )}
      {importModalOpen && (
        <MappingImportModal
          currentGameId={game2.id}
          currentMappingCount={mappings.length}
          onImported={handleImported}
          onClose={closeImportModal}
        />
      )}
      {showInjectionModal && (
        <InjectionFixModal
          gameName={liveGame.name}
          installPath={setupStatus?.installPath ?? null}
          verdict={modalVerdict}
          blockedFiles={modalBlockedFiles}
          gameRunning={injectionState?.gameRunning === true}
          repairing={injectionRepairing}
          onOpenAntivirus={() => window.api.openAntivirusExclusions()}
          onOpenSmartAppControl={() => window.api.openSmartAppControl()}
          onRepair={handleInjectionRepair}
          onLaunch={() => window.api.launchGame(game2.id)}
          onClose={closeInjectionModal}
        />
      )}
    </>
  );
}
