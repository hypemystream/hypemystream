import { useState, useEffect } from "react";
import { useMcDefaultLocation, useMcDetectJava, useMcBrowseServer } from "../../data/setup";
import { Step1Choose } from "./steps/Step1Choose";
import { Step2Location } from "./steps/Step2Location";
import { Step3Configure } from "./steps/Step3Configure";
import { Step4Eula } from "./steps/Step4Eula";
import { Step5Install } from "./steps/Step5Install";
import { Step6Done } from "./steps/Step6Done";
import { useT } from "@hms/i18n/react";
import { IpcError } from "@hms/query-client";

function stepIsComplete(step, data, javaReady) {
  switch (step) {
    case 1:
      return true;
    // choice cards drive navigation
    case 2:
      return data.targetDir.trim().length > 0;
    case 3:
      return true;
    case 4:
      return data.eulaAccepted && javaReady;
    case 5:
    case 6:
      return true;
  }
}
const STEP_COUNT = 6;

export function MinecraftWizard({ game: game2, onClose }) {
  const t2 = useT();
  const [step, setStep] = useState(1);
  const [data, setData] = useState({ targetDir: "", ramGb: 4, maxPlayers: 10, eulaAccepted: false });
  const [installInProgress, setInstallInProgress] = useState(false);
  const [installCompleted, setInstallCompleted] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [error2, setError] = useState(null);
  const handleClose = () => {
    if (installInProgress && !confirmClose) {
      setConfirmClose(true);
      return;
    }
    onClose();
  };
  const { data: locationInfo } = useMcDefaultLocation(game2.id, game2.name);
  const { data: javaInfo } = useMcDetectJava();
  const browseServer = useMcBrowseServer();
  useEffect(() => {
    if (locationInfo) {
      setData((d) => ({
        ...d,
        targetDir: d.targetDir || locationInfo.recommendedPath,
        ramGb: d.ramGb === 4 ? locationInfo.recommendedRamGb : d.ramGb,
      }));
    }
  }, [locationInfo?.recommendedPath]);
  const javaReady = javaInfo?.installed ?? false;
  const canGoNext = stepIsComplete(step, data, javaReady);
  const goNext = () => setStep((s2) => (s2 < STEP_COUNT ? s2 + 1 : s2));
  const goBack = () => setStep((s2) => (s2 > 1 ? s2 - 1 : s2));
  const handleUseExisting = async () => {
    setError(null);
    try {
      await browseServer.mutateAsync(game2.id);
      onClose();
    } catch (err) {
      if (err instanceof IpcError && err.code === "CANCELLED") return;
      setError(err instanceof Error ? err.message : t2("Could not use that server"));
    }
  };
  const showBack = step > 1 && step < 5;
  const showNext = step >= 2 && step <= 5;
  return (
    <div className="mc-setup-overlay" onClick={handleClose}>
      <div className="mc-setup-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mc-setup-header">
          <span className="mc-setup-title">{t2("Set up Minecraft Server — {name}", { name: game2.name })}</span>
          <button type="button" className="mc-setup-close" onClick={handleClose}>
            x
          </button>
        </div>
        <div className="mc-setup-body">
          <div className="mc-wizard-progress">
            <div className="mc-wizard-dots" aria-hidden="true">
              {Array.from({ length: STEP_COUNT }, (_, i) => {
                const n = i + 1;
                const cls =
                  n < step
                    ? "mc-wizard-dot mc-wizard-dot--done"
                    : n === step
                      ? "mc-wizard-dot mc-wizard-dot--active"
                      : "mc-wizard-dot";
                return <span key={n} className={cls} />;
              })}
            </div>
            <span className="mc-wizard-step-label">
              {t2("Step {current} of {total}", { current: step, total: STEP_COUNT })}
            </span>
          </div>
          {error2 && <div className="mc-setup-error">{error2}</div>}
          {step === 1 && (
            <Step1Choose
              gameName={game2.name}
              onCreateNew={goNext}
              onUseExisting={handleUseExisting}
              busyExisting={browseServer.isPending}
            />
          )}
          {step === 2 && (
            <Step2Location
              info={locationInfo}
              targetDir={data.targetDir}
              onChange={(dir) => setData((d) => ({ ...d, targetDir: dir }))}
            />
          )}
          {step === 3 && (
            <Step3Configure
              maxPlayers={data.maxPlayers}
              ramGb={data.ramGb}
              onMaxPlayersChange={(n) => setData((d) => ({ ...d, maxPlayers: n }))}
              onRamChange={(n) => setData((d) => ({ ...d, ramGb: n }))}
            />
          )}
          {step === 4 && (
            <Step4Eula
              eulaAccepted={data.eulaAccepted}
              onEulaChange={(accepted) => setData((d) => ({ ...d, eulaAccepted: accepted }))}
            />
          )}
          {step === 5 && (
            <Step5Install
              gameId={game2.id}
              targetDir={data.targetDir}
              ramGb={data.ramGb}
              maxPlayers={data.maxPlayers}
              completed={installCompleted}
              onProgressChange={setInstallInProgress}
              onCompleted={() => setInstallCompleted(true)}
              onBack={() => setStep(2)}
            />
          )}
          {step === 6 && <Step6Done game={game2} onClose={onClose} />}
          {confirmClose && (
            <p className="mc-wizard-location-warn">
              {t2(
                "Setup is still running — closing now could leave the server half-installed. Click the X again to exit anyway.",
              )}
            </p>
          )}
          {(showBack || showNext) && (
            <div className="mc-wizard-footer">
              {showBack && !installInProgress ? (
                <button type="button" className="btn btn--secondary" onClick={goBack}>
                  {t2("Back")}
                </button>
              ) : (
                <span />
              )}
              {showNext && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={goNext}
                  disabled={(step === 5 ? !installCompleted : !canGoNext) || installInProgress}
                >
                  {step === 5 ? t2("Continue") : t2("Next")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
