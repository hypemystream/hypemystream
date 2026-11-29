import { useMemo, useState, useCallback } from "react";
import { capabilitiesForEngine, runtimeCopyForGame, gtaProfileForGame } from "../../../../shared/game-connection-types";
import { useGameSetupStatus } from "../../data/setup";
import { Modal } from "../Modal";
import { QuietSetupWizardFrame } from "../launcher/popups/QuietSetupWizardFrame";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { GtaSafetyNotice } from "./GtaSafetyNotice";
import { getAntiCheatForStore } from "./LaunchConfirmModal";
import { installChoiceRequired, Step1Locate } from "./steps/Step1Locate";
import { Step2InstallDependencies } from "./steps/Step2InstallDependencies";
import { Step3InstallMod } from "./steps/Step3InstallMod";
import { useT } from "@hms/i18n/react";

const STEP_ORDER = ["locate", "runtime", "mod"];
const ENTRY_TO_KIND = { 1: "locate", 2: "runtime", 3: "mod" };

export function GameSetupWizard({ game: game2, depUpdate, initialStep = 1, onClose }) {
  const t2 = useT();
  const caps = capabilitiesForEngine(game2.engine);
  const steps = useMemo(() => {
    return setupStepsForGame(game2, caps);
  }, [caps, game2]);
  const requestedIndex = useMemo(() => {
    const desired = steps.indexOf(ENTRY_TO_KIND[initialStep]);
    return desired >= 0 ? desired : 0;
  }, [steps, initialStep]);
  const initialIndex = steps[0] === "safety" ? 0 : requestedIndex;
  const [index, setIndex] = useState(initialIndex);
  const [installCompleted, setInstallCompleted] = useState(false);
  const [installInProgress, setInstallInProgress] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [gtaSafetyAcknowledged, setGtaSafetyAcknowledged] = useState(false);
  const { data: status, refetch: refetchStatus } = useGameSetupStatus(game2.id);
  const runtimeGateActive =
    depUpdate.baselineRequired || depUpdate.needsRepair || depUpdate.updateAvailable || !status?.hasDependencies;
  const runtimeIndex = steps.indexOf("runtime");
  const storeUnsupported = useMemo(
    () => ({ xbox: !!getAntiCheatForStore(game2, "xbox"), epic: !!getAntiCheatForStore(game2, "epic") }),
    [game2],
  );
  const choiceRequired = installChoiceRequired(status, storeUnsupported);
  const locateIndex = steps.indexOf("locate");
  const shownIndex = choiceRequired && locateIndex >= 0 && steps[index] !== "safety" ? locateIndex : index;
  const stepCount = steps.length;
  const current2 = steps[Math.min(shownIndex, stepCount - 1)];
  const isLast = shownIndex >= stepCount - 1;
  const canGoNext = useMemo(
    () =>
      current2 === "safety" ? gtaSafetyAcknowledged : stepIsComplete(current2, status, depUpdate, storeUnsupported),
    [current2, status, depUpdate, gtaSafetyAcknowledged, storeUnsupported],
  );
  const handleClose = useCallback(() => {
    if (installInProgress && !confirmClose) {
      setConfirmClose(true);
      return;
    }
    onClose();
  }, [installInProgress, confirmClose, onClose]);
  const goNext = useCallback(() => {
    setIndex((i) => {
      if (steps[i] === "safety") {
        if (runtimeGateActive && runtimeIndex >= 0) return runtimeIndex;
        return Math.max(requestedIndex, 1);
      }
      return i < stepCount - 1 ? i + 1 : i;
    });
  }, [requestedIndex, runtimeGateActive, runtimeIndex, stepCount, steps]);
  const goBack = useCallback(() => {
    setIndex((i) => (i > 0 ? i - 1 : i));
  }, []);
  const showBack = shownIndex > 0 && !installInProgress && !choiceRequired;
  const showNext = !isLast;
  const showDone = current2 === "mod" && (installCompleted || !!status?.hasMod) && !runtimeGateActive;
  const quietLauncher = useQuietPopups();
  const stepBody = (
    <>
      {current2 === "safety" && (
        <GtaSafetyNotice
          acknowledged={gtaSafetyAcknowledged}
          onAcknowledgedChange={setGtaSafetyAcknowledged}
          showLauncherInstructions
        />
      )}
      {current2 === "locate" && (
        <Step1Locate
          gameId={game2.id}
          gameName={game2.name}
          status={status ?? null}
          storeUnsupported={storeUnsupported}
          steamOnly={!!caps?.steamOnly}
          onRefetch={() => void refetchStatus()}
        />
      )}
      {current2 === "runtime" && (
        <Step2InstallDependencies
          game={game2}
          status={status ?? null}
          depUpdate={depUpdate}
          onProgressChange={setInstallInProgress}
          onRefetch={() => void refetchStatus()}
        />
      )}
      {current2 === "mod" && (
        <Step3InstallMod
          game={game2}
          status={status ?? null}
          completed={installCompleted}
          onProgressChange={setInstallInProgress}
          onCompleted={() => {
            setInstallCompleted(true);
            setInstallInProgress(false);
          }}
          onRefetch={() => void refetchStatus()}
        />
      )}
    </>
  );
  if (quietLauncher) {
    return (
      <QuietSetupWizardFrame
        game={game2}
        steps={steps}
        index={shownIndex}
        status={status ?? null}
        depUpdate={depUpdate}
        confirmClose={confirmClose}
        showBack={showBack}
        showNext={showNext}
        canGoNext={canGoNext}
        showDone={showDone}
        onBack={goBack}
        onNext={goNext}
        onClose={handleClose}
        onDone={onClose}
      >
        {stepBody}
      </QuietSetupWizardFrame>
    );
  }
  return (
    <Modal title={titleForStep(current2, game2.name, runtimeCopyForGame(game2), t2)} onClose={handleClose}>
      <div className="gta-wizard setup-wizard">
        <Header index={shownIndex} stepCount={stepCount} />
        <div className="gta-wizard__step">{stepBody}</div>
        {confirmClose && (
          <p className="gta-wizard-error">
            {t2(
              "Installation is still running — closing now could leave the mod half-installed. Click Close again to exit anyway, or wait for the current step to finish.",
            )}
          </p>
        )}
        <div className="gta-wizard__footer">
          {showBack ? (
            <button type="button" className="btn btn--secondary" onClick={goBack}>
              {t2("Back")}
            </button>
          ) : (
            <span />
          )}
          <div className="gta-wizard__footer-actions">
            {showNext && (
              <button type="button" className="btn btn--primary" onClick={goNext} disabled={!canGoNext}>
                {t2("Next")}
              </button>
            )}
            {showDone && (
              <button type="button" className="btn btn--primary" onClick={onClose}>
                {t2("Done")}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Header({ index, stepCount }) {
  const t2 = useT();
  return (
    <div className="gta-wizard__progress">
      <div className="gta-wizard__dots" aria-hidden="true">
        {Array.from({ length: stepCount }, (_, i) => {
          const cls =
            i < index
              ? "gta-wizard__dot gta-wizard__dot--done"
              : i === index
                ? "gta-wizard__dot gta-wizard__dot--active"
                : "gta-wizard__dot";
          return <span key={i} className={cls} />;
        })}
      </div>
      <span className="gta-wizard__step-label">
        {t2("Step {current} of {total}", { current: index + 1, total: stepCount })}
      </span>
    </div>
  );
}
function stepsForCaps(caps) {
  if (!caps) return [...STEP_ORDER];
  const present = {
    safety: false,
    locate: caps.detect,
    runtime: caps.installRuntime,
    mod: caps.installMod,
  };
  const steps = STEP_ORDER.filter((k) => present[k]);
  return steps.length > 0 ? steps : ["mod"];
}
function setupStepsForGame(game2, caps = capabilitiesForEngine(game2.engine)) {
  const profile = gtaProfileForGame(game2);
  const engineSteps = stepsForCaps(caps).filter((step) => step !== "runtime" || profile !== "san-andreas-de-native");
  return profile === "gta-v" ? ["safety", ...engineSteps] : engineSteps;
}
function titleForStep(step, gameName, runtime, t2) {
  switch (step) {
    case "safety":
      return t2("GTA mod safety");
    case "locate":
      return t2("Set up {name}", { name: gameName });
    case "runtime":
      return runtime ? t2("Install mod loader ({name})", { name: runtime.name }) : t2("Install mod loader");
    case "mod":
      return t2("Install the mod");
  }
}
function stepIsComplete(step, status, depUpdate, storeUnsupported) {
  if (!status) return false;
  switch (step) {
    case "safety":
      return false;
    case "locate":
      return !!status.installPath && !installChoiceRequired(status, storeUnsupported);
    case "runtime":
      return (
        status.hasDependencies && !depUpdate.baselineRequired && !depUpdate.needsRepair && !depUpdate.updateAvailable
      );
    case "mod":
      return (
        status.hasMod &&
        status.hasDependencies &&
        !depUpdate.baselineRequired &&
        !depUpdate.needsRepair &&
        !depUpdate.updateAvailable
      );
  }
}
