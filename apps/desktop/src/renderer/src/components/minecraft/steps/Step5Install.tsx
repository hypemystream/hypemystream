import { useRef, useState, useEffect } from "react";
import { useMcSetupNewServer } from "../../../data/setup";
import { useT } from "@hms/i18n/react";

const STEP_LABELS = [
  "Create server folder",
  "Download Paper 1.21",
  "Write configuration (slots + MOTD)",
  "Accept EULA",
];

export function Step5Install({
  gameId,
  targetDir,
  ramGb,
  maxPlayers,
  completed,
  onProgressChange,
  onCompleted,
  onBack,
}) {
  const t2 = useT();
  const setup = useMcSetupNewServer();
  const startedRef = useRef(false);
  const [error2, setError] = useState(null);
  const runSetup = () => {
    setError(null);
    onProgressChange(true);
    setup
      .mutateAsync({ gameId, targetDir, ramGb, maxPlayers, acceptEula: true })
      .then(() => {
        onProgressChange(false);
        onCompleted();
      })
      .catch((err) => {
        onProgressChange(false);
        setError(err instanceof Error ? err.message : t2("Install failed"));
      });
  };
  useEffect(() => {
    if (startedRef.current || completed) return;
    startedRef.current = true;
    runSetup();
  }, []);
  const done = completed || setup.isSuccess;
  const steps = STEP_LABELS.map((label2) => ({ label: label2, done }));
  return (
    <div className="mc-setup-downloading">
      {!done && !error2 && <div className="mc-setup-spinner" />}
      <div style={{ width: "100%", maxWidth: 360 }}>
        {steps.map((s2) => (
          <div key={s2.label} className={`mc-wizard-install-step${s2.done ? " mc-wizard-install-step--done" : ""}`}>
            <span>{s2.done ? "✓" : "•"}</span>
            <span>{t2(s2.label)}</span>
          </div>
        ))}
      </div>
      {error2 && (
        <div>
          <p className="mc-setup-error">{error2}</p>
          <div className="mc-setup-eula-actions">
            <button type="button" className="btn btn--secondary" onClick={onBack}>
              {t2("Choose another location")}
            </button>
            <button type="button" className="btn btn--primary" onClick={runSetup} disabled={setup.isPending}>
              {t2("Retry")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
