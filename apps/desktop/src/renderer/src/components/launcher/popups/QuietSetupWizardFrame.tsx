import { useId } from "react";
import { runtimeCopyForGame } from "../../../../../shared/game-connection-types";
import { Art, squareArt } from "../art";
import { QuietSheet, CloseButton, SheetFooter, QueueStatus } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function QuietSetupWizardFrame({
  game: game2,
  steps,
  index,
  depUpdate,
  confirmClose,
  showBack,
  showNext,
  canGoNext,
  showDone,
  onBack,
  onNext,
  onClose,
  onDone,
  children,
}) {
  const t2 = useT();
  const titleId = useId();
  const runtime = runtimeCopyForGame(game2);
  const current2 = steps[Math.min(index, steps.length - 1)];
  const next = steps[index + 1];
  const label2 = (kind) => {
    switch (kind) {
      case "safety":
        return t2("GTA mod safety");
      case "locate":
        return t2("Find your game");
      case "runtime":
        return t2("Install mod loader");
      case "mod":
        return t2("Install the mod");
    }
  };
  const runtimeNeedsWork = depUpdate.baselineRequired || depUpdate.needsRepair || depUpdate.updateAvailable;
  return (
    <QuietSheet size="l" labelledBy={titleId} onEscape={onClose} className="qp-wiz">
      <header className="qp-sh qp-sh--nolede">
        <Art src={squareArt(game2)} name={game2.name} className="qp-gem" />
        <div className="qp-sh-tx">
          <h2 id={titleId}>{t2("Set up {name}", { name: game2.name })}</h2>
        </div>
        <CloseButton onClick={onClose} />
      </header>
      <div className="qp-wiz-grid">
        <ol className="qp-rail" aria-label={t2("Setup steps")}>
          {steps.map((kind, i) => (
            <li
              key={kind}
              className={i < index ? "qp-done" : i === index ? "qp-on" : undefined}
              aria-current={i === index ? "step" : undefined}
            >
              <span className="qp-n">{i < index ? <PopIcon name="check" /> : i + 1}</span>
              <span>
                {label2(kind)}
                {kind === "runtime" && runtime && <small>{runtime.name}</small>}
              </span>
            </li>
          ))}
        </ol>
        <div className="qp-pane gta-wizard">
          {children}
          {current2 === "locate" && next === "runtime" && runtime?.details && !runtimeNeedsWork && (
            <div className="qp-nextup">
              <PopIcon name="info" />
              <span>
                <b>{t2("Next: {step}", { step: runtime.name })}</b> {runtime.details}
              </span>
            </div>
          )}
          {confirmClose && (
            <p className="qp-error" role="alert">
              <PopIcon name="warn" />
              <span>
                {t2(
                  "Installation is still running — closing now could leave the mod half-installed. Click Close again to exit anyway, or wait for the current step to finish.",
                )}
              </span>
            </p>
          )}
        </div>
      </div>
      <SheetFooter>
        <QueueStatus
          position={index + 1}
          total={steps.length}
          text={
            <>
              <b>{t2("Step {current} of {total}", { current: index + 1, total: steps.length })}</b>
              {next ? ` · ${t2("Next: {step}", { step: label2(next) })}` : ""}
            </>
          }
        />
        <span className="qp-sp" />
        {showBack && (
          <button type="button" className="qp-btn qp-sec" onClick={onBack}>
            {t2("Back")}
          </button>
        )}
        {showNext && (
          <button type="button" className="qp-btn qp-pri" onClick={onNext} disabled={!canGoNext}>
            {t2("Next")}
            <PopIcon name="arrow" />
          </button>
        )}
        {showDone && (
          <button type="button" className="qp-btn qp-pri" onClick={onDone}>
            {t2("Done")}
          </button>
        )}
      </SheetFooter>
    </QuietSheet>
  );
}
