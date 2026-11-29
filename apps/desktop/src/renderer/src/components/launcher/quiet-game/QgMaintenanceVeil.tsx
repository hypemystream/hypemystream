import { useLiveGame } from "../LiveGameContext";
import { QsGameMaintenance } from "../system/InlineStates";

export function QgMaintenanceVeil({ ctl }) {
  const { liveGame: live, isConnected } = useLiveGame();
  const { liveGame, isInLibrary, isMaintenance, onBack } = ctl.page;
  if (!isInLibrary || !isMaintenance) return null;
  const elsewhere = isConnected && live && live.id !== liveGame.id ? live.name : null;
  return (
    <div className="qg-mveil">
      <QsGameMaintenance
        gameName={liveGame.name}
        posterUrl={liveGame.posterUrl ?? null}
        artUrl={liveGame.bannerUrl ?? null}
        liveGameName={elsewhere}
        onBackToLibrary={onBack}
      />
    </div>
  );
}
